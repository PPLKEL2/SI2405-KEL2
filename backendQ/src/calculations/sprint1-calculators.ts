import type {
  BatteryDegradationInput,
  BatteryDegradationResult,
  BatteryFeasibilityInput,
  BatteryFeasibilityResult,
  BatteryReplacementCostInput,
  BatteryReplacementCostResult,
  BatteryYearlyProjectionPoint,
  ComparisonInput,
  ComparisonResult,
  EvEnergyInput,
  EvEnergyResult,
  FacilityRouteInput,
  FacilityRouteResult,
  FuelCostInput,
  FuelCostResult,
  HomeChargingFeasibilityStatus,
  HomeChargingInput,
  HomeChargingResult,
  IceMaintenanceInput,
  IceMaintenanceResult,
  MaintenanceComponentItem,
  MaintenanceComparisonData,
  VehicleFinancingInput,
  VehicleFinancingResult,
} from "../types/domain.js";
import {
  BATTERY_DEGRADATION_MODELS,
  BATTERY_REPLACEMENT_PRICE_PRESETS,
  ICE_VEHICLE_PRESETS,
  EV_MAINTENANCE_PRESETS,
  FINANCING_DEFAULT_INTEREST_RATE_PCT,
  FINANCING_MAX_INTEREST_RATE_PCT,
  FINANCING_MAX_VEHICLE_PRICE_IDR,
  FINANCING_MIN_VEHICLE_PRICE_IDR,
  FINANCING_TENOR_OPTIONS_MONTHS,
} from "../data/reference-presets.js";

// PBI 01: Kalkulator Biaya BBM Kendaraan Konvensional
export function calculateFuelCost(input: Partial<FuelCostInput>): {
  ok: boolean;
  data?: FuelCostResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const vehicleCategory = input.vehicleCategory;
  if (vehicleCategory !== "Motor" && vehicleCategory !== "Mobil") {
    errors.vehicleCategory = "Jenis kendaraan wajib dipilih (Motor atau Mobil).";
  }

  const fuelPricePerLiter = Number(input.fuelPricePerLiter);
  if (!Number.isFinite(fuelPricePerLiter) || fuelPricePerLiter <= 0 || fuelPricePerLiter > 100000) {
    errors.fuelPricePerLiter = "Harga BBM per liter wajib berupa angka positif (> Rp 0).";
  }

  const kmPerLiter = Number(input.kmPerLiter);
  if (!Number.isFinite(kmPerLiter) || kmPerLiter <= 0 || kmPerLiter > 150) {
    errors.kmPerLiter = "Konsumsi BBM wajib berupa angka positif antara 0,5 s.d. 150 km/liter.";
  }

  const distanceInputKm = Number(input.distanceInputKm);
  if (!Number.isFinite(distanceInputKm) || distanceInputKm <= 0 || distanceInputKm > 30000) {
    errors.distanceInputKm = "Jarak tempuh wajib berupa angka lebih besar dari 0 km.";
  }

  const distancePeriod = input.distancePeriod === "MONTHLY" ? "MONTHLY" : "DAILY";

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const dailyDistanceKm =
    distancePeriod === "MONTHLY" ? distanceInputKm / 30 : distanceInputKm;
  const monthlyDistanceKm =
    distancePeriod === "MONTHLY" ? distanceInputKm : distanceInputKm * 30;
  const annualDistanceKm = dailyDistanceKm * 365;

  const dailyLiters = dailyDistanceKm / kmPerLiter;
  const monthlyLiters = monthlyDistanceKm / kmPerLiter;
  const annualLiters = annualDistanceKm / kmPerLiter;

  const dailyCostIdr = Math.round(dailyLiters * fuelPricePerLiter);
  const monthlyCostIdr = Math.round(monthlyLiters * fuelPricePerLiter);
  const annualCostIdr = Math.round(annualLiters * fuelPricePerLiter);
  const costPerKmIdr = Math.round(fuelPricePerLiter / kmPerLiter);

  return {
    ok: true,
    data: {
      vehicleCategory: vehicleCategory!,
      vehiclePresetName: input.vehiclePresetName || `Kendaraan ${vehicleCategory}`,
      fuelTypeCode: input.fuelTypeCode || "BBM_PERTALITE_RON90",
      fuelPricePerLiter: Math.round(fuelPricePerLiter),
      kmPerLiter: Number(kmPerLiter.toFixed(2)),
      dailyDistanceKm: Number(dailyDistanceKm.toFixed(1)),
      monthlyDistanceKm: Math.round(monthlyDistanceKm),
      annualDistanceKm: Math.round(annualDistanceKm),
      dailyLiters: Number(dailyLiters.toFixed(2)),
      monthlyLiters: Number(monthlyLiters.toFixed(2)),
      annualLiters: Number(annualLiters.toFixed(1)),
      dailyCostIdr,
      monthlyCostIdr,
      annualCostIdr,
      costPerKmIdr,
    },
  };
}

// PBI 02: Kalkulator Biaya Perawatan Kendaraan Konvensional
export function calculateIceMaintenance(input: Partial<IceMaintenanceInput>): {
  ok: boolean;
  data?: IceMaintenanceResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const vehicleCategory = input.vehicleCategory;
  if (vehicleCategory !== "Motor" && vehicleCategory !== "Mobil") {
    errors.vehicleCategory = "Jenis kendaraan wajib dipilih (Motor atau Mobil).";
  }

  const dailyDistanceKm = Number(input.dailyDistanceKm);
  if (!Number.isFinite(dailyDistanceKm) || dailyDistanceKm <= 0 || dailyDistanceKm > 1000) {
    errors.dailyDistanceKm = "Jarak tempuh harian wajib berupa angka antara 1 s.d. 1.000 km.";
  }

  const ownershipYears = Number(input.ownershipYears);
  if (!Number.isFinite(ownershipYears) || ownershipYears < 1 || ownershipYears > 15) {
    errors.ownershipYears = "Periode kepemilikan wajib berupa angka antara 1 s.d. 15 tahun.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const preset =
    ICE_VEHICLE_PRESETS.find((p) => p.id === input.vehiclePresetId) ||
    ICE_VEHICLE_PRESETS.find((p) => p.category === vehicleCategory) ||
    ICE_VEHICLE_PRESETS[0];

  // Faktor skala intensitas pemakaian (acuan normal 40 km/hari = 14.600 km/tahun)
  const annualDistanceKm = Math.round(dailyDistanceKm * 365);
  const usageFactor = Math.max(0.4, annualDistanceKm / 14600);

  const oilAnnual = Math.round(preset.annualOilAndFilterIdr * usageFactor);
  const sparkAnnual = Math.round(preset.annualSparkPlugIdr * usageFactor);
  const serviceAnnual = Math.round(preset.annualPeriodicServiceIdr * usageFactor);
  const tiresAnnual = Math.round(preset.annualTiresAndBrakesIdr * usageFactor);
  const stnkAnnual =
    input.customAnnualStnkTaxIdr !== undefined && Number(input.customAnnualStnkTaxIdr) >= 0
      ? Math.round(Number(input.customAnnualStnkTaxIdr))
      : preset.annualStnkTaxIdr;

  const components: MaintenanceComponentItem[] = [
    {
      id: "oil_filter",
      name: "Oli Mesin, Oli Transmisi & Filter",
      description: "Penggantian pelumas rutin dan saringan oli berdasarkan jarak tempuh",
      annualCostIdr: oilAnnual,
      monthlyCostIdr: Math.round(oilAnnual / 12),
      enabled: input.includeOilAndFilter !== false,
    },
    {
      id: "spark_ignition",
      name: "Busi, Filter Udara & Sistem Pengapian",
      description: "Penggantian busi, pembersihan injektor, dan saringan udara",
      annualCostIdr: sparkAnnual,
      monthlyCostIdr: Math.round(sparkAnnual / 12),
      enabled: input.includeSparkPlugAndIgnition !== false,
    },
    {
      id: "periodic_service",
      name: "Jasa Servis Berkala & Tune-Up",
      description: "Biaya pemeriksaan berkala di bengkel untuk mesin konvensional",
      annualCostIdr: serviceAnnual,
      monthlyCostIdr: Math.round(serviceAnnual / 12),
      enabled: input.includePeriodicService !== false,
    },
    {
      id: "tires_brakes",
      name: "Kampas Rem, Ban & Sabuk Penggerak (CVT/Belt)",
      description: "Komponen aus berkala akibat gesekan mekanis",
      annualCostIdr: tiresAnnual,
      monthlyCostIdr: Math.round(tiresAnnual / 12),
      enabled: input.includeTiresAndBrakes !== false,
    },
    {
      id: "stnk_tax",
      name: "Pajak STNK Tahunan (PKB)",
      description: "Kewajiban pajak tahunan kendaraan konvensional",
      annualCostIdr: stnkAnnual,
      monthlyCostIdr: Math.round(stnkAnnual / 12),
      enabled: input.includeAnnualStnkTax !== false,
    },
  ];

  const activeComponents = components.filter((c) => c.enabled);
  const annualMaintenanceIdr = activeComponents.reduce(
    (sum, item) => sum + item.annualCostIdr,
    0
  );
  const monthlyMaintenanceIdr = Math.round(annualMaintenanceIdr / 12);
  const totalOwnershipMaintenanceIdr = Math.round(annualMaintenanceIdr * ownershipYears);
  const costPerKmIdr =
    annualDistanceKm > 0 ? Math.round(annualMaintenanceIdr / annualDistanceKm) : 0;

  // PBI 02 / KEL2-55: Estimasi Komparasi Biaya Perawatan BBM vs EV
  const evPreset =
    EV_MAINTENANCE_PRESETS.find((p) => p.id === input.evPresetId) ||
    EV_MAINTENANCE_PRESETS.find((p) => p.category === vehicleCategory) ||
    EV_MAINTENANCE_PRESETS[0];

  const evServiceAnnual =
    input.customEvAnnualServiceIdr !== undefined && Number(input.customEvAnnualServiceIdr) >= 0
      ? Math.round(Number(input.customEvAnnualServiceIdr))
      : Math.round(evPreset.annualPeriodicServiceIdr * usageFactor);
  const evTiresAnnual = Math.round(evPreset.annualTiresAndBrakesIdr * usageFactor);
  const evBatteryCheckAnnual = Math.round(evPreset.annualBatteryInspectionIdr * usageFactor);
  const evStnkAnnual = evPreset.annualStnkTaxIdr;

  const evComponents: MaintenanceComponentItem[] = [
    {
      id: "ev_service",
      name: "Jasa Servis Motor Listrik, Inverter & Sistem Pendingin",
      description: "Inspeksi powertrain elektrik tanpa penggantian oli/filter mesin",
      annualCostIdr: evServiceAnnual,
      monthlyCostIdr: Math.round(evServiceAnnual / 12),
      enabled: true,
    },
    {
      id: "ev_tires_brakes",
      name: "Ban & Kampas Rem (Regenerative Braking)",
      description: "Kampas rem lebih awet berkat pengereman regeneratif",
      annualCostIdr: evTiresAnnual,
      monthlyCostIdr: Math.round(evTiresAnnual / 12),
      enabled: true,
    },
    {
      id: "ev_battery_check",
      name: "Inspeksi Rutin Baterai & Soket Kelistrikan",
      description: "Diagnostik State-of-Health (SoH) baterai dan soket charging",
      annualCostIdr: evBatteryCheckAnnual,
      monthlyCostIdr: Math.round(evBatteryCheckAnnual / 12),
      enabled: true,
    },
    {
      id: "ev_stnk_tax",
      name: "Pajak STNK Tahunan EV (PKB Keringanan/Tarif Rendah)",
      description: "Insentif bebas/keringanan PKB untuk kendaraan listrik murni",
      annualCostIdr: evStnkAnnual,
      monthlyCostIdr: Math.round(evStnkAnnual / 12),
      enabled: true,
    },
  ];

  const evAnnualMaintenanceIdr = evComponents.reduce((sum, c) => sum + c.annualCostIdr, 0);
  const evMonthlyMaintenanceIdr = Math.round(evAnnualMaintenanceIdr / 12);
  const evTotalOwnershipMaintenanceIdr = Math.round(evAnnualMaintenanceIdr * ownershipYears);

  const annualSavingsIdr = Math.max(0, annualMaintenanceIdr - evAnnualMaintenanceIdr);
  const monthlySavingsIdr = Math.max(0, monthlyMaintenanceIdr - evMonthlyMaintenanceIdr);
  const totalOwnershipSavingsIdr = Math.max(
    0,
    totalOwnershipMaintenanceIdr - evTotalOwnershipMaintenanceIdr
  );
  const savingsPercentage =
    annualMaintenanceIdr > 0
      ? Math.round((annualSavingsIdr / annualMaintenanceIdr) * 100)
      : 0;

  const evComparison: MaintenanceComparisonData = {
    evPresetName: evPreset.name,
    evAnnualMaintenanceIdr,
    evMonthlyMaintenanceIdr,
    evTotalOwnershipMaintenanceIdr,
    annualSavingsIdr,
    monthlySavingsIdr,
    totalOwnershipSavingsIdr,
    savingsPercentage,
    evComponents,
  };

  return {
    ok: true,
    data: {
      vehicleCategory: vehicleCategory!,
      ownershipYears: Math.round(ownershipYears),
      dailyDistanceKm: Number(dailyDistanceKm.toFixed(1)),
      annualDistanceKm,
      components,
      monthlyMaintenanceIdr,
      annualMaintenanceIdr,
      totalOwnershipMaintenanceIdr,
      costPerKmIdr,
      evComparison,
    },
  };
}

// PBI 07: Simulator Konsumsi Energi EV
export function calculateEvEnergy(input: Partial<EvEnergyInput>): {
  ok: boolean;
  data?: EvEnergyResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const consumptionKwh100km = Number(input.consumptionKwh100km);
  if (!Number.isFinite(consumptionKwh100km) || consumptionKwh100km <= 0 || consumptionKwh100km > 100) {
    errors.consumptionKwh100km =
      "Konsumsi energi EV wajib berupa angka antara 0,1 s.d. 100 kWh/100 km.";
  }

  const dailyDistanceKm = Number(input.dailyDistanceKm);
  if (!Number.isFinite(dailyDistanceKm) || dailyDistanceKm <= 0 || dailyDistanceKm > 2000) {
    errors.dailyDistanceKm = "Jarak perjalanan harian wajib lebih besar dari 0 km.";
  }

  const homeChargingPercentage =
    input.homeChargingPercentage !== undefined ? Number(input.homeChargingPercentage) : 85;
  if (
    !Number.isFinite(homeChargingPercentage) ||
    homeChargingPercentage < 0 ||
    homeChargingPercentage > 100
  ) {
    errors.homeChargingPercentage = "Porsi pengisian di rumah harus antara 0% s.d. 100%.";
  }

  const homeTariffPerKwh =
    input.homeTariffPerKwh !== undefined ? Number(input.homeTariffPerKwh) : 1444.7;
  if (!Number.isFinite(homeTariffPerKwh) || homeTariffPerKwh <= 0) {
    errors.homeTariffPerKwh = "Tarif listrik rumah harus lebih besar dari Rp 0/kWh.";
  }

  const spkluTariffPerKwh =
    input.spkluTariffPerKwh !== undefined ? Number(input.spkluTariffPerKwh) : 2466;
  if (!Number.isFinite(spkluTariffPerKwh) || spkluTariffPerKwh <= 0) {
    errors.spkluTariffPerKwh = "Tarif SPKLU harus lebih besar dari Rp 0/kWh.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const monthlyDistanceKm = dailyDistanceKm * 30;
  const annualDistanceKm = dailyDistanceKm * 365;

  const dailyKwh = (dailyDistanceKm * consumptionKwh100km) / 100;
  const monthlyKwh = (monthlyDistanceKm * consumptionKwh100km) / 100;
  const annualKwh = (annualDistanceKm * consumptionKwh100km) / 100;

  const spkluChargingPercentage = 100 - homeChargingPercentage;
  const homeShare = homeChargingPercentage / 100;
  const spkluShare = spkluChargingPercentage / 100;

  const homeMonthlyKwh = monthlyKwh * homeShare;
  const spkluMonthlyKwh = monthlyKwh * spkluShare;

  const weightedTariffPerKwh =
    homeShare * homeTariffPerKwh + spkluShare * spkluTariffPerKwh;

  const homeCostMonthly = Math.round(homeMonthlyKwh * homeTariffPerKwh);
  const spkluCostMonthly = Math.round(spkluMonthlyKwh * spkluTariffPerKwh);
  const totalCostMonthly = Math.round(monthlyKwh * weightedTariffPerKwh);
  const totalCostDaily = Math.round(dailyKwh * weightedTariffPerKwh);
  const totalCostAnnual = Math.round(annualKwh * weightedTariffPerKwh);
  const costPerKm =
    monthlyDistanceKm > 0 ? Math.round(totalCostMonthly / monthlyDistanceKm) : 0;

  return {
    ok: true,
    data: {
      dailyDistanceKm: Number(dailyDistanceKm.toFixed(1)),
      monthlyDistanceKm: Math.round(monthlyDistanceKm),
      annualDistanceKm: Math.round(annualDistanceKm),
      consumptionKwh100km: Number(consumptionKwh100km.toFixed(2)),
      dailyKwh: Number(dailyKwh.toFixed(2)),
      monthlyKwh: Number(monthlyKwh.toFixed(2)),
      annualKwh: Number(annualKwh.toFixed(1)),
      homeChargingPercentage: Math.round(homeChargingPercentage),
      spkluChargingPercentage: Math.round(spkluChargingPercentage),
      homeMonthlyKwh: Number(homeMonthlyKwh.toFixed(2)),
      spkluMonthlyKwh: Number(spkluMonthlyKwh.toFixed(2)),
      weightedTariffPerKwh: Math.round(weightedTariffPerKwh),
      homeCostMonthly,
      spkluCostMonthly,
      totalCostDaily,
      totalCostMonthly,
      totalCostAnnual,
      costPerKm,
    },
  };
}

// PBI 08: Kalkulator Biaya Operasional BBM vs Listrik
export function calculateComparison(input: Partial<ComparisonInput>): {
  ok: boolean;
  data?: ComparisonResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const dailyDistanceKm = Number(input.dailyDistanceKm);
  if (!Number.isFinite(dailyDistanceKm) || dailyDistanceKm <= 0 || dailyDistanceKm > 2000) {
    errors.dailyDistanceKm = "Jarak tempuh harian harus lebih besar dari 0 km.";
  }

  const iceKmPerLiter = Number(input.iceKmPerLiter);
  if (!Number.isFinite(iceKmPerLiter) || iceKmPerLiter <= 0 || iceKmPerLiter > 150) {
    errors.iceKmPerLiter = "Konsumsi BBM harus lebih besar dari 0 km/liter.";
  }

  const fuelPricePerLiter = Number(input.fuelPricePerLiter);
  if (!Number.isFinite(fuelPricePerLiter) || fuelPricePerLiter <= 0) {
    errors.fuelPricePerLiter = "Harga BBM harus lebih besar dari Rp 0/liter.";
  }

  const evConsumptionKwh100km = Number(input.evConsumptionKwh100km);
  if (
    !Number.isFinite(evConsumptionKwh100km) ||
    evConsumptionKwh100km <= 0 ||
    evConsumptionKwh100km > 100
  ) {
    errors.evConsumptionKwh100km = "Konsumsi energi EV harus lebih besar dari 0 kWh/100 km.";
  }

  const homeTariffPerKwh = Number(input.homeTariffPerKwh);
  if (!Number.isFinite(homeTariffPerKwh) || homeTariffPerKwh <= 0) {
    errors.homeTariffPerKwh = "Tarif listrik rumah harus lebih besar dari Rp 0/kWh.";
  }

  const spkluTariffPerKwh = Number(input.spkluTariffPerKwh);
  if (!Number.isFinite(spkluTariffPerKwh) || spkluTariffPerKwh <= 0) {
    errors.spkluTariffPerKwh = "Tarif SPKLU harus lebih besar dari Rp 0/kWh.";
  }

  const homeChargingPercentage =
    input.homeChargingPercentage !== undefined ? Number(input.homeChargingPercentage) : 85;
  if (
    !Number.isFinite(homeChargingPercentage) ||
    homeChargingPercentage < 0 ||
    homeChargingPercentage > 100
  ) {
    errors.homeChargingPercentage = "Porsi pengisian di rumah harus antara 0% s.d. 100%.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const monthlyDistanceKm = dailyDistanceKm * 30;
  const annualDistanceKm = dailyDistanceKm * 365;

  const bbmDailyLiters = dailyDistanceKm / iceKmPerLiter;
  const bbmMonthlyLiters = monthlyDistanceKm / iceKmPerLiter;
  const bbmAnnualLiters = annualDistanceKm / iceKmPerLiter;

  const bbmDailyCost = Math.round(bbmDailyLiters * fuelPricePerLiter);
  const bbmMonthlyCost = Math.round(bbmMonthlyLiters * fuelPricePerLiter);
  const bbmAnnualCost = Math.round(bbmAnnualLiters * fuelPricePerLiter);
  const bbmCostPerKm = Math.round(fuelPricePerLiter / iceKmPerLiter);

  const evRes = calculateEvEnergy({
    consumptionKwh100km: evConsumptionKwh100km,
    dailyDistanceKm,
    homeChargingPercentage,
    homeTariffPerKwh,
    spkluTariffPerKwh,
  });

  const evData = evRes.data!;
  const evDailyCost = evData.totalCostDaily;
  const evMonthlyCost = evData.totalCostMonthly;
  const evAnnualCost = evData.totalCostAnnual;

  const costDifferenceDaily = bbmDailyCost - evDailyCost;
  const costDifferenceMonthly = bbmMonthlyCost - evMonthlyCost;
  const costDifferenceAnnual = bbmAnnualCost - evAnnualCost;

  const percentageDifference =
    bbmMonthlyCost > 0
      ? Math.round((costDifferenceMonthly / bbmMonthlyCost) * 100)
      : 0;

  const status =
    costDifferenceMonthly > 0
      ? "SAVING"
      : costDifferenceMonthly < 0
      ? "MORE_EXPENSIVE"
      : "EQUAL";

  return {
    ok: true,
    data: {
      dailyDistanceKm: Number(dailyDistanceKm.toFixed(1)),
      monthlyDistanceKm: Math.round(monthlyDistanceKm),
      annualDistanceKm: Math.round(annualDistanceKm),
      bbmDailyLiters: Number(bbmDailyLiters.toFixed(2)),
      bbmMonthlyLiters: Number(bbmMonthlyLiters.toFixed(2)),
      bbmAnnualLiters: Number(bbmAnnualLiters.toFixed(1)),
      bbmDailyCost,
      bbmMonthlyCost,
      bbmAnnualCost,
      bbmCostPerKm,
      evDailyKwh: evData.dailyKwh,
      evMonthlyKwh: evData.monthlyKwh,
      evAnnualKwh: evData.annualKwh,
      evDailyCost,
      evMonthlyCost,
      evAnnualCost,
      evCostPerKm: evData.costPerKm,
      costDifferenceDaily,
      costDifferenceMonthly,
      costDifferenceAnnual,
      percentageDifference,
      status,
    },
  };
}

// PBI 12: Kalkulator Jarak dan Waktu ke Fasilitas EV
export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

export function formatDurationLabel(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} menit`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
}

export function computeFacilityRouteLocal(input: {
  originLat: number;
  originLon: number;
  destinationLat: number;
  destinationLon: number;
  destinationName: string;
  facilityId?: number;
  travelMode?: "Motor" | "Mobil";
}): {
  ok: boolean;
  data?: FacilityRouteResult;
  error?: string;
} {
  const {
    originLat,
    originLon,
    destinationLat,
    destinationLon,
    destinationName,
    facilityId,
    travelMode = "Mobil",
  } = input;

  if (
    !Number.isFinite(originLat) ||
    !Number.isFinite(originLon) ||
    originLat < -90 ||
    originLat > 90 ||
    originLon < -180 ||
    originLon > 180
  ) {
    return { ok: false, error: "Koordinat titik asal tidak valid." };
  }

  if (
    !Number.isFinite(destinationLat) ||
    !Number.isFinite(destinationLon) ||
    destinationLat < -90 ||
    destinationLat > 90 ||
    destinationLon < -180 ||
    destinationLon > 180
  ) {
    return { ok: false, error: "Koordinat fasilitas tujuan tidak valid." };
  }

  const straightMeters = calculateHaversineMeters(
    originLat,
    originLon,
    destinationLat,
    destinationLon
  );

  // Jika jarak lintas pulau ekstrem (> 1.500 km), tolak sebagai tidak dapat dijangkau rute darat langsung
  if (straightMeters > 1500000) {
    return {
      ok: false,
      error:
        "Lokasi tujuan berada di luar jangkauan rute darat langsung (> 1.500 km). Silakan pilih titik asal di kota yang sama atau pulau yang sama.",
    };
  }

  // Faktor kelokan jalan perkotaan (1.28x jarak garis lurus)
  const roadDistanceMeters = Math.max(50, Math.round(straightMeters * 1.28));
  const distanceKm = Number((roadDistanceMeters / 1000).toFixed(2));

  // Kecepatan rata-rata perkotaan: Motor 32 km/jam (8.89 m/s), Mobil 26 km/jam (7.22 m/s)
  const speedMeterPerSec = travelMode === "Motor" ? 8.89 : 7.22;
  const durationSeconds = Math.max(60, Math.round(roadDistanceMeters / speedMeterPerSec));
  const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));

  // Buat kurva titik rute jalan perkotaan yang realistis untuk dirender di Leaflet
  const midLat = (originLat + destinationLat) / 2 + (destinationLon - originLon) * 0.08;
  const midLon = (originLon + destinationLon) / 2 - (destinationLat - originLat) * 0.08;

  const coordinates: [number, number][] = [
    [originLat, originLon],
    [midLat, midLon],
    [destinationLat, destinationLon],
  ];

  return {
    ok: true,
    data: {
      originLat,
      originLon,
      destinationLat,
      destinationLon,
      destinationName,
      facilityId,
      distanceMeters: roadDistanceMeters,
      distanceKm,
      durationSeconds,
      durationMinutes,
      distanceFormatted: formatDistanceLabel(roadDistanceMeters),
      durationFormatted: formatDurationLabel(durationSeconds),
      coordinates,
      calculationMethod: "GEODESIC_URBAN_MODEL",
    },
  };
}

// PBI 19 (KEL2-169..173): Simulator Kelayakan & Estimasi Waktu Charging EV di Rumah
const POWER_FACTOR = 0.95;
const NEC_CONTINUOUS_LIMIT = 0.80;
const CHARGING_EFFICIENCY = 0.90;
const PLN_POWER_TIERS_VA = [
  900, 1300, 2200, 3500, 4400, 5500, 6600, 7700, 10600, 11000, 13200, 16500, 23000,
];

export function calculateHomeCharging(input: Partial<HomeChargingInput>): {
  ok: boolean;
  data?: HomeChargingResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const rawHomePower = Number(input.homePowerVa);
  if (!Number.isFinite(rawHomePower) || rawHomePower <= 0 || rawHomePower > 200000) {
    errors.homePowerVa = "Daya listrik rumah wajib diisi angka lebih besar dari 0 VA.";
  }

  const rawChargerPower = Number(input.chargerPowerKw);
  if (!Number.isFinite(rawChargerPower) || rawChargerPower <= 0 || rawChargerPower > 100000) {
    errors.chargerPowerKw = "Daya charger wajib diisi angka lebih besar dari 0 kW (atau Watt).";
  }

  const energyNeededKwh = Number(input.energyNeededKwh);
  if (!Number.isFinite(energyNeededKwh) || energyNeededKwh <= 0 || energyNeededKwh > 500) {
    errors.energyNeededKwh = "Kebutuhan energi wajib diisi angka lebih besar dari 0 kWh.";
  }

  const rawHouseholdLoad =
    input.householdLoadWatt !== undefined && String(input.householdLoadWatt).trim() !== ""
      ? Number(input.householdLoadWatt)
      : 0;
  if (!Number.isFinite(rawHouseholdLoad) || rawHouseholdLoad < 0 || rawHouseholdLoad > 100000) {
    errors.householdLoadWatt = "Beban peralatan rumah tangga tidak boleh bernilai negatif.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  // ponytail: dual-unit normalization so both VA/Watt (>=100) and kVA/kW (<100) work seamlessly
  const homePowerVa =
    rawHomePower < 100 ? Math.round(rawHomePower * 1000) : Math.round(rawHomePower);
  const homePowerKw = Number((homePowerVa / 1000).toFixed(2));

  const chargerPowerKw =
    rawChargerPower >= 100
      ? Number((rawChargerPower / 1000).toFixed(3))
      : Number(rawChargerPower.toFixed(3));
  const chargerPowerWatt = Math.round(chargerPowerKw * 1000);

  const householdLoadWatt = Math.round(rawHouseholdLoad);
  const totalLoadWatt = chargerPowerWatt + householdLoadWatt;

  // Standar PLN (PF 0.95) + Batas aman beban kontinu NEC 80%
  const maxCapacityWatt = Math.round(homePowerVa * POWER_FACTOR);
  const safeLimitWatt = Math.round(maxCapacityWatt * NEC_CONTINUOUS_LIMIT);
  const remainingPowerWatt = maxCapacityWatt - totalLoadWatt;
  const safeMarginWatt = safeLimitWatt - totalLoadWatt;
  const deficitWatt = Math.max(0, totalLoadWatt - maxCapacityWatt);
  const utilizationPercentage = Number(((totalLoadWatt / maxCapacityWatt) * 100).toFixed(1));

  // KEL2-170: Estimasi waktu charging realistis (memperhitungkan efisiensi konversi AC-DC 90%)
  const plnEnergyConsumedKwh = energyNeededKwh / CHARGING_EFFICIENCY;
  const rawHours = energyNeededKwh / (chargerPowerKw * CHARGING_EFFICIENCY);
  const estimatedHours = Number(rawHours.toFixed(2));
  const estimatedMinutesTotal = Math.max(1, Math.round(rawHours * 60));
  const hoursPart = Math.floor(estimatedMinutesTotal / 60);
  const minsPart = estimatedMinutesTotal % 60;
  const durationFormatted =
    hoursPart === 0
      ? `${minsPart} menit`
      : minsPart === 0
      ? `${hoursPart} jam`
      : `${hoursPart} jam ${minsPart} menit`;

  const requiredMinVa = Math.ceil(totalLoadWatt / (NEC_CONTINUOUS_LIMIT * POWER_FACTOR));
  const recommendedPlnVa =
    PLN_POWER_TIERS_VA.find((tier) => tier >= requiredMinVa) ||
    Math.ceil(requiredMinVa / 1000) * 1000;

  // KEL2-171, KEL2-172, KEL2-173: Evaluasi 3 tingkat status kelayakan daya (AMAN, WASPADA, OVERLOAD)
  let isSufficient = true;
  let hasOverloadRisk = false;
  let isOverloaded = false;
  let status: HomeChargingFeasibilityStatus = "CUKUP";
  let statusLabel = "AMAN — Layak untuk Charging di Rumah";
  let ruleExplanation =
    "Daya listrik rumah memadai dan berada di dalam batas aman beban kontinu 80% (NEC). Aman untuk pengisian daya berjam-jam.";
  let overloadWarning: string | null = null;

  if (totalLoadWatt > maxCapacityWatt) {
    isSufficient = false;
    hasOverloadRisk = true;
    isOverloaded = true;
    status = "TIDAK_CUKUP";
    statusLabel = "OVERLOAD / MCB TRIP — Daya Rumah Tidak Memadai";
    ruleExplanation =
      "Total beban melebihi kapasitas maksimal meteran PLN. MCB dipastikan akan langsung trip (jeglek) saat pengisian dimulai.";
    overloadWarning = `Peringatan Overload: Total beban (${totalLoadWatt.toLocaleString("id-ID")} W) melebihi kapasitas efektif meteran ${homePowerVa.toLocaleString("id-ID")} VA (${maxCapacityWatt.toLocaleString("id-ID")} W, kurang ${deficitWatt.toLocaleString("id-ID")} W). MCB akan langsung trip. Disarankan tambah daya PLN minimal ke ${recommendedPlnVa.toLocaleString("id-ID")} VA atau gunakan charger berdaya lebih rendah.`;
  } else if (totalLoadWatt > safeLimitWatt) {
    isSufficient = true;
    hasOverloadRisk = true;
    isOverloaded = false;
    status = "CUKUP_BERISIKO";
    statusLabel = "WASPADA — Melewati Batas Aman 80%";
    ruleExplanation =
      "MCB tidak langsung trip, tetapi beban melewati batas aman kontinu 80%. Berisiko membuat MCB panas/trip jika mengecas dalam waktu lama. Disarankan menurunkan ampere charger atau mengurangi beban rumah.";
    overloadWarning = `Peringatan Potensi Overload: Beban mencapai ${utilizationPercentage}% dari kapasitas efektif (${maxCapacityWatt.toLocaleString("id-ID")} W) dan melewati batas aman 80% (${safeLimitWatt.toLocaleString("id-ID")} W). Disarankan tambah daya PLN minimal ke ${recommendedPlnVa.toLocaleString("id-ID")} VA, turunkan ampere charger, atau matikan perangkat lain.`;
  }

  const charger7kwNote =
    chargerPowerWatt >= 6900 && chargerPowerWatt <= 7400
      ? "Alternatif cerdas untuk charger 7 kW: Anda dapat memilih daya 7.700 VA (1 Fasa) melalui tambah daya atau pasang meteran baru khusus EV (untuk diskon tarif Home Charging PLN), lalu atur arus charger ke 24A (~5,3–5,5 kW) agar tetap masuk batas aman 80% tanpa harus naik ke 10.600/11.000 VA."
      : null;

  const defaultTariff =
    homePowerVa <= 900 ? 1352 : homePowerVa <= 2200 ? 1444.7 : 1699.53;
  const tariffPerKwh =
    Number.isFinite(Number(input.homeTariffPerKwh)) && Number(input.homeTariffPerKwh) > 0
      ? Number(input.homeTariffPerKwh)
      : defaultTariff;
  const estimatedChargingCostIdr = Math.round(plnEnergyConsumedKwh * tariffPerKwh);

  return {
    ok: true,
    data: {
      homePowerVa,
      homePowerKw,
      maxCapacityWatt,
      powerFactor: POWER_FACTOR,
      chargingEfficiency: CHARGING_EFFICIENCY,
      safeLimitWatt,
      chargerPowerKw,
      chargerPowerWatt,
      householdLoadWatt,
      totalLoadWatt,
      remainingPowerWatt,
      safeMarginWatt,
      deficitWatt,
      utilizationPercentage,
      energyNeededKwh: Number(energyNeededKwh.toFixed(2)),
      plnEnergyConsumedKwh: Number(plnEnergyConsumedKwh.toFixed(2)),
      estimatedHours,
      estimatedMinutesTotal,
      durationFormatted,
      isSufficient,
      hasOverloadRisk,
      isOverloaded,
      status,
      statusLabel,
      ruleExplanation,
      overloadWarning,
      charger7kwNote,
      recommendedPlnVa,
      estimatedChargingCostIdr,
    },
  };
}

// PBI 20 (KEL2-174..178): Kalkulator Kecukupan Kapasitas Baterai & Estimasi Jarak Tempuh EV
export function calculateBatteryFeasibility(input: Partial<BatteryFeasibilityInput>): {
  ok: boolean;
  data?: BatteryFeasibilityResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const evModelId = String(input.evModelId ?? "").trim();
  if (!evModelId) {
    errors.evModelId = "Kendaraan EV aktif dari katalog wajib dipilih.";
  }

  const rawTrip = input.tripDistanceKm;
  const tripDistanceKm =
    rawTrip !== undefined && String(rawTrip).trim() !== "" ? Number(rawTrip) : NaN;
  if (!Number.isFinite(tripDistanceKm) || tripDistanceKm <= 0 || tripDistanceKm > 5000) {
    errors.tripDistanceKm = "Jarak perjalanan wajib diisi angka lebih besar dari 0 km (maks. 5.000 km).";
  }

  const batteryKwh = Number(input.batteryKwh);
  if (!Number.isFinite(batteryKwh) || batteryKwh <= 0) {
    errors.batteryKwh = "Data kapasitas baterai kendaraan tidak tersedia atau tidak valid di katalog.";
  }

  const consumptionKwh100km = Number(input.consumptionKwh100km);
  if (!Number.isFinite(consumptionKwh100km) || consumptionKwh100km <= 0) {
    errors.consumptionKwh100km =
      "Data konsumsi energi kendaraan tidak tersedia atau tidak valid di katalog.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const EPSILON = 1e-9;
  const rawEnergyNeededKwh = (tripDistanceKm * consumptionKwh100km) / 100;
  const rawEstimatedMaxRangeKm = (batteryKwh / consumptionKwh100km) * 100;
  // ponytail: EPSILON guards IEEE-754 rounding so exact boundary (energy == battery) stays "Cukup"
  const isSufficient = rawEnergyNeededKwh <= batteryKwh + EPSILON;

  const rawRemainingBatteryKwh = isSufficient ? Math.max(0, batteryKwh - rawEnergyNeededKwh) : 0;
  const rawRemainingRangeKm = isSufficient
    ? Math.max(0, rawEstimatedMaxRangeKm - tripDistanceKm)
    : 0;
  const rawEnergyDeficitKwh = isSufficient ? 0 : Math.max(0, rawEnergyNeededKwh - batteryKwh);
  const rawDistanceDeficitKm = isSufficient
    ? 0
    : Math.max(0, tripDistanceKm - rawEstimatedMaxRangeKm);

  const batteryUsedPercentage = Number(((rawEnergyNeededKwh / batteryKwh) * 100).toFixed(1));
  const estimatedRemainingPercentage = isSufficient
    ? Number(((rawRemainingBatteryKwh / batteryKwh) * 100).toFixed(1))
    : 0;

  const energyNeededKwh = Number(rawEnergyNeededKwh.toFixed(3));
  const estimatedMaxRangeKm = Number(rawEstimatedMaxRangeKm.toFixed(1));
  const estimatedRemainingBatteryKwh = Number(rawRemainingBatteryKwh.toFixed(3));
  const estimatedRemainingRangeKm = Number(rawRemainingRangeKm.toFixed(1));
  const energyDeficitKwh = Number(rawEnergyDeficitKwh.toFixed(3));
  const distanceDeficitKm = Number(rawDistanceDeficitKm.toFixed(1));

  const status = isSufficient ? "CUKUP" : "TIDAK_CUKUP";
  const statusLabel = isSufficient ? "Cukup" : "Tidak cukup";
  const evModelName = input.evModelName || evModelId;

  const explanation = isSufficient
    ? `Dengan asumsi baterai penuh (100% / ${batteryKwh} kWh), kebutuhan energi sebesar ${energyNeededKwh} kWh untuk jarak ${tripDistanceKm} km masih dapat dipenuhi dengan estimasi sisa kapasitas ${estimatedRemainingBatteryKwh} kWh (${estimatedRemainingPercentage}%) dan estimasi sisa jarak tempuh ${estimatedRemainingRangeKm} km.`
    : `Dengan asumsi baterai penuh (100% / ${batteryKwh} kWh), kebutuhan energi sebesar ${energyNeededKwh} kWh untuk jarak ${tripDistanceKm} km melampaui kapasitas baterai sebesar ${energyDeficitKwh} kWh (kurang estimasi jarak ${distanceDeficitKm} km). Perlu pengisian ulang di tengah perjalanan.`;

  return {
    ok: true,
    data: {
      evModelId,
      evModelName,
      evCategory: input.evCategory,
      tripDistanceKm: Number(tripDistanceKm.toFixed(2)),
      batteryKwh: Number(batteryKwh.toFixed(2)),
      consumptionKwh100km: Number(consumptionKwh100km.toFixed(2)),
      assumptionLabel: "Asumsi awal: kapasitas baterai penuh (100%). Nilai jarak tempuh dan sisa kapasitas bersifat estimasi.",
      energyNeededKwh,
      batteryUsedPercentage,
      estimatedMaxRangeKm,
      estimatedRemainingBatteryKwh,
      estimatedRemainingPercentage,
      estimatedRemainingRangeKm,
      energyDeficitKwh,
      distanceDeficitKm,
      isSufficient,
      status,
      statusLabel,
      explanation,
    },
  };
}

// PBI 17 (KEL2-81): Estimasi Penurunan Kapasitas Baterai EV
export const BATTERY_ESTIMATION_DISCLAIMER =
  "Hasil perhitungan ini merupakan estimasi (perkiraan) berdasarkan model parameter degradasi rata-rata. Penurunan kapasitas baterai aktual dapat berbeda tergantung suhu lingkungan, frekuensi DC Fast Charging, kebiasaan kedalaman pengosongan (Depth of Discharge), serta sistem manajemen baterai (BMS) kendaraan.";

export function calculateBatteryDegradation(
  input: Partial<BatteryDegradationInput> & { evModelName?: string }
): {
  ok: boolean;
  data?: BatteryDegradationResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const rawCapacity = input.initialCapacityKwh;
  const initialCapacityKwh = Number(rawCapacity);
  if (
    rawCapacity === undefined ||
    rawCapacity === null ||
    String(rawCapacity).trim() === "" ||
    !Number.isFinite(initialCapacityKwh) ||
    initialCapacityKwh < 1 ||
    initialCapacityKwh > 500
  ) {
    errors.initialCapacityKwh =
      "Kapasitas awal baterai wajib diisi dengan angka positif antara 1 s.d. 500 kWh.";
  }

  const rawYears = input.projectionYears;
  const projectionYears = Number(rawYears);
  if (
    rawYears === undefined ||
    rawYears === null ||
    String(rawYears).trim() === "" ||
    !Number.isFinite(projectionYears) ||
    !Number.isInteger(projectionYears) ||
    projectionYears < 1 ||
    projectionYears > 20
  ) {
    errors.projectionYears =
      "Periode proyeksi wajib dipilih berupa angka bulat antara 1 s.d. 20 tahun.";
  }

  const modelId = String(input.degradationModelId || "lfp_standard").trim();
  const selectedModel = BATTERY_DEGRADATION_MODELS.find((m) => m.id === modelId);
  if (!selectedModel) {
    errors.degradationModelId =
      "Model degradasi baterai tidak ditemukan. Pilih salah satu model yang tersedia.";
  }

  let initialRangeKm: number | undefined;
  if (
    input.initialRangeKm !== undefined &&
    input.initialRangeKm !== null &&
    String(input.initialRangeKm).trim() !== ""
  ) {
    const parsedRange = Number(input.initialRangeKm);
    if (!Number.isFinite(parsedRange) || parsedRange <= 0 || parsedRange > 2000) {
      errors.initialRangeKm =
        "Jarak tempuh awal opsional harus berupa angka positif (1 s.d. 2.000 km).";
    } else {
      initialRangeKm = Number(parsedRange.toFixed(1));
    }
  }

  if (Object.keys(errors).length > 0 || !selectedModel) {
    return { ok: false, errors };
  }

  const cleanInitialCap = Number(initialCapacityKwh.toFixed(2));
  const cleanYears = Math.round(projectionYears);
  const annualRate = selectedModel.annualDegradationRatePct;

  const yearlyProjections: BatteryYearlyProjectionPoint[] = [];

  for (let yr = 0; yr <= cleanYears; yr++) {
    const cumDegPct = Number(Math.min(80, yr * annualRate).toFixed(2));
    const sohPct = Number(Math.max(20, 100 - cumDegPct).toFixed(2));
    const projCap = Number(((cleanInitialCap * sohPct) / 100).toFixed(2));
    const lossCap = Number(Math.max(0, cleanInitialCap - projCap).toFixed(2));

    const point: BatteryYearlyProjectionPoint = {
      year: yr,
      projectedCapacityKwh: projCap,
      capacityLossKwh: lossCap,
      sohPercentage: sohPct,
      cumulativeDegradationPercentage: cumDegPct,
    };

    if (initialRangeKm !== undefined) {
      point.projectedRangeKm = Math.round((initialRangeKm * sohPct) / 100);
    }

    yearlyProjections.push(point);
  }

  const finalPoint = yearlyProjections[yearlyProjections.length - 1];
  const projectedSohPercentage = finalPoint.sohPercentage;
  const projectedCapacityKwh = finalPoint.projectedCapacityKwh;
  const capacityLossKwh = finalPoint.capacityLossKwh;
  const totalDegradationPercentage = finalPoint.cumulativeDegradationPercentage;

  const healthStatus: BatteryDegradationResult["healthStatus"] =
    projectedSohPercentage >= 85
      ? "OPTIMAL"
      : projectedSohPercentage >= selectedModel.warrantyThresholdSohPct
      ? "MODERATE"
      : "BELOW_WARRANTY";

  const healthStatusLabel =
    healthStatus === "OPTIMAL"
      ? "Kondisi Optimal (SoH ≥ 85%)"
      : healthStatus === "MODERATE"
      ? `Penurunan Wajar (Masih di Atas Ambang Garansi ${selectedModel.warrantyThresholdSohPct}%)`
      : `Di Bawah Ambang Garansi (< ${selectedModel.warrantyThresholdSohPct}% SoH)`;

  const projectedRangeKm =
    initialRangeKm !== undefined ? finalPoint.projectedRangeKm : undefined;
  const rangeLossKm =
    initialRangeKm !== undefined && projectedRangeKm !== undefined
      ? Math.max(0, Math.round(initialRangeKm - projectedRangeKm))
      : undefined;

  return {
    ok: true,
    data: {
      evModelId: input.evModelId,
      evModelName: input.evModelName,
      initialCapacityKwh: cleanInitialCap,
      projectedCapacityKwh,
      capacityLossKwh,
      initialSohPercentage: 100,
      projectedSohPercentage,
      totalDegradationPercentage,
      annualDegradationRatePct: annualRate,
      projectionYears: cleanYears,
      degradationModelId: selectedModel.id,
      degradationModelName: selectedModel.name,
      chemistry: selectedModel.chemistry,
      warrantyThresholdSohPct: selectedModel.warrantyThresholdSohPct,
      healthStatus,
      healthStatusLabel,
      initialRangeKm,
      projectedRangeKm,
      rangeLossKm,
      yearlyProjections,
      isEstimate: true,
      estimationDisclaimer: BATTERY_ESTIMATION_DISCLAIMER,
    },
  };
}

// PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV
export const BATTERY_REPLACEMENT_ESTIMATION_DISCLAIMER =
  "Hasil perhitungan ini merupakan estimasi (perkiraan) biaya penggantian baterai EV berdasarkan parameter harga pasar rata-rata per kWh. Biaya penggantian aktual di bengkel resmi dapat bervariasi tergantung kebijakan garansi pabrikan, ketersediaan suku cadang, fluktuasi nilai tukar komponen sel baterai, serta kompleksitas sistem pendingin baterai kendaraan.";

export function calculateBatteryReplacementCost(
  input: Partial<BatteryReplacementCostInput> & { evModelName?: string }
): {
  ok: boolean;
  data?: BatteryReplacementCostResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  // KEL2-164 & KEL2-168: Validasi kapasitas baterai (1 s.d. 500 kWh)
  const rawCapacity = input.batteryCapacityKwh;
  const normalizedCapStr =
    rawCapacity !== undefined && rawCapacity !== null
      ? String(rawCapacity).trim().replace(",", ".")
      : "";
  const batteryCapacityKwh = Number(normalizedCapStr);
  if (
    rawCapacity === undefined ||
    rawCapacity === null ||
    normalizedCapStr === "" ||
    !/^\d+(\.\d+)?$/.test(normalizedCapStr) ||
    !Number.isFinite(batteryCapacityKwh) ||
    batteryCapacityKwh < 1 ||
    batteryCapacityKwh > 500
  ) {
    errors.batteryCapacityKwh =
      "Kapasitas baterai wajib diisi dengan angka positif antara 1 s.d. 500 kWh.";
  }

  // KEL2-165: Parameter harga penggantian baterai
  const presetId = String(input.pricePresetId || "lfp_car_standard").trim();
  const selectedPreset = BATTERY_REPLACEMENT_PRICE_PRESETS.find(
    (p) => p.id === presetId
  );
  if (!selectedPreset) {
    errors.pricePresetId =
      "Parameter harga penggantian baterai tidak ditemukan. Pilih salah satu kategori harga yang tersedia.";
  }

  // Harga per kWh dapat menggunakan preset atau customPricePerKwhIdr jika diisi
  let pricePerKwhIdr = selectedPreset ? selectedPreset.pricePerKwhIdr : 2200000;
  if (
    input.customPricePerKwhIdr !== undefined &&
    input.customPricePerKwhIdr !== null
  ) {
    const rawPriceStr = String(input.customPricePerKwhIdr).trim();
    if (rawPriceStr === "") {
      errors.customPricePerKwhIdr =
        "Parameter harga penggantian baterai per kWh wajib diisi.";
    } else {
      const customPrice = Number(rawPriceStr);
      if (
        !/^\d+$/.test(rawPriceStr) ||
        !Number.isFinite(customPrice) ||
        customPrice < 100000 ||
        customPrice > 20000000
      ) {
        errors.customPricePerKwhIdr =
          "Harga penggantian baterai per kWh wajib berupa angka antara Rp 100.000 s.d. Rp 20.000.000/kWh.";
      } else {
        pricePerKwhIdr = Math.round(customPrice);
      }
    }
  }

  // Biaya instalasi / jasa pasang BMS
  let installationFeeIdr = selectedPreset
    ? selectedPreset.installationFeeIdr
    : 3500000;
  if (
    input.customInstallationFeeIdr !== undefined &&
    input.customInstallationFeeIdr !== null
  ) {
    const rawFeeStr = String(input.customInstallationFeeIdr).trim();
    if (rawFeeStr === "") {
      errors.customInstallationFeeIdr =
        "Biaya jasa instalasi & kalibrasi BMS wajib diisi (minimal Rp 0).";
    } else {
      const customFee = Number(rawFeeStr);
      if (
        !/^\d+$/.test(rawFeeStr) ||
        !Number.isFinite(customFee) ||
        customFee < 0 ||
        customFee > 50000000
      ) {
        errors.customInstallationFeeIdr =
          "Biaya jasa instalasi & kalibrasi BMS harus berupa angka antara Rp 0 s.d. Rp 50.000.000.";
      } else {
        installationFeeIdr = Math.round(customFee);
      }
    }
  }

  // Horizon periode perencanaan biaya jangka panjang (tahun)
  let horizonYears = selectedPreset ? selectedPreset.warrantyYears : 8;
  if (input.horizonYears !== undefined && input.horizonYears !== null) {
    const rawHorizonStr = String(input.horizonYears).trim();
    if (rawHorizonStr === "") {
      errors.horizonYears =
        "Periode perencanaan (horizon waktu) wajib diisi berupa angka bulat 1 s.d. 20 tahun.";
    } else {
      const parsedHorizon = Number(rawHorizonStr);
      if (
        !/^\d+$/.test(rawHorizonStr) ||
        !Number.isFinite(parsedHorizon) ||
        !Number.isInteger(parsedHorizon) ||
        parsedHorizon < 1 ||
        parsedHorizon > 20
      ) {
        errors.horizonYears =
          "Periode perencanaan (horizon waktu) wajib berupa angka bulat antara 1 s.d. 20 tahun.";
      } else {
        horizonYears = Math.round(parsedHorizon);
      }
    }
  }

  if (Object.keys(errors).length > 0 || !selectedPreset) {
    return { ok: false, errors };
  }

  // KEL2-166: Perhitungan Estimasi Biaya Penggantian Baterai
  const cleanCapacityKwh = Number(batteryCapacityKwh.toFixed(2));
  const packCostIdr = Math.round(cleanCapacityKwh * pricePerKwhIdr);
  const totalEstimatedCostIdr = packCostIdr + installationFeeIdr;
  const annualReserveCostIdr = Math.round(totalEstimatedCostIdr / horizonYears);
  const monthlyReserveCostIdr = Math.round(
    totalEstimatedCostIdr / (horizonYears * 12)
  );

  return {
    ok: true,
    data: {
      evModelId: input.evModelId,
      evModelName: input.evModelName,
      batteryCapacityKwh: cleanCapacityKwh,
      pricePresetId: selectedPreset.id,
      pricePresetName: selectedPreset.name,
      chemistry: selectedPreset.chemistry,
      pricePerKwhIdr,
      packCostIdr,
      installationFeeIdr,
      totalEstimatedCostIdr,
      horizonYears,
      annualReserveCostIdr,
      monthlyReserveCostIdr,
      // KEL2-167: Satuan dan Periode Harga Jelas
      currencyUnit: "IDR (Rupiah)",
      priceUnitLabel: selectedPreset.unitLabel,
      referencePeriod: selectedPreset.referencePeriod,
      horizonPeriodLabel: `Horizon Perencanaan ${horizonYears} Tahun (${horizonYears * 12} Bulan)`,
      warrantyYears: selectedPreset.warrantyYears,
      estimatedLifespanYears: selectedPreset.estimatedLifespanYears,
      // KEL2-168: Hasil Ditandai Sebagai Estimasi
      isEstimate: true,
      estimationBadgeLabel: "Estimasi Biaya Jangka Panjang",
      estimationDisclaimer: BATTERY_REPLACEMENT_ESTIMATION_DISCLAIMER,
    },
  };
}

// PBI 16: Estimasi Kebutuhan Dana Awal & Cicilan Pembelian EV

/**
 * Parser angka ketat untuk input uang/persen. Mendukung "250000000", "250.000.000",
 * "Rp 250.000.000" dan desimal koma ("7,5"). Menolak huruf, notasi ilmiah ("1e2") dan string kosong.
 */
function parseStrictNumber(raw: unknown): number {
  if (raw === undefined || raw === null) return NaN;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  let text = String(raw).trim().replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  if (text === "") return NaN;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+(,\d+)?$/.test(text)) {
    text = text.replace(",", ".");
  } else if (!/^\d+(\.\d+)?$/.test(text)) {
    return NaN;
  }
  return Number(text);
}

export function calculateVehicleFinancing(input: Partial<VehicleFinancingInput>): {
  ok: boolean;
  data?: VehicleFinancingResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const formatIdr = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

  // Subtask 3: validasi harga kendaraan
  const price = parseStrictNumber(input.vehiclePriceIdr);
  if (input.vehiclePriceIdr === undefined || String(input.vehiclePriceIdr).trim() === "") {
    errors.vehiclePriceIdr = "Harga kendaraan wajib diisi.";
  } else if (!Number.isFinite(price)) {
    errors.vehiclePriceIdr = "Harga kendaraan harus berupa angka (contoh: 250000000).";
  } else if (price < FINANCING_MIN_VEHICLE_PRICE_IDR) {
    errors.vehiclePriceIdr = `Harga kendaraan minimal ${formatIdr(FINANCING_MIN_VEHICLE_PRICE_IDR)}.`;
  } else if (price > FINANCING_MAX_VEHICLE_PRICE_IDR) {
    errors.vehiclePriceIdr = `Harga kendaraan maksimal ${formatIdr(FINANCING_MAX_VEHICLE_PRICE_IDR)}.`;
  }

  // Validasi uang muka (boleh 0, wajib lebih kecil dari harga kendaraan)
  const downPayment = parseStrictNumber(input.downPaymentIdr);
  if (input.downPaymentIdr === undefined || String(input.downPaymentIdr).trim() === "") {
    errors.downPaymentIdr = "Uang muka wajib diisi (isi 0 jika tanpa uang muka).";
  } else if (!Number.isFinite(downPayment)) {
    errors.downPaymentIdr = "Uang muka harus berupa angka (contoh: 50000000).";
  } else if (downPayment < 0) {
    errors.downPaymentIdr = "Uang muka tidak boleh negatif.";
  } else if (!errors.vehiclePriceIdr && downPayment >= price) {
    errors.downPaymentIdr = "Uang muka harus lebih kecil dari harga kendaraan.";
  }

  // Validasi tenor (hanya pilihan yang tersedia)
  const tenorRaw = parseStrictNumber(input.tenorMonths);
  const tenorOptions = FINANCING_TENOR_OPTIONS_MONTHS as readonly number[];
  if (input.tenorMonths === undefined || String(input.tenorMonths).trim() === "") {
    errors.tenorMonths = "Tenor pembayaran wajib dipilih.";
  } else if (!Number.isFinite(tenorRaw) || !tenorOptions.includes(tenorRaw)) {
    errors.tenorMonths = `Tenor harus salah satu dari: ${tenorOptions.join(", ")} bulan.`;
  }

  // Validasi bunga (opsional)
  let ratePct = FINANCING_DEFAULT_INTEREST_RATE_PCT;
  const rateProvided =
    input.annualInterestRatePct !== undefined && String(input.annualInterestRatePct).trim() !== "";
  if (rateProvided) {
    ratePct = parseStrictNumber(input.annualInterestRatePct);
    if (!Number.isFinite(ratePct) || ratePct < 0 || ratePct > FINANCING_MAX_INTEREST_RATE_PCT) {
      errors.annualInterestRatePct = `Bunga per tahun harus berupa angka 0 sampai ${FINANCING_MAX_INTEREST_RATE_PCT}%.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  // Subtask 4: perhitungan estimasi cicilan (bunga flat)
  const tenorMonths = tenorRaw;
  const tenorYears = tenorMonths / 12;
  const principal = Math.round(price) - Math.round(downPayment);
  const interestTotalRaw = principal * (ratePct / 100) * tenorYears;
  const monthlyInstallmentIdr = Math.ceil((principal + interestTotalRaw) / tenorMonths);
  const totalLoanPaymentIdr = monthlyInstallmentIdr * tenorMonths;
  const totalInterestIdr = totalLoanPaymentIdr - principal;
  const downPaymentIdr = Math.round(downPayment);
  const vehiclePriceIdr = Math.round(price);
  const totalPaidIdr = downPaymentIdr + totalLoanPaymentIdr;
  const downPaymentPercentage = Number(((downPaymentIdr / vehiclePriceIdr) * 100).toFixed(1));
  const evModelName = input.evModelName?.trim() || undefined;

  return {
    ok: true,
    data: {
      evModelId: input.evModelId ? String(input.evModelId) : undefined,
      evModelName,
      vehiclePriceIdr,
      downPaymentIdr,
      downPaymentPercentage,
      loanPrincipalIdr: principal,
      tenorMonths,
      tenorYears: Number(tenorYears.toFixed(2)),
      annualInterestRatePct: Number(ratePct.toFixed(2)),
      interestMethodLabel: "Bunga flat per tahun",
      totalInterestIdr,
      totalLoanPaymentIdr,
      monthlyInstallmentIdr,
      initialFundsIdr: downPaymentIdr,
      totalPaidIdr,
      assumptionLabel:
        "Estimasi menggunakan bunga flat dan belum termasuk biaya administrasi, asuransi, pajak, atau biaya lain dari lembaga pembiayaan.",
      explanation: `Dana awal yang perlu disiapkan ${formatIdr(downPaymentIdr)} (${downPaymentPercentage}% dari harga). Sisa pembiayaan ${formatIdr(principal)} dicicil ${tenorMonths} bulan dengan bunga flat ${Number(ratePct.toFixed(2))}% per tahun, sehingga estimasi cicilan ${formatIdr(monthlyInstallmentIdr)} per bulan.`,
    },
  };
}
