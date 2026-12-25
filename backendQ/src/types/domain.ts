export type UserRole = "USER" | "MITRA" | "SUPERADMIN";

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationName?: string;
  city?: string;
  homePowerVa?: number;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
}

export interface SessionPayload {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  organizationName?: string;
  city?: string;
  homePowerVa?: number;
  createdAt: string;
  expiresAt: string;
}

export type VehicleCategory = "Motor" | "Mobil";

// PBI 01: Kalkulator Biaya BBM Kendaraan Konvensional
export interface FuelCostInput {
  vehicleCategory: VehicleCategory;
  vehiclePresetName?: string;
  fuelTypeCode: string;
  fuelPricePerLiter: number;
  kmPerLiter: number;
  distanceInputKm: number;
  distancePeriod: "DAILY" | "MONTHLY";
}

export interface FuelCostResult {
  vehicleCategory: VehicleCategory;
  vehiclePresetName: string;
  fuelTypeCode: string;
  fuelPricePerLiter: number;
  kmPerLiter: number;
  dailyDistanceKm: number;
  monthlyDistanceKm: number;
  annualDistanceKm: number;
  dailyLiters: number;
  monthlyLiters: number;
  annualLiters: number;
  dailyCostIdr: number;
  monthlyCostIdr: number;
  annualCostIdr: number;
  costPerKmIdr: number;
}

// PBI 02: Kalkulator Biaya Perawatan Kendaraan Konvensional
export interface MaintenanceComponentItem {
  id: string;
  name: string;
  description: string;
  annualCostIdr: number;
  monthlyCostIdr: number;
  enabled: boolean;
}

export interface MaintenanceComparisonData {
  evPresetName: string;
  evAnnualMaintenanceIdr: number;
  evMonthlyMaintenanceIdr: number;
  evTotalOwnershipMaintenanceIdr: number;
  annualSavingsIdr: number;
  monthlySavingsIdr: number;
  totalOwnershipSavingsIdr: number;
  savingsPercentage: number;
  evComponents: MaintenanceComponentItem[];
}

export interface IceMaintenanceInput {
  vehicleCategory: VehicleCategory;
  vehiclePresetId?: string;
  dailyDistanceKm: number;
  ownershipYears: number;
  includeOilAndFilter?: boolean;
  includeSparkPlugAndIgnition?: boolean;
  includePeriodicService?: boolean;
  includeTiresAndBrakes?: boolean;
  includeAnnualStnkTax?: boolean;
  customAnnualStnkTaxIdr?: number;
  evPresetId?: string;
  customEvAnnualServiceIdr?: number;
}

export interface IceMaintenanceResult {
  vehicleCategory: VehicleCategory;
  ownershipYears: number;
  dailyDistanceKm: number;
  annualDistanceKm: number;
  components: MaintenanceComponentItem[];
  monthlyMaintenanceIdr: number;
  annualMaintenanceIdr: number;
  totalOwnershipMaintenanceIdr: number;
  costPerKmIdr: number;
  evComparison?: MaintenanceComparisonData;
}

// PBI 03 & PBI 04: Katalog Kendaraan Listrik (EV Models)
export interface EvModel {
  id: string;
  brand: string;
  modelName: string;
  category: VehicleCategory;
  otrPriceIdr: number;
  batteryKwh: number;
  consumptionKwh100km: number;
  wltpRangeKm: number;
  motorPowerKw: number;
  chargerType: string;
  acChargerKw: number;
  dcChargerKw: number;
  warrantyLabel: string;
  promoLabel?: string;
  serviceCostPerKmIdr: number;
  comparableIceName?: string;
  comparableIcePriceIdr?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EvModelInput {
  brand: string;
  modelName: string;
  category: VehicleCategory;
  otrPriceIdr: number | string;
  batteryKwh: number | string;
  consumptionKwh100km: number | string;
  wltpRangeKm: number | string;
  motorPowerKw: number | string;
  chargerType: string;
  acChargerKw?: number | string;
  dcChargerKw?: number | string;
  warrantyLabel?: string;
  promoLabel?: string;
  serviceCostPerKmIdr?: number | string;
  comparableIceName?: string;
  comparableIcePriceIdr?: number | string;
  isActive?: boolean;
}

// PBI 05 & PBI 11: Lokasi Fasilitas EV
export type FacilityCategory = "Showroom" | "SPKLU" | "SPBKLU";

export interface EvFacility {
  id: number;
  name: string;
  category: FacilityCategory;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  operatingHours: string;
  contact: string;
  powerSpec: string;
  operator: string;
  ownerMitraId?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EvFacilityInput {
  name: string;
  category: FacilityCategory;
  city: string;
  address: string;
  latitude: number | string;
  longitude: number | string;
  operatingHours: string;
  contact: string;
  powerSpec?: string;
  operator?: string;
  active?: boolean;
}

// PBI 06: Harga Layanan Fasilitas EV
export type FacilityServiceType = "CHARGING" | "SWAP";
export type FacilityServiceUnit = "kWh" | "transaksi";

export interface FacilityServiceTariff {
  id: number;
  facilityId: number;
  serviceType: FacilityServiceType;
  unit: FacilityServiceUnit;
  priceIdr: number;
  validFrom: string; // YYYY-MM-DD
  validUntil: string | null; // YYYY-MM-DD or null
  updatedAt: string;
}

export interface FacilityServiceTariffInput {
  facilityId: number | string;
  serviceType: FacilityServiceType;
  unit?: FacilityServiceUnit;
  priceIdr: number | string;
  validFrom: string;
  validUntil?: string | null;
}

// PBI 25 (KEL2-208): Manajemen Status Operasional Fasilitas EV
export type FacilityOperationalStatusValue =
  | "Beroperasi"
  | "Tutup Sementara"
  | "Dalam Perbaikan";

export interface FacilityOperationalStatus {
  id: number;
  facilityId: number;
  status: FacilityOperationalStatusValue;
  notes: string | null;
  updatedBy: string;
  updatedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicFacilityOperationalStatus {
  id: number;
  facilityId: number;
  status: FacilityOperationalStatusValue;
  notes: string | null;
  updatedAt: string;
}

export interface FacilityOperationalStatusInput {
  facilityId?: number | string;
  status: FacilityOperationalStatusValue | string;
  notes?: string | null;
}

// PBI 07: Simulator Konsumsi Energi EV
export interface EvEnergyInput {
  evModelId?: string;
  consumptionKwh100km: number;
  dailyDistanceKm: number;
  homeChargingPercentage: number;
  homeTariffPerKwh: number;
  spkluTariffPerKwh: number;
  homePowerVa?: number;
}

export interface EvEnergyResult {
  dailyDistanceKm: number;
  monthlyDistanceKm: number;
  annualDistanceKm: number;
  consumptionKwh100km: number;
  dailyKwh: number;
  monthlyKwh: number;
  annualKwh: number;
  homeChargingPercentage: number;
  spkluChargingPercentage: number;
  homeMonthlyKwh: number;
  spkluMonthlyKwh: number;
  weightedTariffPerKwh: number;
  homeCostMonthly: number;
  spkluCostMonthly: number;
  totalCostDaily: number;
  totalCostMonthly: number;
  totalCostAnnual: number;
  costPerKm: number;
}

// PBI 08: Kalkulator Biaya Operasional BBM vs Listrik
export interface ComparisonInput {
  dailyDistanceKm: number;
  iceKmPerLiter: number;
  fuelPricePerLiter: number;
  evConsumptionKwh100km: number;
  homeTariffPerKwh: number;
  spkluTariffPerKwh: number;
  homeChargingPercentage: number;
}

export interface ComparisonResult {
  dailyDistanceKm: number;
  monthlyDistanceKm: number;
  annualDistanceKm: number;
  bbmDailyLiters: number;
  bbmMonthlyLiters: number;
  bbmAnnualLiters: number;
  bbmDailyCost: number;
  bbmMonthlyCost: number;
  bbmAnnualCost: number;
  bbmCostPerKm: number;
  evDailyKwh: number;
  evMonthlyKwh: number;
  evAnnualKwh: number;
  evDailyCost: number;
  evMonthlyCost: number;
  evAnnualCost: number;
  evCostPerKm: number;
  costDifferenceDaily: number;
  costDifferenceMonthly: number;
  costDifferenceAnnual: number;
  percentageDifference: number;
  status: "SAVING" | "MORE_EXPENSIVE" | "EQUAL";
}

// PBI 09: Manajemen Tarif Energi (Superadmin)
export type EnergyCategory = "PLN_HOME" | "SPKLU" | "BBM";
export type EnergyUnit = "Rp/kWh" | "Rp/liter" | "Rp/kVA";

export interface EnergyTariff {
  id: string;
  code: string;
  name: string;
  category: EnergyCategory;
  pricePerUnit: number;
  unit: EnergyUnit;
  validFrom: string;
  validTo: string | null;
  isActive: boolean;
  notes?: string;
  sourceLabel?: string;
  updatedAt: string;
  updatedBy: string;
}

export type TariffActionType =
  | "CREATE"
  | "UPDATE_PRICE"
  | "UPDATE_PERIOD"
  | "UPDATE_ALL"
  | "STATUS_CHANGE";

export interface EnergyTariffHistory {
  id: string;
  tariffId: string;
  tariffCode: string;
  tariffName: string;
  category: EnergyCategory;
  action: TariffActionType;
  oldPrice: number | null;
  newPrice: number;
  oldUnit: EnergyUnit | null;
  newUnit: EnergyUnit;
  oldValidFrom: string | null;
  newValidFrom: string;
  oldValidTo: string | null;
  newValidTo: string | null;
  oldIsActive: boolean | null;
  newIsActive: boolean;
  changedBy: string;
  reason: string;
  changedAt: string;
}

export interface EnergyTariffInput {
  id?: string;
  code: string;
  name: string;
  category: EnergyCategory;
  pricePerUnit: number | string;
  unit: EnergyUnit | string;
  validFrom: string;
  validTo?: string | null;
  isActive?: boolean;
  notes?: string;
  sourceLabel?: string;
  reason?: string;
  changedBy?: string;
}

// PBI 10: Manajemen Insentif dan Pajak EV (Superadmin)
export type IncentiveCategory = "TAX" | "CUSTOMS" | "INCENTIVE" | "SUBSIDY";
export type IncentiveValueType = "PERCENTAGE" | "FIXED_AMOUNT";
export type ApplicableVehicleType = "Motor" | "Mobil" | "Semua";

export interface EvIncentivePolicy {
  id: string;
  code: string;
  name: string;
  category: IncentiveCategory;
  vehicleType: ApplicableVehicleType;
  valueType: IncentiveValueType;
  value: number;
  calculationBasis: string;
  validFrom: string;
  validTo: string | null;
  isActive: boolean;
  description?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface EvIncentiveInput {
  id?: string;
  code?: string;
  name: string;
  category: IncentiveCategory;
  vehicleType?: ApplicableVehicleType;
  valueType: IncentiveValueType;
  value: number | string;
  calculationBasis?: string;
  validFrom: string;
  validTo?: string | null;
  isActive?: boolean;
  description?: string;
  changedBy?: string;
}

// PBI 12: Kalkulator Jarak dan Waktu ke Fasilitas EV
export interface FacilityRouteInput {
  originLat: number;
  originLon: number;
  facilityId?: number;
  destinationLat?: number;
  destinationLon?: number;
  destinationName?: string;
  travelMode?: "Motor" | "Mobil";
}

export interface FacilityRouteResult {
  originLat: number;
  originLon: number;
  destinationLat: number;
  destinationLon: number;
  destinationName: string;
  facilityId?: number;
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  distanceFormatted: string;
  durationFormatted: string;
  coordinates: [number, number][];
  calculationMethod: "OSRM_ROAD_NETWORK" | "GEODESIC_URBAN_MODEL";
}

// PBI 19 (KEL2-169..173): Kelayakan & Estimasi Waktu Charging EV di Rumah
export type HomeChargingFeasibilityStatus =
  | "CUKUP"
  | "CUKUP_BERISIKO"
  | "TIDAK_CUKUP";

export interface HomeChargingInput {
  homePowerVa: number;
  chargerPowerKw: number;
  energyNeededKwh: number;
  householdLoadWatt?: number;
  homeTariffPerKwh?: number;
}

export interface HomeChargingResult {
  homePowerVa: number;
  homePowerKw: number;
  maxCapacityWatt: number;
  powerFactor: number;
  chargingEfficiency: number;
  safeLimitWatt: number;
  chargerPowerKw: number;
  chargerPowerWatt: number;
  householdLoadWatt: number;
  totalLoadWatt: number;
  remainingPowerWatt: number;
  safeMarginWatt: number;
  deficitWatt: number;
  utilizationPercentage: number;
  energyNeededKwh: number;
  plnEnergyConsumedKwh: number;
  estimatedHours: number;
  estimatedMinutesTotal: number;
  durationFormatted: string;
  isSufficient: boolean;
  hasOverloadRisk: boolean;
  isOverloaded: boolean;
  status: HomeChargingFeasibilityStatus;
  statusLabel: string;
  ruleExplanation: string;
  overloadWarning: string | null;
  charger7kwNote: string | null;
  recommendedPlnVa: number;
  estimatedChargingCostIdr: number;
}

// PBI 20 (KEL2-174..178): Kecukupan Kapasitas Baterai & Estimasi Jarak Tempuh EV
export type BatteryFeasibilityStatus = "CUKUP" | "TIDAK_CUKUP";

export interface BatteryFeasibilityInput {
  evModelId: string;
  tripDistanceKm: number;
  evModelName?: string;
  evCategory?: VehicleCategory;
  batteryKwh: number;
  consumptionKwh100km: number;
}

export interface BatteryFeasibilityResult {
  evModelId: string;
  evModelName: string;
  evCategory?: VehicleCategory;
  tripDistanceKm: number;
  batteryKwh: number;
  consumptionKwh100km: number;
  assumptionLabel: string;
  energyNeededKwh: number;
  batteryUsedPercentage: number;
  estimatedMaxRangeKm: number;
  estimatedRemainingBatteryKwh: number;
  estimatedRemainingPercentage: number;
  estimatedRemainingRangeKm: number;
  energyDeficitKwh: number;
  distanceDeficitKm: number;
  isSufficient: boolean;
  status: BatteryFeasibilityStatus;
  statusLabel: "Cukup" | "Tidak cukup";
  explanation: string;
}

// PBI 17 (KEL2-81): Estimasi Penurunan Kapasitas Baterai EV
export interface BatteryDegradationModelPreset {
  id: string;
  name: string;
  chemistry: string;
  annualDegradationRatePct: number;
  warrantyThresholdSohPct: number;
  description: string;
  usageProfile: string;
}

export interface BatteryDegradationInput {
  evModelId?: string;
  initialCapacityKwh: number;
  degradationModelId: string;
  projectionYears: number;
  initialRangeKm?: number;
}

export interface BatteryYearlyProjectionPoint {
  year: number;
  projectedCapacityKwh: number;
  capacityLossKwh: number;
  sohPercentage: number;
  cumulativeDegradationPercentage: number;
  projectedRangeKm?: number;
}

export interface BatteryDegradationResult {
  evModelId?: string;
  evModelName?: string;
  initialCapacityKwh: number;
  projectedCapacityKwh: number;
  capacityLossKwh: number;
  initialSohPercentage: number;
  projectedSohPercentage: number;
  totalDegradationPercentage: number;
  annualDegradationRatePct: number;
  projectionYears: number;
  degradationModelId: string;
  degradationModelName: string;
  chemistry: string;
  warrantyThresholdSohPct: number;
  healthStatus: "OPTIMAL" | "MODERATE" | "BELOW_WARRANTY";
  healthStatusLabel: string;
  initialRangeKm?: number;
  projectedRangeKm?: number;
  rangeLossKm?: number;
  yearlyProjections: BatteryYearlyProjectionPoint[];
  isEstimate: true;
  estimationDisclaimer: string;
}

// PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV
export interface BatteryReplacementPricePreset {
  id: string;
  name: string;
  chemistry: string;
  vehicleCategory: ApplicableVehicleType;
  pricePerKwhIdr: number;
  installationFeeIdr: number;
  unitLabel: string; // e.g., "Rp/kWh"
  referencePeriod: string; // e.g., "Acuan Harga Pasar Semester I 2026"
  warrantyYears: number;
  estimatedLifespanYears: number;
  description: string;
}

export interface BatteryReplacementCostInput {
  evModelId?: string;
  batteryCapacityKwh: number;
  pricePresetId?: string;
  customPricePerKwhIdr?: number;
  customInstallationFeeIdr?: number;
  horizonYears?: number;
}

export interface BatteryReplacementCostResult {
  evModelId?: string;
  evModelName?: string;
  batteryCapacityKwh: number;
  pricePresetId: string;
  pricePresetName: string;
  chemistry: string;
  pricePerKwhIdr: number;
  packCostIdr: number;
  installationFeeIdr: number;
  totalEstimatedCostIdr: number;
  horizonYears: number;
  annualReserveCostIdr: number;
  monthlyReserveCostIdr: number;
  currencyUnit: string; // "IDR (Rupiah)"
  priceUnitLabel: string; // "Rp/kWh"
  referencePeriod: string; // "Acuan Harga Pasar Semester I 2026"
  horizonPeriodLabel: string; // e.g., "Horizon Perencanaan 8 Tahun"
  warrantyYears: number;
  estimatedLifespanYears: number;
  isEstimate: true;
  estimationBadgeLabel: string;
  estimationDisclaimer: string;
}

// Manajemen Rencana & Target Pembelian EV (/rencana-ev)
export type EvPurchasePlanStatus = "Menabung" | "Siap Test Drive" | "Siap Beli";
export type EvPurchaseScheme = "DP" | "CASH";

export interface EvPurchasePlan {
  id: string;
  userId: string;
  evModelId: string;
  evBrand: string;
  evModelName: string;
  evOtrPriceIdr: number;
  planTitle: string;
  purchaseScheme: EvPurchaseScheme;
  dpPercent?: number;
  targetAmountIdr: number;
  durationMonths: number;
  savedFundIdr: number;
  targetPurchaseMonth: string; // Format YYYY-MM
  status: EvPurchasePlanStatus;
  notes: string;
  isCompleted: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvPurchasePlanWithProgress extends EvPurchasePlan {
  remainingBudgetIdr: number;
  fundingProgressPercent: number;
  recommendedMonthlySavingIdr: number;
}

export interface EvPurchasePlanInput {
  evModelId: string;
  planTitle: string;
  purchaseScheme?: EvPurchaseScheme;
  dpPercent?: number | string;
  targetAmountIdr?: number | string;
  durationMonths?: number | string;
  savedFundIdr: number | string;
  targetPurchaseMonth?: string;
  status?: EvPurchasePlanStatus;
  notes?: string;
}

// PBI 24: Laporan Hasil Simulasi dalam Bentuk PDF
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
  userId?: string;
  module: SimulationModuleType;
  scenarioName: string;
  createdAt: string;
  vehicleSummary?: {
    iceName?: string;
    evName?: string;
    category?: VehicleCategory;
  };
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface ReportScenarioParams {
  evModelId?: string;
  icePresetId?: string;
  dailyDistanceKm?: number;
  ownershipYears?: number;
  homeChargingPercentage?: number;
  homePowerVa?: number;
  fuelTypeCode?: string;
}

export interface ReportCompileInput {
  selectedSections: ReportSectionKey[];
  simulationIds?: string[];
  simulationRecords?: StoredSimulationRecord[];
  scenarioParams?: ReportScenarioParams;
  preparedFor?: {
    name?: string;
    email?: string;
    city?: string;
  };
}

export interface ReportSourceInfo {
  module: SimulationModuleType;
  moduleLabel: string;
  simulationId: string;
  scenarioName: string;
  createdAt: string;
  isFromUserHistory: boolean;
}

export interface ReportSectionRingkasan {
  dailyDistanceKm: number;
  monthlyDistanceKm: number;
  annualDistanceKm: number;
  bbmMonthlyOperationalIdr: number;
  evMonthlyOperationalIdr: number;
  monthlySavingsIdr: number;
  annualSavingsIdr: number;
  savingsPercentage: number;
  bbmCostPerKmIdr: number;
  evCostPerKmIdr: number;
  status: "SAVING" | "MORE_EXPENSIVE" | "EQUAL";
  headlineConclusion: string;
  sourceLabel: string;
}

export interface ReportSectionPenghematan {
  energySavingsDailyIdr: number;
  energySavingsMonthlyIdr: number;
  energySavingsAnnualIdr: number;
  maintenanceSavingsMonthlyIdr: number;
  maintenanceSavingsAnnualIdr: number;
  totalSavingsDailyIdr: number;
  totalSavingsMonthlyIdr: number;
  totalSavingsAnnualIdr: number;
  threeYearSavingsIdr: number;
  fiveYearSavingsIdr: number;
  savingsPercentage: number;
  otrPriceDifferenceIdr: number;
  activeIncentiveDiscountIdr: number;
  netPriceDifferenceIdr: number;
  paybackMonths: number | null;
  paybackLabel: string;
  sourceLabel: string;
}

export interface ReportSectionPerbandingan {
  iceVehicleName: string;
  evVehicleName: string;
  fuelTypeLabel: string;
  fuelPricePerLiter: number;
  iceKmPerLiter: number;
  evConsumptionKwh100km: number;
  bbmDailyLiters: number;
  bbmMonthlyLiters: number;
  bbmAnnualLiters: number;
  bbmEnergyMonthlyIdr: number;
  bbmEnergyAnnualIdr: number;
  evEnergyMonthlyIdr: number;
  evEnergyAnnualIdr: number;
  bbmMaintenanceMonthlyIdr: number;
  bbmMaintenanceAnnualIdr: number;
  evMaintenanceMonthlyIdr: number;
  evMaintenanceAnnualIdr: number;
  bbmTotalMonthlyIdr: number;
  evTotalMonthlyIdr: number;
  bbmTotalAnnualIdr: number;
  evTotalAnnualIdr: number;
  bbmCostPerKmIdr: number;
  evCostPerKmIdr: number;
  iceMaintenanceComponents: Array<{
    name: string;
    monthlyCostIdr: number;
    annualCostIdr: number;
  }>;
  evMaintenanceComponents: Array<{
    name: string;
    monthlyCostIdr: number;
    annualCostIdr: number;
  }>;
  sourceLabel: string;
}

export interface ReportSectionKonsumsiEnergi {
  consumptionKwh100km: number;
  dailyKwh: number;
  monthlyKwh: number;
  annualKwh: number;
  homeChargingPercentage: number;
  spkluChargingPercentage: number;
  homeMonthlyKwh: number;
  spkluMonthlyKwh: number;
  homeTariffPerKwh: number;
  spkluTariffPerKwh: number;
  weightedTariffPerKwh: number;
  homeCostMonthlyIdr: number;
  spkluCostMonthlyIdr: number;
  totalEnergyCostMonthlyIdr: number;
  totalEnergyCostAnnualIdr: number;
  homeChargingFeasibility?: {
    homePowerVa: number;
    chargerPowerKw: number;
    status: HomeChargingFeasibilityStatus;
    statusLabel: string;
    durationFormatted: string;
    utilizationPercentage: number;
    recommendedPlnVa: number;
    estimatedChargingCostIdr: number;
    overloadWarning: string | null;
  };
  batteryRangeFeasibility?: {
    evModelName: string;
    tripDistanceKm: number;
    batteryKwh: number;
    estimatedMaxRangeKm: number;
    energyNeededKwh: number;
    batteryUsedPercentage: number;
    estimatedRemainingRangeKm: number;
    status: "CUKUP" | "TIDAK_CUKUP";
    statusLabel: string;
    explanation: string;
  };
  sourceLabel: string;
}

export interface ReportSectionTco {
  ownershipYears: number;
  icePurchasePriceIdr: number;
  iceTotalFuelIdr: number;
  iceTotalMaintenanceIdr: number;
  iceTotalTcoIdr: number;
  evOtrPriceIdr: number;
  evIncentiveDiscountIdr: number;
  evEffectivePurchasePriceIdr: number;
  evTotalEnergyIdr: number;
  evTotalMaintenanceIdr: number;
  evTotalTcoIdr: number;
  tcoDifferenceIdr: number;
  tcoWinner: "EV" | "ICE" | "EQUAL";
  appliedIncentives: Array<{
    name: string;
    calculationBasis: string;
    estimatedBenefitIdr: number;
  }>;
  batteryDegradation?: {
    projectionYears: number;
    initialCapacityKwh: number;
    projectedCapacityKwh: number;
    projectedSohPercentage: number;
    totalDegradationPercentage: number;
    degradationModelName: string;
    healthStatusLabel: string;
  };
  batteryReplacement?: {
    batteryCapacityKwh: number;
    pricePresetName: string;
    totalEstimatedCostIdr: number;
    horizonYears: number;
    annualReserveCostIdr: number;
    monthlyReserveCostIdr: number;
  };
  sourceLabel: string;
}

export interface ReportSectionRekomendasi {
  recommendedEv: {
    id: string;
    brand: string;
    modelName: string;
    category: VehicleCategory;
    otrPriceIdr: number;
    batteryKwh: number;
    consumptionKwh100km: number;
    wltpRangeKm: number;
    motorPowerKw: number;
    chargerType: string;
    warrantyLabel: string;
    promoLabel?: string;
  };
  suitabilityLabel: string;
  suitabilityReason: string;
  chargeCycleDays: number;
  alternativeEvs: Array<{
    id: string;
    brand: string;
    modelName: string;
    otrPriceIdr: number;
    wltpRangeKm: number;
    batteryKwh: number;
    consumptionKwh100km: number;
    promoLabel?: string;
  }>;
  sourceLabel: string;
}

export interface ReportSectionEmisi {
  iceEmissionFactorKgPerLiter: number;
  evGridEmissionFactorKgPerKwh: number;
  annualIceLiters: number;
  annualEvKwh: number;
  annualIceCo2Kg: number;
  annualEvCo2Kg: number;
  annualCo2SavedKg: number;
  fiveYearCo2SavedKg: number;
  reductionPercentage: number;
  equivalentTreesPerYear: number;
  sourceLabel: string;
}

export interface ReportSectionFasilitas {
  routeSimulation?: {
    originLabel: string;
    destinationName: string;
    travelMode: "Motor" | "Mobil";
    distanceFormatted: string;
    durationFormatted: string;
    facilityCategory?: string;
    facilityAddress?: string;
    activeTariffLabel?: string;
  };
  nearbyFacilities: Array<{
    id: number;
    name: string;
    category: FacilityCategory;
    city: string;
    address: string;
    operator: string;
    powerSpec: string;
    operatingHours: string;
    activeTariffLabel?: string;
  }>;
  totalActiveFacilities: number;
  sourceLabel: string;
}

export interface CompiledPdfReport {
  meta: {
    reportId: string;
    simulationId: string;
    scenarioName: string;
    generatedAt: string;
    generatedAtFormatted: string;
    preparedFor: {
      name: string;
      email?: string;
      city?: string;
    };
    comparedVehicles: {
      iceName: string;
      evName: string;
      category: VehicleCategory;
      fuelTypeLabel: string;
    };
    includedSources: ReportSourceInfo[];
  };
  selectedSections: ReportSectionKey[];
  sections: {
    ringkasan?: ReportSectionRingkasan;
    penghematan_biaya?: ReportSectionPenghematan;
    perbandingan_biaya?: ReportSectionPerbandingan;
    konsumsi_energi?: ReportSectionKonsumsiEnergi;
    tco?: ReportSectionTco;
    rekomendasi?: ReportSectionRekomendasi;
    estimasi_emisi?: ReportSectionEmisi;
    fasilitas_ev?: ReportSectionFasilitas;
  };
}

// PBI 21: Perbandingan Total Biaya Kepemilikan (TCO) Multi-Tahun
export interface TcoCalculationInput {
  ownershipYears: number;
  dailyDistanceKm: number;
  iceVehicleName?: string;
  icePurchasePriceIdr: number;
  iceKmPerLiter: number;
  fuelPricePerLiter: number;
  iceAnnualMaintenanceIdr?: number;
  iceAnnualTaxIdr?: number;
  evVehicleName?: string;
  evPurchasePriceIdr: number;
  evIncentiveDiscountIdr?: number;
  evIncentiveLabel?: string | null;
  evConsumptionKwh100km: number;
  homeTariffPerKwh: number;
  spkluTariffPerKwh: number;
  homeChargingPercentage?: number;
  evAnnualMaintenanceIdr?: number;
  evAnnualTaxIdr?: number;
  evBatteryScheme?: "BUYOUT" | "RENTAL";
  evBatteryMonthlyRentalIdr?: number;
  evBatteryReplacementCostIdr?: number;
}

export interface TcoComponentBreakdown {
  key: string;
  label: string;
  description: string;
  iceTotalIdr: number;
  evTotalIdr: number;
  differenceIdr: number;
  iceSharePct: number;
  evSharePct: number;
}

export interface TcoYearlyPoint {
  year: number;
  iceCumulativeIdr: number;
  evCumulativeIdr: number;
  cumulativeDifferenceIdr: number;
  evIsCheaper: boolean;
}

export interface TcoCalculationResult {
  ownershipYears: number;
  dailyDistanceKm: number;
  annualDistanceKm: number;
  totalDistanceKm: number;
  iceVehicleName: string;
  evVehicleName: string;
  evIncentiveLabel: string | null;
  ice: {
    purchasePriceIdr: number;
    annualEnergyCostIdr: number;
    totalEnergyCostIdr: number;
    annualMaintenanceIdr: number;
    totalMaintenanceIdr: number;
    annualTaxIdr: number;
    totalTaxIdr: number;
    annualOperationalIdr: number;
    totalOperationalIdr: number;
    totalCostIdr: number;
    costPerYearIdr: number;
    costPerMonthIdr: number;
    costPerKmIdr: number;
  };
  ev: {
    grossPurchasePriceIdr: number;
    incentiveDiscountIdr: number;
    netPurchasePriceIdr: number;
    blendedTariffPerKwh: number;
    annualEnergyCostIdr: number;
    totalEnergyCostIdr: number;
    annualMaintenanceIdr: number;
    totalMaintenanceIdr: number;
    annualTaxIdr: number;
    totalTaxIdr: number;
    batteryScheme: "BUYOUT" | "RENTAL";
    batteryMonthlyRentalIdr: number;
    annualBatteryCostIdr: number;
    totalBatteryCostIdr: number;
    annualOperationalIdr: number;
    totalOperationalIdr: number;
    totalCostIdr: number;
    costPerYearIdr: number;
    costPerMonthIdr: number;
    costPerKmIdr: number;
  };
  totalDifferenceIdr: number;
  absoluteDifferenceIdr: number;
  savingsPercentage: number;
  moreEconomicalOption: "EV" | "ICE" | "EQUAL";
  annualOperationalSavingsIdr: number;
  monthlyOperationalSavingsIdr: number;
  initialPriceGapIdr: number;
  breakEvenMonths: number | null;
  breakEvenYear: number | null;
  recommendationSummary: string;
  components: TcoComponentBreakdown[];
  yearlyProjection: TcoYearlyPoint[];
}

// PBI 22: Analisis Waktu Balik Modal (Payback Period / BEP) EV
export type PaybackStatus =
  | "IMMEDIATE"
  | "ACHIEVED_WITHIN_PERIOD"
  | "EXCEEDS_SIMULATION_PERIOD"
  | "NEVER_RECOVERED";

export type FinancialFeasibilityRating =
  | "SANGAT_LAYAK"
  | "LAYAK"
  | "PERLU_PERTIMBANGAN"
  | "TIDAK_LAYAK";

export interface PaybackAssumptionItem {
  key: string;
  label: string;
  value: string;
  note?: string;
}

export interface PaybackTimelinePoint {
  year: number;
  month: number;
  cumulativeSavingsIdr: number;
  remainingGapIdr: number;
  netBalanceIdr: number;
  recoveryPct: number;
  isRecovered: boolean;
}

export interface PaybackCalculationInput {
  mode?: "VEHICLE" | "MANUAL";
  simulationPeriodYears: number;
  manualInitialGapIdr?: number;
  manualMonthlySavingsIdr?: number;
  dailyDistanceKm?: number;
  iceVehicleName?: string;
  icePurchasePriceIdr?: number;
  iceKmPerLiter?: number;
  fuelPricePerLiter?: number;
  iceAnnualMaintenanceIdr?: number;
  iceAnnualTaxIdr?: number;
  evVehicleName?: string;
  evPurchasePriceIdr?: number;
  evIncentiveDiscountIdr?: number;
  evIncentiveLabel?: string | null;
  evHomeChargerSetupCostIdr?: number;
  evConsumptionKwh100km?: number;
  homeTariffPerKwh?: number;
  spkluTariffPerKwh?: number;
  homeChargingPercentage?: number;
  evAnnualMaintenanceIdr?: number;
  evAnnualTaxIdr?: number;
  evBatteryScheme?: "BUYOUT" | "RENTAL";
  evBatteryMonthlyRentalIdr?: number;
}

export interface PaybackCalculationResult {
  mode: "VEHICLE" | "MANUAL";
  simulationPeriodYears: number;
  simulationPeriodMonths: number;
  iceInitialInvestmentIdr: number;
  evGrossPurchasePriceIdr: number;
  evIncentiveDiscountIdr: number;
  evHomeChargerSetupCostIdr: number;
  evNetInitialInvestmentIdr: number;
  initialInvestmentGapIdr: number;
  iceMonthlyOperationalIdr: number;
  evMonthlyOperationalIdr: number;
  monthlySavingsIdr: number;
  annualSavingsIdr: number;
  paybackStatus: PaybackStatus;
  statusLabel: string;
  statusDescription: string;
  isAchievedWithinPeriod: boolean;
  paybackMonthsExact: number | null;
  paybackMonths: number | null;
  paybackYearsExact: number | null;
  paybackYearsPart: number | null;
  paybackRemainingMonths: number | null;
  paybackFormatted: string;
  totalSavingsInPeriodIdr: number;
  recoveryPercentageInPeriod: number;
  remainingGapAtEndOfPeriodIdr: number;
  netProfitAtEndOfPeriodIdr: number;
  financialFeasibility: FinancialFeasibilityRating;
  feasibilityLabel: string;
  recommendationNote: string;
  formulaSummary: string;
  assumptions: PaybackAssumptionItem[];
  timeline: PaybackTimelinePoint[];
}

// PBI 27: Manajemen Katalog Home Charger (Admin Mitra -> PBI 19)
export interface HomeChargerProduct {
  id: string;
  ownerMitraId: string;
  ownerMitraName: string;
  brand: string;
  modelName: string;
  chargerPowerKw: number;
  connectorType: string;
  devicePriceIdr: number;
  dataSource: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HomeChargerInput {
  brand: string;
  modelName: string;
  chargerPowerKw: number | string;
  connectorType: string;
  devicePriceIdr: number | string;
  dataSource: string;
  isActive?: boolean;
}





// PBI 16: Estimasi Kebutuhan Dana Awal & Cicilan Pembelian EV
export type VehicleFinancingTenorMonths = 12 | 24 | 36 | 48 | 60;

export interface VehicleFinancingInput {
  vehiclePriceIdr: number;
  downPaymentIdr: number;
  tenorMonths: number;
  /** Bunga flat per tahun dalam persen (opsional, default 7%). 0 = cicilan tanpa bunga. */
  annualInterestRatePct?: number;
  evModelId?: string;
  evModelName?: string;
}

export interface VehicleFinancingResult {
  evModelId?: string;
  evModelName?: string;
  vehiclePriceIdr: number;
  downPaymentIdr: number;
  downPaymentPercentage: number;
  loanPrincipalIdr: number;
  tenorMonths: number;
  tenorYears: number;
  annualInterestRatePct: number;
  interestMethodLabel: string;
  totalInterestIdr: number;
  totalLoanPaymentIdr: number;
  monthlyInstallmentIdr: number;
  /** Dana awal yang harus disiapkan di muka (uang muka). */
  initialFundsIdr: number;
  /** Total seluruh pengeluaran: uang muka + total cicilan. */
  totalPaidIdr: number;
  assumptionLabel: string;
  explanation: string;
}
