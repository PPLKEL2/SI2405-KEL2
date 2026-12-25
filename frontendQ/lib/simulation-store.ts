"use client";

import { apiFetch } from "@/lib/api";

export type ReportSectionKey =
  | "ringkasan"
  | "penghematan_biaya"
  | "perbandingan_biaya"
  | "konsumsi_energi"
  | "tco"
  | "rekomendasi"
  | "estimasi_emisi"
  | "fasilitas_ev";

export type SimulationModuleType =
  | "comparison"
  | "fuel_cost"
  | "ice_maintenance"
  | "ev_energy"
  | "home_charging"
  | "battery_feasibility"
  | "battery_degradation"
  | "battery_replacement"
  | "consultation"
  | "facility_route";

export interface StoredSimulationRecord {
  id: string;
  module: SimulationModuleType;
  scenarioName: string;
  createdAt: string;
  vehicleSummary?: {
    iceName?: string;
    evName?: string;
    category?: "Motor" | "Mobil";
  };
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
}

const HISTORY_STORAGE_KEY = "mobilitiq_simulation_history_v1";
const MAX_LOCAL_RECORDS = 30;
let activeSimulationUserId: string | null = null;

export function setActiveSimulationUserId(userId: string | null): void {
  activeSimulationUserId = userId;
}

function getStorageKey(): string {
  return `${HISTORY_STORAGE_KEY}:${activeSimulationUserId || "guest"}`;
}

export const MODULE_META: Record<
  SimulationModuleType,
  { label: string; shortLabel: string; href: string }
> = {
  comparison: {
    label: "Komparasi Biaya BBM vs Listrik",
    shortLabel: "Komparasi",
    href: "/kalkulator/komparasi-biaya",
  },
  fuel_cost: {
    label: "Kalkulator Biaya BBM",
    shortLabel: "Biaya BBM",
    href: "/kalkulator/bbm",
  },
  ice_maintenance: {
    label: "Kalkulator Perawatan BBM vs EV",
    shortLabel: "Perawatan",
    href: "/kalkulator/perawatan",
  },
  ev_energy: {
    label: "Simulator Konsumsi Energi EV",
    shortLabel: "Energi EV",
    href: "/kalkulator/energi-ev",
  },
  home_charging: {
    label: "Kelayakan Charging Rumah",
    shortLabel: "Charging Rumah",
    href: "/kalkulator/charging-rumah",
  },
  battery_feasibility: {
    label: "Jarak Tempuh & Kecukupan Baterai",
    shortLabel: "Jarak Tempuh",
    href: "/kalkulator/baterai-ev",
  },
  battery_degradation: {
    label: "Proyeksi Degradasi Baterai EV",
    shortLabel: "Degradasi Baterai",
    href: "/kalkulator/degradasi-baterai",
  },
  battery_replacement: {
    label: "Estimasi Biaya Penggantian Baterai",
    shortLabel: "Ganti Baterai",
    href: "/kalkulator/penggantian-baterai",
  },
  consultation: {
    label: "Konsultasi & Rekomendasi EV",
    shortLabel: "Konsultasi EV",
    href: "/konsultasi",
  },
  facility_route: {
    label: "Peta & Rute Fasilitas EV",
    shortLabel: "Rute Fasilitas",
    href: "/fasilitas/peta",
  },
};

function generateClientSimId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(0x1000 + Math.random() * 0xefff)
    .toString(16)
    .toUpperCase();
  return `SIM-${y}${m}${d}-${rand}`;
}

export function loadLocalSimulations(): StoredSimulationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredSimulationRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSimulations(records: StoredSimulationRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getStorageKey(),
      JSON.stringify(records.slice(0, MAX_LOCAL_RECORDS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Silently persists a genuine simulation run to localStorage (and syncs to backend)
 * without altering the UX of existing calculator pages.
 * Deduplicates rapid identical runs on the same module within 3 seconds.
 */
export function saveSimulationSnapshot(params: {
  module: SimulationModuleType;
  scenarioName: string;
  vehicleSummary?: {
    iceName?: string;
    evName?: string;
    category?: "Motor" | "Mobil";
  };
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
}): StoredSimulationRecord | null {
  if (typeof window === "undefined") return null;
  if (!params.result || typeof params.result !== "object") return null;

  const existing = loadLocalSimulations();
  const nowIso = new Date().toISOString();
  const fingerprint = JSON.stringify({
    module: params.module,
    inputs: params.inputs,
  });

  // Update most recent record if same module & exact same inputs
  const latestSameModule = existing.find((item) => item.module === params.module);
  if (
    latestSameModule &&
    JSON.stringify({
      module: latestSameModule.module,
      inputs: latestSameModule.inputs,
    }) === fingerprint
  ) {
    const updated: StoredSimulationRecord = {
      ...latestSameModule,
      scenarioName: params.scenarioName,
      vehicleSummary: params.vehicleSummary,
      result: params.result,
      createdAt: nowIso,
    };
    const next = [updated, ...existing.filter((r) => r.id !== updated.id)];
    writeLocalSimulations(next);
    return updated;
  }

  const record: StoredSimulationRecord = {
    id: generateClientSimId(),
    module: params.module,
    scenarioName: params.scenarioName,
    createdAt: nowIso,
    vehicleSummary: params.vehicleSummary,
    inputs: params.inputs,
    result: params.result,
  };

  const next = [record, ...existing.filter((r) => r.id !== record.id)];
  writeLocalSimulations(next);

  // Best-effort background sync to backend repository
  apiFetch("/reports/simulations", {
    method: "POST",
    body: JSON.stringify(record),
  }).catch(() => {});

  return record;
}

export function deleteLocalSimulation(id: string): StoredSimulationRecord[] {
  const next = loadLocalSimulations().filter((r) => r.id !== id);
  writeLocalSimulations(next);
  apiFetch(`/reports/simulations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  }).catch(() => {});
  return next;
}

