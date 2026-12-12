import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import type {
  SimulationModuleType,
  StoredSimulationRecord,
  VehicleCategory,
} from "../types/domain.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "../../data");
const SIMULATION_HISTORY_FILE = path.join(DATA_DIR, "simulation-history.json");

const MAX_RECORDS = 50;

const VALID_MODULES = new Set<SimulationModuleType>([
  "comparison",
  "fuel_cost",
  "ice_maintenance",
  "ev_energy",
  "home_charging",
  "battery_feasibility",
  "battery_degradation",
  "battery_replacement",
  "consultation",
  "facility_route",
]);

function generateSimulationId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SIM-${y}${m}${d}-${suffix}`;
}

export class SimulationRepository {
  private ensureFile(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(SIMULATION_HISTORY_FILE)) {
      fs.writeFileSync(SIMULATION_HISTORY_FILE, "[]", "utf-8");
    }
  }

  private readAll(): StoredSimulationRecord[] {
    this.ensureFile();
    try {
      const raw = fs.readFileSync(SIMULATION_HISTORY_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredSimulationRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(records: StoredSimulationRecord[]): void {
    this.ensureFile();
    fs.writeFileSync(
      SIMULATION_HISTORY_FILE,
      JSON.stringify(records.slice(0, MAX_RECORDS), null, 2),
      "utf-8"
    );
  }

  list(moduleFilter?: SimulationModuleType): StoredSimulationRecord[] {
    const all = this.readAll();
    if (moduleFilter && VALID_MODULES.has(moduleFilter)) {
      return all.filter((r) => r.module === moduleFilter);
    }
    return all;
  }

  getById(id: string): StoredSimulationRecord | undefined {
    return this.readAll().find((r) => r.id === id);
  }

  record(input: {
    id?: string;
    module: SimulationModuleType;
    scenarioName: string;
    createdAt?: string;
    vehicleSummary?: {
      iceName?: string;
      evName?: string;
      category?: VehicleCategory;
    };
    inputs?: Record<string, unknown>;
    result: Record<string, unknown>;
  }): { ok: boolean; data?: StoredSimulationRecord; error?: string } {
    if (!VALID_MODULES.has(input.module)) {
      return { ok: false, error: "Jenis modul simulasi tidak valid." };
    }
    if (!input.result || typeof input.result !== "object") {
      return { ok: false, error: "Data hasil simulasi wajib berupa objek valid." };
    }

    const all = this.readAll();
    const record: StoredSimulationRecord = {
      id:
        input.id && /^SIM-[A-Z0-9-]+$/i.test(input.id.trim())
          ? input.id.trim().toUpperCase()
          : generateSimulationId(),
      module: input.module,
      scenarioName:
        String(input.scenarioName || "").trim() || `Simulasi ${input.module}`,
      createdAt:
        input.createdAt && !Number.isNaN(Date.parse(input.createdAt))
          ? input.createdAt
          : new Date().toISOString(),
      vehicleSummary: input.vehicleSummary,
      inputs: input.inputs ?? {},
      result: input.result,
    };

    // Replace existing record with same ID or prepend newest
    const filtered = all.filter((item) => item.id !== record.id);
    filtered.unshift(record);
    this.writeAll(filtered);

    return { ok: true, data: record };
  }

  delete(id: string): boolean {
    const all = this.readAll();
    const next = all.filter((item) => item.id !== id);
    if (next.length === all.length) return false;
    this.writeAll(next);
    return true;
  }
}

export const simulationRepository = new SimulationRepository();

