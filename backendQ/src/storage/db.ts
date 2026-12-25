import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Lapisan penyimpanan terpusat.
 *
 * - Jika SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY diisi  -> data dibaca/ditulis ke Supabase (PostgreSQL).
 * - Jika tidak diisi                                      -> memakai file JSON lokal di backendQ/data (perilaku lama),
 *   sehingga pengembangan lokal dan unit test tetap berjalan tanpa koneksi internet.
 *
 * Repository tetap sinkron: seluruh tabel dimuat ke memori saat server start (initDatabase),
 * lalu setiap perubahan disinkronkan ke Supabase secara berurutan (antrian FIFO).
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DATA_DIR = path.resolve(__dirname, "../../data");

interface TableConfig {
  table: string;
  pk: string;
}

// Urutan penting untuk foreign key: induk dulu (facilities) baru anak (facility_service_tariffs).
export const TABLES: Record<string, TableConfig> = {
  "users.json": { table: "users", pk: "id" },
  "ev-models.json": { table: "ev_models", pk: "id" },
  "facilities.json": { table: "facilities", pk: "id" },
  "service-tariffs.json": { table: "facility_service_tariffs", pk: "id" },
  "facility-operational-statuses.json": { table: "facility_operational_statuses", pk: "id" },
  "energy-tariffs.json": { table: "energy_tariffs", pk: "id" },
  "energy-tariff-histories.json": { table: "energy_tariff_histories", pk: "id" },
  "ev-incentives.json": { table: "ev_incentive_policies", pk: "id" },
  "home-chargers.json": { table: "home_chargers", pk: "id" },
  "ev-purchase-plans.json": { table: "ev_purchase_plans", pk: "id" },
  "simulation-history.json": { table: "simulation_history", pk: "id" },
};

type Row = Record<string, unknown>;

let client: SupabaseClient | null = null;
const cache = new Map<string, string>();
let queue: Promise<void> = Promise.resolve();
let lastSyncError: string | null = null;

const isTestProcess =
  process.env.NODE_ENV === "test" ||
  process.execArgv.includes("--test") ||
  process.argv.some((a) => a.includes("--test") || a.includes(".test."));

export function isDbEnabled(): boolean {
  if (isTestProcess) return false;
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!isDbEnabled()) {
      throw new Error("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di backendQ/.env");
    }
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

const camelToSnake = (k: string) => k.replace(/([A-Z])/g, "_$1").toLowerCase();
const snakeToCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

export function toDbRow(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    out[camelToSnake(k)] = v === undefined ? null : v;
  }
  return out;
}

export function fromDbRow(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null) continue; // field opsional dihilangkan, sama seperti data JSON asli
    const key = snakeToCamel(k);
    out[key] = key.endsWith("At") && typeof v === "string" ? new Date(v).toISOString() : v;
  }
  return out;
}

function tableOf(file: string): TableConfig {
  const cfg = TABLES[path.basename(file)];
  if (!cfg) throw new Error(`File data tidak dikenal: ${file}`);
  return cfg;
}

/** Memuat seluruh tabel dari Supabase ke memori. Panggil sekali sebelum server menerima request. */
export async function initDatabase(): Promise<void> {
  if (!isDbEnabled()) {
    console.log("[DB] Supabase tidak dikonfigurasi — memakai file JSON lokal (backendQ/data).");
    return;
  }
  const sb = getSupabase();
  for (const [file, { table, pk }] of Object.entries(TABLES)) {
    const { data, error } = await sb.from(table).select("*").order(pk, { ascending: true });
    if (error) {
      throw new Error(
        `[DB] Gagal membaca tabel "${table}": ${error.message}. Pastikan supabase/schema.sql sudah dijalankan.`
      );
    }
    if (data && data.length > 0) {
      cache.set(file, JSON.stringify(data.map((r) => fromDbRow(r as Row))));
    }
  }
  console.log("[DB] Terhubung ke Supabase — data dimuat ke memori.");
}

async function syncTable(file: string, rows: Row[]): Promise<void> {
  const { table, pk } = tableOf(file);
  const sb = getSupabase();
  const payload = rows.map(toDbRow);

  for (let i = 0; i < payload.length; i += 500) {
    const { error } = await sb.from(table).upsert(payload.slice(i, i + 500), { onConflict: pk });
    if (error) throw new Error(`upsert ${table}: ${error.message}`);
  }

  const keep = new Set(payload.map((r) => String(r[pk])));
  const { data: existing, error: selErr } = await sb.from(table).select(pk);
  if (selErr) throw new Error(`select ${table}: ${selErr.message}`);
  const toDelete = ((existing ?? []) as unknown as Row[])
    .map((r) => r[pk] as string | number)
    .filter((id) => !keep.has(String(id)));
  if (toDelete.length > 0) {
    const { error } = await sb.from(table).delete().in(pk, toDelete);
    if (error) throw new Error(`delete ${table}: ${error.message}`);
  }
}

/** Memuat ulang satu tabel dari Supabase ke cache memori agar sinkron lintas instance serverless. */
export async function reloadTableFromDb(file: string): Promise<void> {
  if (!isDbEnabled()) return;
  const { table, pk } = tableOf(file);
  const sb = getSupabase();
  const { data, error } = await sb.from(table).select("*").order(pk, { ascending: true });
  if (error) {
    throw new Error(`[DB] Gagal memuat ulang tabel "${table}": ${error.message}`);
  }
  cache.set(path.basename(file), JSON.stringify((data ?? []).map((r) => fromDbRow(r as Row))));
}

/** Menunggu seluruh antrian penulisan ke Supabase selesai (dipakai script & shutdown). */
export function flushDatabase(): Promise<void> {
  return queue;
}

/**
 * Menunggu antrian penulisan selesai lalu mengembalikan pesan error sinkronisasi terakhir
 * (null jika berhasil / tidak memakai Supabase). Dipakai untuk operasi yang harus pasti tersimpan, mis. registrasi.
 */
export async function flushAndGetSyncError(): Promise<string | null> {
  await queue;
  return isDbEnabled() ? lastSyncError : null;
}

/**
 * Pengganti fs untuk file data JSON. Repository memanggil exists/read/write
 * seperti sebelumnya, tetapi di mode Supabase datanya berasal dari database.
 */
export const dataStore = {
  exists(file: string): boolean {
    if (isDbEnabled() && cache.has(path.basename(file))) return true;
    return fs.existsSync(file); // di mode Supabase, JSON dipakai sebagai seed bila tabel masih kosong
  },
  read(file: string): string {
    const cached = isDbEnabled() ? cache.get(path.basename(file)) : undefined;
    return cached ?? fs.readFileSync(file, "utf-8");
  },
  write(file: string, json: string): void {
    if (!isDbEnabled()) {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(file, json, "utf-8");
      return;
    }
    const name = path.basename(file);
    cache.set(name, json);
    const rows = JSON.parse(json) as Row[];
    queue = queue
      .then(() => syncTable(name, rows))
      .then(() => {
        lastSyncError = null;
      })
      .catch((err) => {
        lastSyncError = err instanceof Error ? err.message : String(err);
        console.error(`[DB] Gagal menyimpan ke Supabase (${name}):`, lastSyncError);
      });
  },
};
