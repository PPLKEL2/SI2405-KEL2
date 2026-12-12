export type VehicleCategory = "Motor" | "Mobil";

/**
 * Batas minimal & maksimal spesifikasi kendaraan listrik per kategori.
 * Dipakai frontend untuk atribut min/max/step dan pesan validasi di form Katalog EV Mitra (PBI 03).
 * Backend (sumber kebenaran validasi) ada di backendQ/src/data/ev-spec-limits.ts —
 * jika angka diubah di sini, ubah juga di sana.
 */
export interface SpecLimit {
  min: number;
  max: number;
  step: number;
  unit: string;
  label: string;
}

export type EvSpecKey =
  | "otrPriceIdr"
  | "batteryKwh"
  | "consumptionKwh100km"
  | "wltpRangeKm"
  | "motorPowerKw"
  | "acChargerKw"
  | "dcChargerKw";

export const EV_SPEC_LIMITS: Record<VehicleCategory, Record<EvSpecKey, SpecLimit>> = {
  Motor: {
    otrPriceIdr: { min: 10_000_000, max: 150_000_000, step: 500_000, unit: "Rp", label: "Harga OTR" },
    batteryKwh: { min: 1, max: 15, step: 0.1, unit: "kWh", label: "Kapasitas baterai" },
    consumptionKwh100km: { min: 1, max: 8, step: 0.1, unit: "kWh/100 km", label: "Konsumsi energi" },
    wltpRangeKm: { min: 30, max: 300, step: 5, unit: "km", label: "Jarak tempuh WLTP" },
    motorPowerKw: { min: 1, max: 50, step: 0.5, unit: "kW", label: "Daya motor" },
    acChargerKw: { min: 0.2, max: 3.5, step: 0.1, unit: "kW", label: "Daya charger AC" },
    dcChargerKw: { min: 0, max: 10, step: 0.5, unit: "kW", label: "Daya fast charging DC" },
  },
  Mobil: {
    otrPriceIdr: { min: 100_000_000, max: 3_000_000_000, step: 5_000_000, unit: "Rp", label: "Harga OTR" },
    batteryKwh: { min: 10, max: 150, step: 0.5, unit: "kWh", label: "Kapasitas baterai" },
    consumptionKwh100km: { min: 8, max: 30, step: 0.1, unit: "kWh/100 km", label: "Konsumsi energi" },
    wltpRangeKm: { min: 100, max: 1000, step: 10, unit: "km", label: "Jarak tempuh WLTP" },
    motorPowerKw: { min: 20, max: 800, step: 5, unit: "kW", label: "Daya motor" },
    acChargerKw: { min: 2.2, max: 22, step: 0.1, unit: "kW", label: "Daya charger AC" },
    dcChargerKw: { min: 0, max: 400, step: 5, unit: "kW", label: "Daya fast charging DC" },
  },
};

const idFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function describeLimit(limit: SpecLimit): string {
  const lo = idFmt.format(limit.min);
  const hi = idFmt.format(limit.max);
  return limit.unit === "Rp" ? `Rp ${lo} s.d. Rp ${hi}` : `${lo} s.d. ${hi} ${limit.unit}`;
}
