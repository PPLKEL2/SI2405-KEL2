import crypto from "node:crypto";
import type {
  BatteryDegradationResult,
  BatteryFeasibilityResult,
  BatteryReplacementCostResult,
  ComparisonResult,
  CompiledPdfReport,
  EvEnergyResult,
  EvModel,
  FuelCostResult,
  HomeChargingResult,
  IceMaintenanceResult,
  ReportCompileInput,
  ReportSectionEmisi,
  ReportSectionFasilitas,
  ReportSectionKey,
  ReportSectionKonsumsiEnergi,
  ReportSectionPenghematan,
  ReportSectionPerbandingan,
  ReportSectionRekomendasi,
  ReportSectionRingkasan,
  ReportSectionTco,
  ReportSourceInfo,
  SimulationModuleType,
  StoredSimulationRecord,
  VehicleCategory,
} from "../types/domain.js";
import {
  calculateBatteryDegradation,
  calculateBatteryFeasibility,
  calculateBatteryReplacementCost,
  calculateComparison,
  calculateEvEnergy,
  calculateFuelCost,
  calculateHomeCharging,
  calculateIceMaintenance,
} from "./sprint1-calculators.js";
import { ICE_VEHICLE_PRESETS } from "../data/reference-presets.js";
import { energyTariffRepository } from "../storage/energy-tariff-repository.js";
import { evIncentiveRepository } from "../storage/ev-incentive-repository.js";
import { evModelRepository } from "../storage/ev-model-repository.js";
import { facilityRepository } from "../storage/facility-repository.js";
import { simulationRepository } from "../storage/simulation-repository.js";

export const ALL_REPORT_SECTIONS: ReportSectionKey[] = [
  "ringkasan",
  "penghematan_biaya",
  "perbandingan_biaya",
  "konsumsi_energi",
  "tco",
  "rekomendasi",
  "estimasi_emisi",
  "fasilitas_ev",
];

const VALID_SECTION_SET = new Set<ReportSectionKey>(ALL_REPORT_SECTIONS);

const MODULE_LABELS: Record<SimulationModuleType, string> = {
  comparison: "Komparasi Biaya BBM vs Listrik",
  fuel_cost: "Kalkulator Biaya BBM",
  ice_maintenance: "Kalkulator Biaya Perawatan",
  ev_energy: "Simulator Konsumsi Energi EV",
  home_charging: "Kelayakan Charging Rumah",
  battery_feasibility: "Jarak Tempuh & Kecukupan Baterai",
  battery_degradation: "Proyeksi Degradasi Baterai",
  battery_replacement: "Estimasi Penggantian Baterai",
  consultation: "Konsultasi & Rekomendasi EV",
  facility_route: "Peta & Rute Fasilitas EV",
};

const ICE_EMISSION_KG_PER_LITER = 2.31;
const EV_GRID_EMISSION_KG_PER_KWH = 0.78;
const CO2_PER_TREE_PER_YEAR_KG = 21;

function formatWibDateTime(date: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
    return `${formatted.replace(".", ":")} WIB`;
  } catch {
    return `${date.toISOString().replace("T", " ").slice(0, 16)} WIB`;
  }
}

function generateCode(prefix: "RPT" | "SIM", now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatRupiahSimple(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

function pickLatestByModule(
  records: StoredSimulationRecord[],
  module: SimulationModuleType
): StoredSimulationRecord | undefined {
  const matches = records.filter((r) => r.module === module);
  if (matches.length === 0) return undefined;
  return matches.sort(
    (a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || "")
  )[0];
}

function estimateIncentiveDiscount(
  ev: EvModel,
  policies: ReturnType<typeof evIncentiveRepository.getActivePolicies>
): {
  totalDiscountIdr: number;
  appliedIncentives: Array<{
    name: string;
    calculationBasis: string;
    estimatedBenefitIdr: number;
  }>;
} {
  const appliedIncentives: Array<{
    name: string;
    calculationBasis: string;
    estimatedBenefitIdr: number;
  }> = [];
  let totalDiscountIdr = 0;

  for (const policy of policies) {
    if (!policy.isActive) continue;
    if (policy.vehicleType !== "Semua" && policy.vehicleType !== ev.category) {
      continue;
    }

    let benefit = 0;
    if (policy.valueType === "FIXED_AMOUNT") {
      benefit = Math.max(0, Math.round(policy.value));
    } else if (policy.valueType === "PERCENTAGE" && policy.value > 0) {
      benefit = Math.round((ev.otrPriceIdr * policy.value) / 100);
    }

    appliedIncentives.push({
      name: policy.name,
      calculationBasis: policy.calculationBasis,
      estimatedBenefitIdr: benefit,
    });
    totalDiscountIdr += benefit;
  }

  // Cap discount to prevent negative price
  totalDiscountIdr = Math.min(totalDiscountIdr, Math.round(ev.otrPriceIdr * 0.5));
  return { totalDiscountIdr, appliedIncentives };
}

export function compileSimulationReport(input: ReportCompileInput): {
  ok: boolean;
  data?: CompiledPdfReport;
  error?: string;
} {
  const rawSections = Array.isArray(input.selectedSections)
    ? input.selectedSections
    : [];
  const selectedSections = Array.from(
    new Set(rawSections.filter((s): s is ReportSectionKey => VALID_SECTION_SET.has(s)))
  );

  if (selectedSections.length === 0) {
    return {
      ok: false,
      error: "Pilih minimal satu bagian laporan untuk disusun menjadi Laporan PDF.",
    };
  }

  const now = new Date();
  const generatedAt = now.toISOString();
  const generatedAtFormatted = formatWibDateTime(now);
  const reportId = generateCode("RPT", now);

  // Merge real simulation records from request + persisted repository
  const mergedMap = new Map<string, StoredSimulationRecord>();
  if (Array.isArray(input.simulationIds)) {
    for (const id of input.simulationIds) {
      const found = simulationRepository.getById(id);
      if (found) mergedMap.set(found.id, found);
    }
  }
  if (Array.isArray(input.simulationRecords)) {
    for (const rec of input.simulationRecords) {
      if (rec && rec.id && rec.module && rec.result) {
        mergedMap.set(rec.id, rec);
      }
    }
  }

  const userRecords = Array.from(mergedMap.values());

  // Extract latest user-run simulation per module (if any)
  const comparisonRec = pickLatestByModule(userRecords, "comparison");
  const fuelRec = pickLatestByModule(userRecords, "fuel_cost");
  const maintRec = pickLatestByModule(userRecords, "ice_maintenance");
  const evEnergyRec = pickLatestByModule(userRecords, "ev_energy");
  const homeChargingRec = pickLatestByModule(userRecords, "home_charging");
  const batteryFeasRec = pickLatestByModule(userRecords, "battery_feasibility");
  const batteryDegRec = pickLatestByModule(userRecords, "battery_degradation");
  const batteryRepRec = pickLatestByModule(userRecords, "battery_replacement");
  const consultationRec = pickLatestByModule(userRecords, "consultation");
  const facilityRouteRec = pickLatestByModule(userRecords, "facility_route");

  // Load real active reference data from repositories
  const activeEvModels = evModelRepository.list({ activeOnly: true });
  const activeTariffs = energyTariffRepository.getActiveTariffs();
  const activeIncentives = evIncentiveRepository.getActivePolicies();
  const activeFacilities = facilityRepository.listFacilities({ activeOnly: true });

  const bbmTariffs = activeTariffs.filter((t) => t.category === "BBM");
  const defaultBbmTariff =
    bbmTariffs.find((t) => t.code === input.scenarioParams?.fuelTypeCode) ||
    bbmTariffs.find((t) => t.code === "BBM_PERTALITE_RON90") ||
    bbmTariffs[0];
  const plnHomeTariff =
    activeTariffs.find((t) => t.code === "PLN_R1_1300_2200VA") ||
    activeTariffs.find((t) => t.category === "PLN_HOME");
  const spkluTariff = activeTariffs.find((t) => t.category === "SPKLU");

  const defaultPlnPrice = plnHomeTariff?.pricePerUnit ?? 1444.7;
  const defaultSpkluPrice = spkluTariff?.pricePerUnit ?? 2466;
  const defaultFuelPrice = defaultBbmTariff?.pricePerUnit ?? 10000;
  const defaultFuelLabel = defaultBbmTariff?.name ?? "Pertalite (RON 90)";

  // Resolve primary EV model & ICE comparator from user history or explicit scenarioParams
  const consultationResult = consultationRec?.result as Record<string, any> | undefined;
  const consultationEvId = consultationResult?.recommendedEv?.id as string | undefined;

  const preferredEvId =
    input.scenarioParams?.evModelId ||
    (evEnergyRec?.inputs?.evModelId as string | undefined) ||
    (batteryFeasRec?.inputs?.evModelId as string | undefined) ||
    (batteryDegRec?.inputs?.evModelId as string | undefined) ||
    (batteryRepRec?.inputs?.evModelId as string | undefined) ||
    consultationEvId;

  const selectedEv: EvModel =
    activeEvModels.find((m) => m.id === preferredEvId) ||
    activeEvModels.find((m) => m.id === "ev-polytron-fox-r") ||
    activeEvModels[0];

  const resolvedCategory: VehicleCategory =
    (fuelRec?.result as unknown as FuelCostResult | undefined)?.vehicleCategory ||
    (maintRec?.result as unknown as IceMaintenanceResult | undefined)?.vehicleCategory ||
    (consultationResult?.category as VehicleCategory | undefined) ||
    selectedEv.category;

  const preferredIceId =
    input.scenarioParams?.icePresetId ||
    (maintRec?.inputs?.vehiclePresetId as string | undefined);

  const selectedIcePreset =
    ICE_VEHICLE_PRESETS.find((p) => p.id === preferredIceId) ||
    ICE_VEHICLE_PRESETS.find(
      (p) =>
        selectedEv.comparableIceName &&
        p.name.toLowerCase().includes(selectedEv.comparableIceName.toLowerCase())
    ) ||
    ICE_VEHICLE_PRESETS.find((p) => p.category === resolvedCategory) ||
    ICE_VEHICLE_PRESETS[0];

  const iceVehicleName =
    (fuelRec?.result as unknown as FuelCostResult | undefined)?.vehiclePresetName ||
    (consultationResult?.comparableIceLabel as string | undefined) ||
    selectedIcePreset.name;

  const evVehicleName =
    (batteryFeasRec?.result as unknown as BatteryFeasibilityResult | undefined)?.evModelName ||
    (evEnergyRec?.vehicleSummary?.evName) ||
    (consultationResult?.recommendedEv
      ? `${consultationResult.recommendedEv.brand} ${consultationResult.recommendedEv.modelName}`
      : `${selectedEv.brand} ${selectedEv.modelName}`);

  // Resolve real operational parameters (prefer user's actual simulation inputs!)
  const comparisonData = comparisonRec?.result as unknown as ComparisonResult | undefined;
  const fuelData = fuelRec?.result as unknown as FuelCostResult | undefined;
  const maintData = maintRec?.result as unknown as IceMaintenanceResult | undefined;
  const evEnergyData = evEnergyRec?.result as unknown as EvEnergyResult | undefined;
  const homeChargingData = homeChargingRec?.result as unknown as HomeChargingResult | undefined;
  const batteryFeasData = batteryFeasRec?.result as unknown as BatteryFeasibilityResult | undefined;
  const batteryDegData = batteryDegRec?.result as unknown as BatteryDegradationResult | undefined;
  const batteryRepData = batteryRepRec?.result as unknown as BatteryReplacementCostResult | undefined;

  const dailyDistanceKm = Math.max(
    1,
    num(
      input.scenarioParams?.dailyDistanceKm ??
        comparisonData?.dailyDistanceKm ??
        evEnergyData?.dailyDistanceKm ??
        fuelData?.dailyDistanceKm ??
        maintData?.dailyDistanceKm ??
        consultationResult?.dailyDistanceKm,
      60
    )
  );

  const ownershipYears = Math.max(
    1,
    Math.min(
      15,
      Math.round(
        num(
          input.scenarioParams?.ownershipYears ?? maintData?.ownershipYears,
          5
        )
      )
    )
  );

  const homeChargingPct = Math.max(
    0,
    Math.min(
      100,
      num(
        input.scenarioParams?.homeChargingPercentage ??
          evEnergyData?.homeChargingPercentage ??
          comparisonRec?.inputs?.homeChargingPercentage,
        85
      )
    )
  );

  const iceKmPerLiter = num(
    comparisonRec?.inputs?.iceKmPerLiter ?? fuelData?.kmPerLiter,
    selectedIcePreset.defaultKmPerLiter
  );

  const fuelPricePerLiter = num(
    comparisonRec?.inputs?.fuelPricePerLiter ?? fuelData?.fuelPricePerLiter,
    defaultFuelPrice
  );

  const evConsumptionKwh100km = num(
    comparisonRec?.inputs?.evConsumptionKwh100km ?? evEnergyData?.consumptionKwh100km,
    selectedEv.consumptionKwh100km
  );

  const homeTariffPerKwh = num(
    comparisonRec?.inputs?.homeTariffPerKwh ?? evEnergyRec?.inputs?.homeTariffPerKwh,
    defaultPlnPrice
  );

  const spkluTariffPerKwh = num(
    comparisonRec?.inputs?.spkluTariffPerKwh ?? evEnergyRec?.inputs?.spkluTariffPerKwh,
    defaultSpkluPrice
  );

  const fuelTypeCode =
    (fuelData?.fuelTypeCode || input.scenarioParams?.fuelTypeCode || defaultBbmTariff?.code || "BBM_PERTALITE_RON90");
  const matchedFuelTariff = bbmTariffs.find((t) => t.code === fuelTypeCode);
  const fuelTypeLabel = matchedFuelTariff?.name || defaultFuelLabel;

  // Compute authoritative real calculations whenever a module wasn't explicitly run by user
  const liveComparison =
    comparisonData ||
    calculateComparison({
      dailyDistanceKm,
      iceKmPerLiter,
      fuelPricePerLiter,
      evConsumptionKwh100km,
      homeTariffPerKwh,
      spkluTariffPerKwh,
      homeChargingPercentage: homeChargingPct,
    }).data!;

  const liveEvEnergy =
    evEnergyData ||
    calculateEvEnergy({
      evModelId: selectedEv.id,
      consumptionKwh100km: evConsumptionKwh100km,
      dailyDistanceKm,
      homeChargingPercentage: homeChargingPct,
      homeTariffPerKwh,
      spkluTariffPerKwh,
    }).data!;

  const liveMaintenance =
    maintData ||
    calculateIceMaintenance({
      vehicleCategory: selectedIcePreset.category,
      vehiclePresetId: selectedIcePreset.id,
      dailyDistanceKm,
      ownershipYears,
      includeOilAndFilter: true,
      includeSparkPlugAndIgnition: true,
      includePeriodicService: true,
      includeTiresAndBrakes: true,
      includeAnnualStnkTax: true,
    }).data!;

  const liveFuelCost =
    fuelData ||
    calculateFuelCost({
      vehicleCategory: selectedIcePreset.category,
      vehiclePresetName: iceVehicleName,
      fuelTypeCode,
      fuelPricePerLiter,
      kmPerLiter: iceKmPerLiter,
      distanceInputKm: dailyDistanceKm,
      distancePeriod: "DAILY",
    }).data!;

  // Use exact comparison numbers when user ran comparison; otherwise aligned real calculations
  const bbmEnergyMonthly = comparisonData
    ? comparisonData.bbmMonthlyCost
    : fuelData
    ? fuelData.monthlyCostIdr
    : liveComparison.bbmMonthlyCost;
  const bbmEnergyAnnual = comparisonData
    ? comparisonData.bbmAnnualCost
    : fuelData
    ? fuelData.annualCostIdr
    : liveComparison.bbmAnnualCost;
  const bbmEnergyDaily = comparisonData
    ? comparisonData.bbmDailyCost
    : fuelData
    ? fuelData.dailyCostIdr
    : liveComparison.bbmDailyCost;

  const evEnergyMonthly = comparisonData
    ? comparisonData.evMonthlyCost
    : evEnergyData
    ? evEnergyData.totalCostMonthly
    : liveEvEnergy.totalCostMonthly;
  const evEnergyAnnual = comparisonData
    ? comparisonData.evAnnualCost
    : evEnergyData
    ? evEnergyData.totalCostAnnual
    : liveEvEnergy.totalCostAnnual;
  const evEnergyDaily = comparisonData
    ? comparisonData.evDailyCost
    : evEnergyData
    ? evEnergyData.totalCostDaily
    : liveEvEnergy.totalCostDaily;

  const bbmMaintMonthly = liveMaintenance.monthlyMaintenanceIdr;
  const bbmMaintAnnual = liveMaintenance.annualMaintenanceIdr;
  const evMaintMonthly = liveMaintenance.evComparison?.evMonthlyMaintenanceIdr ?? Math.round(bbmMaintMonthly * 0.45);
  const evMaintAnnual = liveMaintenance.evComparison?.evAnnualMaintenanceIdr ?? Math.round(bbmMaintAnnual * 0.45);

  const bbmTotalMonthly = bbmEnergyMonthly + bbmMaintMonthly;
  const evTotalMonthly = evEnergyMonthly + evMaintMonthly;
  const bbmTotalAnnual = bbmEnergyAnnual + bbmMaintAnnual;
  const evTotalAnnual = evEnergyAnnual + evMaintAnnual;

  const energySavingsDaily = bbmEnergyDaily - evEnergyDaily;
  const energySavingsMonthly = bbmEnergyMonthly - evEnergyMonthly;
  const energySavingsAnnual = bbmEnergyAnnual - evEnergyAnnual;
  const maintSavingsMonthly = bbmMaintMonthly - evMaintMonthly;
  const maintSavingsAnnual = bbmMaintAnnual - evMaintAnnual;

  const totalSavingsMonthly = bbmTotalMonthly - evTotalMonthly;
  const totalSavingsAnnual = bbmTotalAnnual - evTotalAnnual;
  const totalSavingsDaily = Math.round(totalSavingsMonthly / 30);

  const monthlyDistanceKm = Math.round(dailyDistanceKm * 30);
  const annualDistanceKm = Math.round(dailyDistanceKm * 365);

  const bbmCostPerKm =
    monthlyDistanceKm > 0 ? Math.round(bbmTotalMonthly / monthlyDistanceKm) : liveComparison.bbmCostPerKm;
  const evCostPerKm =
    monthlyDistanceKm > 0 ? Math.round(evTotalMonthly / monthlyDistanceKm) : liveComparison.evCostPerKm;

  const savingsPercentage =
    bbmTotalMonthly > 0
      ? Math.round((totalSavingsMonthly / bbmTotalMonthly) * 100)
      : liveComparison.percentageDifference;

  const status: "SAVING" | "MORE_EXPENSIVE" | "EQUAL" =
    totalSavingsMonthly > 0
      ? "SAVING"
      : totalSavingsMonthly < 0
      ? "MORE_EXPENSIVE"
      : "EQUAL";

  // Incentives & TCO real values
  const { totalDiscountIdr: activeIncentiveDiscountIdr, appliedIncentives } =
    estimateIncentiveDiscount(selectedEv, activeIncentives);

  const icePurchasePriceIdr =
    selectedEv.comparableIcePriceIdr ??
    (selectedIcePreset.category === "Mobil" ? 265000000 : 24500000);
  const evOtrPriceIdr = selectedEv.otrPriceIdr;
  const evEffectivePurchasePriceIdr = Math.max(0, evOtrPriceIdr - activeIncentiveDiscountIdr);
  const otrPriceDifferenceIdr = evOtrPriceIdr - icePurchasePriceIdr;
  const netPriceDifferenceIdr = evEffectivePurchasePriceIdr - icePurchasePriceIdr;

  let paybackMonths: number | null = null;
  let paybackLabel = "Langsung lebih hemat sejak bulan pertama";
  if (netPriceDifferenceIdr <= 0) {
    paybackMonths = 0;
    paybackLabel = "Harga EV setelah insentif lebih rendah / setara — hemat sejak awal";
  } else if (totalSavingsMonthly > 0) {
    paybackMonths = Math.ceil(netPriceDifferenceIdr / totalSavingsMonthly);
    const yrs = Math.floor(paybackMonths / 12);
    const remM = paybackMonths % 12;
    paybackLabel =
      yrs > 0
        ? remM > 0
          ? `${yrs} tahun ${remM} bulan (${paybackMonths} bulan)`
          : `${yrs} tahun (${paybackMonths} bulan)`
        : `${paybackMonths} bulan`;
  } else {
    paybackMonths = null;
    paybackLabel = "Belum mencapai titik balik modal pada skenario jarak ini";
  }

  // Primary simulation ID & Scenario Name
  const primaryRecord =
    comparisonRec ||
    consultationRec ||
    evEnergyRec ||
    fuelRec ||
    maintRec ||
    userRecords[0];

  const simulationId = primaryRecord?.id || generateCode("SIM", now);
  const scenarioName =
    userRecords.length === 1 && primaryRecord
      ? primaryRecord.scenarioName
      : `Simulasi Transisi EV: ${iceVehicleName} vs ${evVehicleName} (${dailyDistanceKm} km/hari)`;

  // Track sources included
  const includedSources: ReportSourceInfo[] = [];
  for (const rec of userRecords) {
    includedSources.push({
      module: rec.module,
      moduleLabel: MODULE_LABELS[rec.module],
      simulationId: rec.id,
      scenarioName: rec.scenarioName,
      createdAt: rec.createdAt,
      isFromUserHistory: true,
    });
  }
  if (includedSources.length === 0) {
    includedSources.push({
      module: "comparison",
      moduleLabel: "Kalkulasi Terintegrasi MobilitiQ",
      simulationId,
      scenarioName,
      createdAt: generatedAt,
      isFromUserHistory: false,
    });
  }

  // Build selected sections dynamically
  const sections: CompiledPdfReport["sections"] = {};

  // 1. RINGKASAN
  if (selectedSections.includes("ringkasan")) {
    const headlineConclusion =
      status === "SAVING"
        ? `Beralih dari ${iceVehicleName} ke ${evVehicleName} pada rute ${dailyDistanceKm} km/hari berpotensi menghemat biaya operasional sebesar ${formatRupiahSimple(totalSavingsMonthly)}/bulan (${savingsPercentage}%) atau ${formatRupiahSimple(totalSavingsAnnual)}/tahun.`
        : status === "EQUAL"
        ? `Biaya operasional ${iceVehicleName} dan ${evVehicleName} pada skenario ${dailyDistanceKm} km/hari relatif setara.`
        : `Pada skenario tarif dan konsumsi saat ini, biaya operasional ${evVehicleName} lebih tinggi ${formatRupiahSimple(Math.abs(totalSavingsMonthly))}/bulan dibanding ${iceVehicleName}.`;

    const sec: ReportSectionRingkasan = {
      dailyDistanceKm,
      monthlyDistanceKm,
      annualDistanceKm,
      bbmMonthlyOperationalIdr: bbmTotalMonthly,
      evMonthlyOperationalIdr: evTotalMonthly,
      monthlySavingsIdr: totalSavingsMonthly,
      annualSavingsIdr: totalSavingsAnnual,
      savingsPercentage,
      bbmCostPerKmIdr: bbmCostPerKm,
      evCostPerKmIdr: evCostPerKm,
      status,
      headlineConclusion,
      sourceLabel: comparisonRec
        ? `Hasil Simulasi Anda (${comparisonRec.id})`
        : "Kalkulasi Mesin MobilitiQ (Tarif & Katalog Aktif)",
    };
    sections.ringkasan = sec;
  }

  // 2. PENGHEMATAN BIAYA
  if (selectedSections.includes("penghematan_biaya")) {
    const sec: ReportSectionPenghematan = {
      energySavingsDailyIdr: energySavingsDaily,
      energySavingsMonthlyIdr: energySavingsMonthly,
      energySavingsAnnualIdr: energySavingsAnnual,
      maintenanceSavingsMonthlyIdr: maintSavingsMonthly,
      maintenanceSavingsAnnualIdr: maintSavingsAnnual,
      totalSavingsDailyIdr: totalSavingsDaily,
      totalSavingsMonthlyIdr: totalSavingsMonthly,
      totalSavingsAnnualIdr: totalSavingsAnnual,
      threeYearSavingsIdr: totalSavingsAnnual * 3,
      fiveYearSavingsIdr: totalSavingsAnnual * 5,
      savingsPercentage,
      otrPriceDifferenceIdr,
      activeIncentiveDiscountIdr,
      netPriceDifferenceIdr,
      paybackMonths,
      paybackLabel,
      sourceLabel:
        comparisonRec || maintRec
          ? `Hasil Simulasi Anda (${(comparisonRec || maintRec)!.id})`
          : "Kalkulasi Komparasi & Perawatan MobilitiQ",
    };
    sections.penghematan_biaya = sec;
  }

  // 3. PERBANDINGAN BIAYA
  if (selectedSections.includes("perbandingan_biaya")) {
    const sec: ReportSectionPerbandingan = {
      iceVehicleName,
      evVehicleName,
      fuelTypeLabel,
      fuelPricePerLiter,
      iceKmPerLiter,
      evConsumptionKwh100km,
      bbmDailyLiters: comparisonData?.bbmDailyLiters ?? liveFuelCost.dailyLiters,
      bbmMonthlyLiters: comparisonData?.bbmMonthlyLiters ?? liveFuelCost.monthlyLiters,
      bbmAnnualLiters: comparisonData?.bbmAnnualLiters ?? liveFuelCost.annualLiters,
      bbmEnergyMonthlyIdr: bbmEnergyMonthly,
      bbmEnergyAnnualIdr: bbmEnergyAnnual,
      evEnergyMonthlyIdr: evEnergyMonthly,
      evEnergyAnnualIdr: evEnergyAnnual,
      bbmMaintenanceMonthlyIdr: bbmMaintMonthly,
      bbmMaintenanceAnnualIdr: bbmMaintAnnual,
      evMaintenanceMonthlyIdr: evMaintMonthly,
      evMaintenanceAnnualIdr: evMaintAnnual,
      bbmTotalMonthlyIdr: bbmTotalMonthly,
      evTotalMonthlyIdr: evTotalMonthly,
      bbmTotalAnnualIdr: bbmTotalAnnual,
      evTotalAnnualIdr: evTotalAnnual,
      bbmCostPerKmIdr: bbmCostPerKm,
      evCostPerKmIdr: evCostPerKm,
      iceMaintenanceComponents: liveMaintenance.components
        .filter((c) => c.enabled)
        .map((c) => ({
          name: c.name,
          monthlyCostIdr: c.monthlyCostIdr,
          annualCostIdr: c.annualCostIdr,
        })),
      evMaintenanceComponents: (liveMaintenance.evComparison?.evComponents ?? []).map((c) => ({
        name: c.name,
        monthlyCostIdr: c.monthlyCostIdr,
        annualCostIdr: c.annualCostIdr,
      })),
      sourceLabel:
        comparisonRec || fuelRec || maintRec
          ? `Hasil Simulasi Anda (${(comparisonRec || fuelRec || maintRec)!.id})`
          : "Kalkulasi BBM, Perawatan & Komparasi MobilitiQ",
    };
    sections.perbandingan_biaya = sec;
  }

  // 4. KONSUMSI ENERGI & CHARGING
  if (selectedSections.includes("konsumsi_energi")) {
    const homePowerVa = num(input.scenarioParams?.homePowerVa, selectedEv.category === "Mobil" ? 3500 : 2200);
    const computedHomeCharging =
      homeChargingData ||
      calculateHomeCharging({
        homePowerVa,
        chargerPowerKw: selectedEv.acChargerKw || (selectedEv.category === "Mobil" ? 6.6 : 0.84),
        energyNeededKwh: Math.max(0.5, Number(liveEvEnergy.dailyKwh.toFixed(2))),
        householdLoadWatt: 450,
        homeTariffPerKwh,
      }).data;

    const computedBatteryFeas =
      batteryFeasData ||
      calculateBatteryFeasibility({
        evModelId: selectedEv.id,
        evModelName: evVehicleName,
        evCategory: selectedEv.category,
        batteryKwh: selectedEv.batteryKwh,
        consumptionKwh100km: evConsumptionKwh100km,
        tripDistanceKm: dailyDistanceKm,
      }).data;

    const sec: ReportSectionKonsumsiEnergi = {
      consumptionKwh100km: liveEvEnergy.consumptionKwh100km,
      dailyKwh: liveEvEnergy.dailyKwh,
      monthlyKwh: liveEvEnergy.monthlyKwh,
      annualKwh: liveEvEnergy.annualKwh,
      homeChargingPercentage: liveEvEnergy.homeChargingPercentage,
      spkluChargingPercentage: liveEvEnergy.spkluChargingPercentage,
      homeMonthlyKwh: liveEvEnergy.homeMonthlyKwh,
      spkluMonthlyKwh: liveEvEnergy.spkluMonthlyKwh,
      homeTariffPerKwh,
      spkluTariffPerKwh,
      weightedTariffPerKwh: liveEvEnergy.weightedTariffPerKwh,
      homeCostMonthlyIdr: liveEvEnergy.homeCostMonthly,
      spkluCostMonthlyIdr: liveEvEnergy.spkluCostMonthly,
      totalEnergyCostMonthlyIdr: liveEvEnergy.totalCostMonthly,
      totalEnergyCostAnnualIdr: liveEvEnergy.totalCostAnnual,
      homeChargingFeasibility: computedHomeCharging
        ? {
            homePowerVa: computedHomeCharging.homePowerVa,
            chargerPowerKw: computedHomeCharging.chargerPowerKw,
            status: computedHomeCharging.status,
            statusLabel: computedHomeCharging.statusLabel,
            durationFormatted: computedHomeCharging.durationFormatted,
            utilizationPercentage: computedHomeCharging.utilizationPercentage,
            recommendedPlnVa: computedHomeCharging.recommendedPlnVa,
            estimatedChargingCostIdr: computedHomeCharging.estimatedChargingCostIdr,
            overloadWarning: computedHomeCharging.overloadWarning,
          }
        : undefined,
      batteryRangeFeasibility: computedBatteryFeas
        ? {
            evModelName: computedBatteryFeas.evModelName,
            tripDistanceKm: computedBatteryFeas.tripDistanceKm,
            batteryKwh: computedBatteryFeas.batteryKwh,
            estimatedMaxRangeKm: computedBatteryFeas.estimatedMaxRangeKm,
            energyNeededKwh: computedBatteryFeas.energyNeededKwh,
            batteryUsedPercentage: computedBatteryFeas.batteryUsedPercentage,
            estimatedRemainingRangeKm: computedBatteryFeas.estimatedRemainingRangeKm,
            status: computedBatteryFeas.status,
            statusLabel: computedBatteryFeas.statusLabel,
            explanation: computedBatteryFeas.explanation,
          }
        : undefined,
      sourceLabel:
        evEnergyRec || homeChargingRec || batteryFeasRec
          ? `Hasil Simulasi Anda (${(evEnergyRec || homeChargingRec || batteryFeasRec)!.id})`
          : "Simulator Energi EV, Charging Rumah & Kecukupan Baterai",
    };
    sections.konsumsi_energi = sec;
  }

  // 5. TOTAL COST OF OWNERSHIP (TCO) & BATERAI
  if (selectedSections.includes("tco")) {
    const iceTotalFuelIdr = bbmEnergyAnnual * ownershipYears;
    const iceTotalMaintenanceIdr = bbmMaintAnnual * ownershipYears;
    const iceTotalTcoIdr = icePurchasePriceIdr + iceTotalFuelIdr + iceTotalMaintenanceIdr;

    const evTotalEnergyIdr = evEnergyAnnual * ownershipYears;
    const evTotalMaintenanceIdr = evMaintAnnual * ownershipYears;
    const evTotalTcoIdr =
      evEffectivePurchasePriceIdr + evTotalEnergyIdr + evTotalMaintenanceIdr;

    const tcoDifferenceIdr = iceTotalTcoIdr - evTotalTcoIdr;
    const tcoWinner: "EV" | "ICE" | "EQUAL" =
      tcoDifferenceIdr > 0 ? "EV" : tcoDifferenceIdr < 0 ? "ICE" : "EQUAL";

    const computedDeg =
      batteryDegData ||
      calculateBatteryDegradation({
        evModelId: selectedEv.id,
        evModelName: evVehicleName,
        initialCapacityKwh: selectedEv.batteryKwh,
        projectionYears: ownershipYears,
        degradationModelId: "lfp_standard",
        initialRangeKm: selectedEv.wltpRangeKm,
      }).data;

    const computedRep =
      batteryRepData ||
      calculateBatteryReplacementCost({
        evModelId: selectedEv.id,
        evModelName: evVehicleName,
        batteryCapacityKwh: selectedEv.batteryKwh,
        pricePresetId:
          selectedEv.category === "Motor" ? "motor_lithium_standard" : "lfp_car_standard",
        horizonYears: 8,
      }).data;

    const sec: ReportSectionTco = {
      ownershipYears,
      icePurchasePriceIdr,
      iceTotalFuelIdr,
      iceTotalMaintenanceIdr,
      iceTotalTcoIdr,
      evOtrPriceIdr,
      evIncentiveDiscountIdr: activeIncentiveDiscountIdr,
      evEffectivePurchasePriceIdr,
      evTotalEnergyIdr,
      evTotalMaintenanceIdr,
      evTotalTcoIdr,
      tcoDifferenceIdr,
      tcoWinner,
      appliedIncentives,
      batteryDegradation: computedDeg
        ? {
            projectionYears: computedDeg.projectionYears,
            initialCapacityKwh: computedDeg.initialCapacityKwh,
            projectedCapacityKwh: computedDeg.projectedCapacityKwh,
            projectedSohPercentage: computedDeg.projectedSohPercentage,
            totalDegradationPercentage: computedDeg.totalDegradationPercentage,
            degradationModelName: computedDeg.degradationModelName,
            healthStatusLabel: computedDeg.healthStatusLabel,
          }
        : undefined,
      batteryReplacement: computedRep
        ? {
            batteryCapacityKwh: computedRep.batteryCapacityKwh,
            pricePresetName: computedRep.pricePresetName,
            totalEstimatedCostIdr: computedRep.totalEstimatedCostIdr,
            horizonYears: computedRep.horizonYears,
            annualReserveCostIdr: computedRep.annualReserveCostIdr,
            monthlyReserveCostIdr: computedRep.monthlyReserveCostIdr,
          }
        : undefined,
      sourceLabel:
        batteryDegRec || batteryRepRec || maintRec
          ? `Hasil Simulasi Anda (${(batteryDegRec || batteryRepRec || maintRec)!.id}) & Regulasi Insentif Aktif`
          : "Kalkulasi TCO, Insentif Aktif & Proyeksi Baterai MobilitiQ",
    };
    sections.tco = sec;
  }

  // 6. REKOMENDASI KENDARAAN
  if (selectedSections.includes("rekomendasi")) {
    const recEv = (consultationResult?.recommendedEv as EvModel | undefined) || selectedEv;
    const sameCategoryAlts = activeEvModels
      .filter((m) => m.category === recEv.category && m.id !== recEv.id)
      .slice(0, 3);
    const altsRaw: EvModel[] =
      Array.isArray(consultationResult?.alternativeEvs) &&
      consultationResult.alternativeEvs.length > 0
        ? consultationResult.alternativeEvs
        : sameCategoryAlts;

    const chargeCycleDays =
      num(consultationResult?.chargeCycleDays, 0) ||
      Math.max(1, Math.floor((recEv.wltpRangeKm * 0.8) / dailyDistanceKm));

    const rangeOk = recEv.wltpRangeKm >= dailyDistanceKm * 1.2;
    const suitabilityLabel =
      (consultationResult?.suitabilityLabel as string | undefined) ||
      (rangeOk && totalSavingsMonthly > 0 ? "Sangat Cocok" : rangeOk ? "Cocok" : "Perlu Penyesuaian");
    const suitabilityReason =
      (consultationResult?.suitabilityReason as string | undefined) ||
      `Jarak tempuh WLTP ${recEv.wltpRangeKm} km cukup untuk siklus pengisian daya sekitar 1x setiap ${chargeCycleDays} hari pada rute ${dailyDistanceKm} km/hari, dengan potensi penghematan ${formatRupiahSimple(Math.max(0, totalSavingsMonthly))}/bulan.`;

    const sec: ReportSectionRekomendasi = {
      recommendedEv: {
        id: recEv.id,
        brand: recEv.brand,
        modelName: recEv.modelName,
        category: recEv.category,
        otrPriceIdr: recEv.otrPriceIdr,
        batteryKwh: recEv.batteryKwh,
        consumptionKwh100km: recEv.consumptionKwh100km,
        wltpRangeKm: recEv.wltpRangeKm,
        motorPowerKw: recEv.motorPowerKw,
        chargerType: recEv.chargerType,
        warrantyLabel: recEv.warrantyLabel,
        promoLabel: recEv.promoLabel,
      },
      suitabilityLabel,
      suitabilityReason,
      chargeCycleDays,
      alternativeEvs: altsRaw.slice(0, 3).map((alt) => ({
        id: alt.id,
        brand: alt.brand,
        modelName: alt.modelName,
        otrPriceIdr: alt.otrPriceIdr,
        wltpRangeKm: alt.wltpRangeKm,
        batteryKwh: alt.batteryKwh,
        consumptionKwh100km: alt.consumptionKwh100km,
        promoLabel: alt.promoLabel,
      })),
      sourceLabel: consultationRec
        ? `Hasil Konsultasi Anda (${consultationRec.id})`
        : "Katalog EV Aktif MobilitiQ",
    };
    sections.rekomendasi = sec;
  }

  // 7. ESTIMASI EMISI (Exact formula from consultationData.ts: 2.31 kg/L vs 0.78 kg/kWh)
  if (selectedSections.includes("estimasi_emisi")) {
    const annualIceLiters = comparisonData?.bbmAnnualLiters ?? liveFuelCost.annualLiters;
    const annualEvKwh = comparisonData?.evAnnualKwh ?? liveEvEnergy.annualKwh;
    const annualIceCo2Kg = Math.round(annualIceLiters * ICE_EMISSION_KG_PER_LITER);
    const annualEvCo2Kg = Math.round(annualEvKwh * EV_GRID_EMISSION_KG_PER_KWH);
    const annualCo2SavedKg =
      consultationResult?.annualCo2SavedKg !== undefined && !comparisonRec && !fuelRec
        ? Math.round(Number(consultationResult.annualCo2SavedKg))
        : Math.max(0, annualIceCo2Kg - annualEvCo2Kg);
    const reductionPercentage =
      annualIceCo2Kg > 0 ? Math.round((annualCo2SavedKg / annualIceCo2Kg) * 100) : 0;
    const equivalentTreesPerYear = Math.max(
      0,
      Math.round(annualCo2SavedKg / CO2_PER_TREE_PER_YEAR_KG)
    );

    const sec: ReportSectionEmisi = {
      iceEmissionFactorKgPerLiter: ICE_EMISSION_KG_PER_LITER,
      evGridEmissionFactorKgPerKwh: EV_GRID_EMISSION_KG_PER_KWH,
      annualIceLiters: Number(annualIceLiters.toFixed(1)),
      annualEvKwh: Number(annualEvKwh.toFixed(1)),
      annualIceCo2Kg,
      annualEvCo2Kg,
      annualCo2SavedKg,
      fiveYearCo2SavedKg: annualCo2SavedKg * 5,
      reductionPercentage,
      equivalentTreesPerYear,
      sourceLabel: consultationRec
        ? `Berdasarkan Konsultasi (${consultationRec.id}) & Konsumsi Energi`
        : "Kalkulasi Faktor Emisi BBM (2,31 kg/L) vs Grid PLN (0,78 kg/kWh)",
    };
    sections.estimasi_emisi = sec;
  }

  // 8. INFORMASI FASILITAS EV
  if (selectedSections.includes("fasilitas_ev")) {
    const routeRes = facilityRouteRec?.result as Record<string, any> | undefined;
    const routeInp = facilityRouteRec?.inputs as Record<string, any> | undefined;

    const preferredCity = (input.preparedFor?.city || "").trim().toLowerCase();
    const sortedFacilities = [...activeFacilities].sort((a, b) => {
      if (preferredCity) {
        const aMatch = a.city.toLowerCase().includes(preferredCity) ? 0 : 1;
        const bMatch = b.city.toLowerCase().includes(preferredCity) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      return a.id - b.id;
    });

    const nearbyFacilities = sortedFacilities.slice(0, 6).map((f) => {
      const serviceType =
        f.category === "SPBKLU"
          ? "SWAP"
          : f.category === "SPKLU"
          ? "CHARGING"
          : null;
      const tariff = serviceType
        ? facilityRepository.getActiveServiceTariff(f.id, serviceType)
        : null;
      return {
        id: f.id,
        name: f.name,
        category: f.category,
        city: f.city,
        address: f.address,
        operator: f.operator,
        powerSpec: f.powerSpec,
        operatingHours: f.operatingHours,
        activeTariffLabel: tariff
          ? `${formatRupiahSimple(tariff.priceIdr)}/${tariff.unit} (${tariff.serviceType})`
          : undefined,
      };
    });

    const sec: ReportSectionFasilitas = {
      routeSimulation: routeRes
        ? {
            originLabel: String(routeInp?.originLabel || "Titik Asal Pengguna"),
            destinationName: String(routeRes.destinationName || "-"),
            travelMode: routeInp?.travelMode === "Motor" ? "Motor" : "Mobil",
            distanceFormatted: String(routeRes.distanceFormatted || `${routeRes.distanceKm ?? 0} km`),
            durationFormatted: String(routeRes.durationFormatted || `${routeRes.durationMinutes ?? 0} menit`),
            facilityCategory: routeInp?.facilityCategory
              ? String(routeInp.facilityCategory)
              : undefined,
            facilityAddress: routeInp?.facilityAddress
              ? String(routeInp.facilityAddress)
              : undefined,
            activeTariffLabel: routeInp?.activeTariffLabel
              ? String(routeInp.activeTariffLabel)
              : undefined,
          }
        : undefined,
      nearbyFacilities,
      totalActiveFacilities: activeFacilities.length,
      sourceLabel: facilityRouteRec
        ? `Rute Simulasi Anda (${facilityRouteRec.id}) & Data Fasilitas Aktif`
        : "Direktori Fasilitas EV Aktif MobilitiQ (SPKLU/SPBKLU/Showroom)",
    };
    sections.fasilitas_ev = sec;
  }

  return {
    ok: true,
    data: {
      meta: {
        reportId,
        simulationId,
        scenarioName,
        generatedAt,
        generatedAtFormatted,
        preparedFor: {
          name: input.preparedFor?.name?.trim() || "Pengguna MobilitiQ",
          email: input.preparedFor?.email?.trim() || undefined,
          city: input.preparedFor?.city?.trim() || undefined,
        },
        comparedVehicles: {
          iceName: iceVehicleName,
          evName: evVehicleName,
          category: selectedEv.category,
          fuelTypeLabel,
        },
        includedSources,
      },
      selectedSections,
      sections,
    },
  };
}
