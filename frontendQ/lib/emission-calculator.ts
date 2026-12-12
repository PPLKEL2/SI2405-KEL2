export interface FuelEmissionFactor {
  id: string;
  name: string;
  shortLabel: string;
  kgCo2ePerLiter: number;
  source: string;
  note: string;
}

export interface EvEmissionUnit {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  consumptionKwh100km: number;
}

export interface EmissionCalculationInput {
  fuelTypeId: string;
  distanceKmPerDayRaw: string;
  efficiencyKmPerLiterRaw: string;
  evUnit: EvEmissionUnit;
  useSolarRooftop: boolean;
}

export interface EmissionCalculationResult {
  fuel: FuelEmissionFactor;
  evUnit: EvEmissionUnit;
  useSolarRooftop: boolean;
  distanceKmPerDay: number;
  efficiencyKmPerLiter: number;
  // Konsumsi BBM
  dailyFuelLiters: number;
  monthlyFuelLiters: number;
  yearlyFuelLiters: number;
  // Emisi BBM (kg CO2e)
  bbmDailyKg: number;
  bbmMonthlyKg: number;
  bbmYearlyKg: number;
  bbmYearlyTon: number;
  // Konsumsi & Emisi Listrik EV (kg CO2e)
  evEmissionFactorKgPerKwh: number;
  evEmissionSource: string;
  evDailyKwh: number;
  evMonthlyKwh: number;
  evYearlyKwh: number;
  evDailyKg: number;
  evMonthlyKg: number;
  evYearlyKg: number;
  // Perbandingan & Dampak Lingkungan
  annualReductionKg: number;
  fiveYearReductionKg: number;
  reductionPercentage: number;
  equivalentTreesPerYear: number;
}

export interface EmissionCalculationResponse {
  ok: boolean;
  data?: EmissionCalculationResult;
  error?: string;
  fieldErrors?: {
    distance?: string;
    efficiency?: string;
    fuelType?: string;
  };
}

export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 365;
export const PLN_GRID_EMISSION_FACTOR = 0.87;
export const SOLAR_ROOFTOP_EMISSION_FACTOR = 0.05;
export const CO2E_PER_TREE_KG_YEAR = 21.77;

export const PLN_GRID_EMISSION_SOURCE =
  "Kementerian ESDM — Faktor Emisi Grid Listrik Nasional (0,87 kg CO₂e/kWh)";
export const SOLAR_ROOFTOP_EMISSION_SOURCE =
  "IPCC Lifecycle Assessment — PLTS Atap (0,05 kg CO₂e/kWh)";

export const DEFAULT_EMISSION_SAMPLE = {
  fuelTypeId: "pertalite",
  distanceKmPerDay: "60",
  efficiencyKmPerLiter: "45",
  evUnitId: "ev-polytron-fox-r",
  useSolarRooftop: false,
} as const;

export const FUEL_EMISSION_FACTORS: FuelEmissionFactor[] = [
  {
    id: "pertalite",
    name: "Pertalite (RON 90)",
    shortLabel: "Pertalite",
    kgCo2ePerLiter: 2.28,
    source: "Kementerian ESDM / IPCC 2006 Guidelines",
    note: "Faktor emisi pembakaran bensin RON 90 pada kendaraan bermotor konvensional.",
  },
  {
    id: "pertamax",
    name: "Pertamax (RON 92)",
    shortLabel: "Pertamax",
    kgCo2ePerLiter: 2.31,
    source: "Kementerian ESDM / IPCC 2006 Guidelines",
    note: "Faktor emisi pembakaran bensin RON 92 pada kendaraan bermotor konvensional.",
  },
  {
    id: "pertamax_turbo",
    name: "Pertamax Turbo (RON 98)",
    shortLabel: "Pertamax Turbo",
    kgCo2ePerLiter: 2.35,
    source: "Kementerian ESDM / IPCC 2006 Guidelines",
    note: "Faktor emisi pembakaran bensin oktan tinggi RON 98.",
  },
  {
    id: "solar",
    name: "Solar / BioSolar",
    shortLabel: "Solar / BioSolar",
    kgCo2ePerLiter: 2.68,
    source: "Kementerian ESDM / IPCC 2006 Guidelines",
    note: "Faktor emisi pembakaran bahan bakar diesel / solar kendaraan bermotor.",
  },
  {
    id: "dexlite",
    name: "Dexlite / Pertamina Dex",
    shortLabel: "Dexlite / Dex",
    kgCo2ePerLiter: 2.7,
    source: "Kementerian ESDM / IPCC 2006 Guidelines",
    note: "Faktor emisi pembakaran bahan bakar diesel angka cetane tinggi.",
  },
];

export const DEFAULT_EV_EMISSION_UNITS: EvEmissionUnit[] = [
  {
    id: "ev-polytron-fox-r",
    brand: "Polytron",
    modelName: "Fox-R",
    category: "Motor",
    consumptionKwh100km: 2.9,
  },
  {
    id: "ev-alva-one",
    brand: "Alva",
    modelName: "One XP",
    category: "Motor",
    consumptionKwh100km: 3.1,
  },
  {
    id: "ev-gesits-g1",
    brand: "Gesits",
    modelName: "G1 DLX",
    category: "Motor",
    consumptionKwh100km: 3.0,
  },
  {
    id: "ev-united-t1800",
    brand: "United",
    modelName: "T1800",
    category: "Motor",
    consumptionKwh100km: 2.6,
  },
  {
    id: "ev-wuling-air-ev",
    brand: "Wuling",
    modelName: "Air ev Long Range",
    category: "Mobil",
    consumptionKwh100km: 9.2,
  },
  {
    id: "ev-wuling-binguo",
    brand: "Wuling",
    modelName: "BinguoEV 410 km",
    category: "Mobil",
    consumptionKwh100km: 11.4,
  },
  {
    id: "ev-byd-atto3",
    brand: "BYD",
    modelName: "Atto 3 Superior",
    category: "Mobil",
    consumptionKwh100km: 14.9,
  },
  {
    id: "ev-hyundai-ioniq5",
    brand: "Hyundai",
    modelName: "Ioniq 5 Prime Long Range",
    category: "Mobil",
    consumptionKwh100km: 16.8,
  },
];

export function formatDecimalId(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatKgCo2e(value: number, decimals = 2): string {
  return `${formatDecimalId(value, decimals)} kg CO₂e`;
}

export function getFuelEmissionFactor(fuelTypeId: string): FuelEmissionFactor | undefined {
  return FUEL_EMISSION_FACTORS.find((f) => f.id === fuelTypeId);
}

export function calculateEmissionEstimate(
  input: EmissionCalculationInput
): EmissionCalculationResponse {
  const fieldErrors: { distance?: string; efficiency?: string; fuelType?: string } = {};

  const fuel = getFuelEmissionFactor(input.fuelTypeId);
  if (!fuel) {
    fieldErrors.fuelType = "Jenis BBM tidak ditemukan dalam data faktor emisi.";
  }

  const distanceTrimmed = input.distanceKmPerDayRaw.trim();
  const distanceNum = distanceTrimmed === "" ? Number.NaN : Number(distanceTrimmed);
  if (distanceTrimmed === "" || !Number.isFinite(distanceNum)) {
    fieldErrors.distance = "Jarak tempuh harian wajib diisi dengan angka yang valid.";
  } else if (distanceNum < 0) {
    fieldErrors.distance = "Jarak tempuh harian tidak boleh bernilai negatif.";
  } else if (distanceNum > 5000) {
    fieldErrors.distance = "Jarak tempuh harian melebihi batas wajar (maks. 5.000 km/hari).";
  }

  const efficiencyTrimmed = input.efficiencyKmPerLiterRaw.trim();
  const efficiencyNum = efficiencyTrimmed === "" ? Number.NaN : Number(efficiencyTrimmed);
  if (efficiencyTrimmed === "" || !Number.isFinite(efficiencyNum)) {
    fieldErrors.efficiency = "Efisiensi konsumsi BBM (km/liter) wajib diisi dengan angka yang valid.";
  } else if (efficiencyNum <= 0) {
    fieldErrors.efficiency = "Efisiensi konsumsi BBM harus lebih besar dari 0 km/liter.";
  } else if (efficiencyNum > 200) {
    fieldErrors.efficiency = "Efisiensi konsumsi BBM melebihi batas wajar (maks. 200 km/liter).";
  }

  const firstError = fieldErrors.distance || fieldErrors.efficiency || fieldErrors.fuelType;
  if (firstError || !fuel) {
    return {
      ok: false,
      error: firstError || "Parameter estimasi emisi tidak valid.",
      fieldErrors,
    };
  }

  const dailyFuelLiters = distanceNum / efficiencyNum;
  const monthlyFuelLiters = dailyFuelLiters * DAYS_PER_MONTH;
  const yearlyFuelLiters = dailyFuelLiters * DAYS_PER_YEAR;

  const bbmDailyKg = dailyFuelLiters * fuel.kgCo2ePerLiter;
  const bbmMonthlyKg = bbmDailyKg * DAYS_PER_MONTH;
  const bbmYearlyKg = bbmDailyKg * DAYS_PER_YEAR;
  const bbmYearlyTon = bbmYearlyKg / 1000;

  const evConsumption =
    Number.isFinite(input.evUnit.consumptionKwh100km) && input.evUnit.consumptionKwh100km > 0
      ? input.evUnit.consumptionKwh100km
      : 2.9;
  const evEmissionFactorKgPerKwh = input.useSolarRooftop
    ? SOLAR_ROOFTOP_EMISSION_FACTOR
    : PLN_GRID_EMISSION_FACTOR;
  const evEmissionSource = input.useSolarRooftop
    ? SOLAR_ROOFTOP_EMISSION_SOURCE
    : PLN_GRID_EMISSION_SOURCE;

  const evDailyKwh = (distanceNum / 100) * evConsumption;
  const evMonthlyKwh = evDailyKwh * DAYS_PER_MONTH;
  const evYearlyKwh = evDailyKwh * DAYS_PER_YEAR;

  const evDailyKg = evDailyKwh * evEmissionFactorKgPerKwh;
  const evMonthlyKg = evDailyKg * DAYS_PER_MONTH;
  const evYearlyKg = evDailyKg * DAYS_PER_YEAR;

  const rawReductionKg = bbmYearlyKg - evYearlyKg;
  const annualReductionKg = Math.max(0, rawReductionKg);
  const fiveYearReductionKg = annualReductionKg * 5;
  const reductionPercentage =
    bbmYearlyKg > 0 ? Math.max(0, Math.round((rawReductionKg / bbmYearlyKg) * 100)) : 0;
  const equivalentTreesPerYear = Math.round(annualReductionKg / CO2E_PER_TREE_KG_YEAR);

  return {
    ok: true,
    data: {
      fuel,
      evUnit: input.evUnit,
      useSolarRooftop: input.useSolarRooftop,
      distanceKmPerDay: distanceNum,
      efficiencyKmPerLiter: efficiencyNum,
      dailyFuelLiters,
      monthlyFuelLiters,
      yearlyFuelLiters,
      bbmDailyKg,
      bbmMonthlyKg,
      bbmYearlyKg,
      bbmYearlyTon,
      evEmissionFactorKgPerKwh,
      evEmissionSource,
      evDailyKwh,
      evMonthlyKwh,
      evYearlyKwh,
      evDailyKg,
      evMonthlyKg,
      evYearlyKg,
      annualReductionKg,
      fiveYearReductionKg,
      reductionPercentage,
      equivalentTreesPerYear,
    },
  };
}
