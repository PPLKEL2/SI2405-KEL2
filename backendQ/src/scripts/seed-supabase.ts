import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, TABLES, flushDatabase, getSupabase, isDbEnabled, toDbRow } from "../storage/db.js";

/**
 * Memindahkan data awal dari backendQ/data/*.json ke tabel Supabase.
 * Jalankan SETELAH supabase/schema.sql dieksekusi:  npm --prefix backendQ run db:seed
 * Aman dijalankan ulang (upsert berdasarkan id; data yang sudah ada diperbarui, tidak digandakan).
 */
async function main() {
  if (!isDbEnabled()) {
    console.error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi di backendQ/.env");
    process.exit(1);
  }
  const sb = getSupabase();
  for (const [file, { table, pk }] of Object.entries(TABLES)) {
    const filePath = path.join(DATA_DIR, file);
    if (!fs.existsSync(filePath)) {
      console.log(`- ${table}: ${file} tidak ada, dilewati`);
      continue;
    }
    const rows = JSON.parse(fs.readFileSync(filePath, "utf-8")) as Record<string, unknown>[];
    if (rows.length === 0) {
      console.log(`- ${table}: kosong, dilewati`);
      continue;
    }
    const { error } = await sb.from(table).upsert(rows.map(toDbRow), { onConflict: pk });
    if (error) {
      console.error(`x ${table}: ${error.message}`);
      process.exit(1);
    }
    console.log(`v ${table}: ${rows.length} baris`);
  }
  await flushDatabase();
  console.log("Selesai. Data awal sudah ada di Supabase.");
}

main();
