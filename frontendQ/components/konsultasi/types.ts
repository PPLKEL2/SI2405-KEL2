export type ConsultationPath = "jalur-a" | "jalur-b";

export type VehicleCategory = "Motor" | "Mobil";

export interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  stepNumber?: number;
}

export interface QuickReplyOption {
  label: string;
  value: string;
}

export interface ConsultationAnswers {
  // Jalur B (Evaluasi Lama)
  currentVehicle?: string;
  dailyDistanceKm?: number;
  monthlyFuelSpendIdr?: number;
  replacementBudgetIdr?: number;
  // Jalur A (Kendaraan Baru)
  targetCategory?: VehicleCategory;
  purchaseBudgetIdr?: number;
  chargingPreference?: string;
}

export interface EvCatalogItem {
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
  serviceCostPerKmIdr?: number;
  comparableIceName?: string;
  comparableIcePriceIdr?: number;
}

export interface IcePresetItem {
  id: string;
  name: string;
  category: VehicleCategory;
  defaultKmPerLiter: number;
  annualOilAndFilterIdr: number;
  annualSparkPlugIdr: number;
  annualPeriodicServiceIdr: number;
  annualTiresAndBrakesIdr: number;
  annualStnkTaxIdr: number;
}

export interface ConsultationStep {
  stepNumber: number;
  key: keyof ConsultationAnswers;
  question: string;
  options: (answers: ConsultationAnswers) => QuickReplyOption[];
  manualInputPlaceholder: string;
  manualInputType: "text" | "number";
  manualInputUnit?: string;
  parseAnswer: (rawValue: string, answers: ConsultationAnswers) => Partial<ConsultationAnswers>;
}

export interface ConsultationPathState {
  stepIndex: number; // 0..3 for steps 1..4, 4 when completed
  completed: boolean;
  messages: ChatMessage[];
  answers: ConsultationAnswers;
}

export interface PersistedConsultationSession {
  activePath: ConsultationPath;
  paths: Record<ConsultationPath, ConsultationPathState>;
  updatedAt: string;
}

export interface ConsultationSimulationResult {
  recommendedEv: EvCatalogItem;
  alternativeEvs: EvCatalogItem[];
  category: VehicleCategory;
  dailyDistanceKm: number;
  targetBudgetIdr: number;
  budgetFitLabel: string;
  isWithinBudget: boolean;
  suitabilityLabel: "Sangat Cocok" | "Cocok" | "Perlu Penyesuaian";
  suitabilityReason: string;
  iceMonthlyEnergyCostIdr: number;
  iceMonthlyMaintenanceCostIdr: number;
  iceMonthlyTotalCostIdr: number;
  evMonthlyEnergyCostIdr: number;
  evMonthlyMaintenanceCostIdr: number;
  evMonthlyTotalCostIdr: number;
  monthlySavingsIdr: number;
  annualSavingsIdr: number;
  threeYearSavingsIdr: number;
  fiveYearSavingsIdr: number;
  savingsPercentage: number;
  annualCo2SavedKg: number;
  chargeCycleDays: number;
  comparableIceLabel: string;
}
