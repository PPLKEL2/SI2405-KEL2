import type {
  BatteryDegradationModelPreset,
  BatteryReplacementPricePreset,
  VehicleCategory,
} from "../types/domain.js";

export interface IceVehiclePreset {
  id: string;
  name: string;
  category: VehicleCategory;
  otrPriceIdr: number;
  defaultKmPerLiter: number;
  defaultFuelCode: string;
  annualOilAndFilterIdr: number;
  annualSparkPlugIdr: number;
  annualPeriodicServiceIdr: number;
  annualTiresAndBrakesIdr: number;
  annualStnkTaxIdr: number;
}

export const ICE_VEHICLE_PRESETS: IceVehiclePreset[] = [
  {
    id: "ice-vario-125",
    name: "Honda Vario 125",
    category: "Motor",
    otrPriceIdr: 24500000,
    defaultKmPerLiter: 48,
    defaultFuelCode: "BBM_PERTALITE_RON90",
    annualOilAndFilterIdr: 420000,
    annualSparkPlugIdr: 120000,
    annualPeriodicServiceIdr: 480000,
    annualTiresAndBrakesIdr: 360000,
    annualStnkTaxIdr: 350000,
  },
  {
    id: "ice-beat-110",
    name: "Honda BeAT 110",
    category: "Motor",
    otrPriceIdr: 19500000,
    defaultKmPerLiter: 55,
    defaultFuelCode: "BBM_PERTALITE_RON90",
    annualOilAndFilterIdr: 360000,
    annualSparkPlugIdr: 100000,
    annualPeriodicServiceIdr: 400000,
    annualTiresAndBrakesIdr: 300000,
    annualStnkTaxIdr: 280000,
  },
  {
    id: "ice-scoopy-110",
    name: "Honda Scoopy 110",
    category: "Motor",
    otrPriceIdr: 22800000,
    defaultKmPerLiter: 52,
    defaultFuelCode: "BBM_PERTALITE_RON90",
    annualOilAndFilterIdr: 380000,
    annualSparkPlugIdr: 110000,
    annualPeriodicServiceIdr: 420000,
    annualTiresAndBrakesIdr: 320000,
    annualStnkTaxIdr: 320000,
  },
  {
    id: "ice-aerox-155",
    name: "Yamaha Aerox 155",
    category: "Motor",
    otrPriceIdr: 28500000,
    defaultKmPerLiter: 41,
    defaultFuelCode: "BBM_PERTAMAX_RON92",
    annualOilAndFilterIdr: 500000,
    annualSparkPlugIdr: 140000,
    annualPeriodicServiceIdr: 560000,
    annualTiresAndBrakesIdr: 450000,
    annualStnkTaxIdr: 430000,
  },
  {
    id: "ice-nmax-155",
    name: "Yamaha NMAX 155",
    category: "Motor",
    otrPriceIdr: 32500000,
    defaultKmPerLiter: 40,
    defaultFuelCode: "BBM_PERTAMAX_RON92",
    annualOilAndFilterIdr: 540000,
    annualSparkPlugIdr: 150000,
    annualPeriodicServiceIdr: 600000,
    annualTiresAndBrakesIdr: 480000,
    annualStnkTaxIdr: 480000,
  },
  {
    id: "ice-pcx-160",
    name: "Honda PCX 160",
    category: "Motor",
    otrPriceIdr: 33750000,
    defaultKmPerLiter: 42,
    defaultFuelCode: "BBM_PERTAMAX_RON92",
    annualOilAndFilterIdr: 550000,
    annualSparkPlugIdr: 150000,
    annualPeriodicServiceIdr: 620000,
    annualTiresAndBrakesIdr: 490000,
    annualStnkTaxIdr: 500000,
  },
  {
    id: "ice-avanza-15",
    name: "Toyota Avanza 1.5 G",
    category: "Mobil",
    otrPriceIdr: 276000000,
    defaultKmPerLiter: 13.5,
    defaultFuelCode: "BBM_PERTALITE_RON90",
    annualOilAndFilterIdr: 1400000,
    annualSparkPlugIdr: 450000,
    annualPeriodicServiceIdr: 1850000,
    annualTiresAndBrakesIdr: 1300000,
    annualStnkTaxIdr: 3400000,
  },
  {
    id: "ice-brio-12",
    name: "Honda Brio Satya 1.2",
    category: "Mobil",
    otrPriceIdr: 198000000,
    defaultKmPerLiter: 16.5,
    defaultFuelCode: "BBM_PERTALITE_RON90",
    annualOilAndFilterIdr: 1200000,
    annualSparkPlugIdr: 400000,
    annualPeriodicServiceIdr: 1500000,
    annualTiresAndBrakesIdr: 1100000,
    annualStnkTaxIdr: 2600000,
  },
  {
    id: "ice-innova-20",
    name: "Toyota Kijang Innova 2.0",
    category: "Mobil",
    otrPriceIdr: 430000000,
    defaultKmPerLiter: 10.5,
    defaultFuelCode: "BBM_PERTAMAX_RON92",
    annualOilAndFilterIdr: 1850000,
    annualSparkPlugIdr: 600000,
    annualPeriodicServiceIdr: 2400000,
    annualTiresAndBrakesIdr: 1750000,
    annualStnkTaxIdr: 4800000,
  },
];

export interface OriginLocationPreset {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface EvMaintenancePreset {
  id: string;
  name: string;
  category: VehicleCategory;
  annualPeriodicServiceIdr: number;
  annualTiresAndBrakesIdr: number;
  annualBatteryInspectionIdr: number;
  annualStnkTaxIdr: number;
}

export const EV_MAINTENANCE_PRESETS: EvMaintenancePreset[] = [
  {
    id: "ev-maint-motor-default",
    name: "Motor Listrik (Preset Estimasi: Fox-R / Cervo)",
    category: "Motor",
    annualPeriodicServiceIdr: 150000,
    annualTiresAndBrakesIdr: 200000,
    annualBatteryInspectionIdr: 100000,
    annualStnkTaxIdr: 50000,
  },
  {
    id: "ev-maint-mobil-default",
    name: "Mobil Listrik (Preset Estimasi: Air EV / Ioniq 5)",
    category: "Mobil",
    annualPeriodicServiceIdr: 650000,
    annualTiresAndBrakesIdr: 850000,
    annualBatteryInspectionIdr: 350000,
    annualStnkTaxIdr: 450000,
  },
];

export const ORIGIN_LOCATION_PRESETS: OriginLocationPreset[] = [
  {
    id: "orig-jkt-bundaran-hi",
    name: "Bundaran HI, Jakarta Pusat",
    city: "Jakarta",
    latitude: -6.1944,
    longitude: 106.8229,
  },
  {
    id: "orig-jkt-blok-m",
    name: "Terminal Blok M, Jakarta Selatan",
    city: "Jakarta",
    latitude: -6.2442,
    longitude: 106.8006,
  },
  {
    id: "orig-bdg-gedung-sate",
    name: "Gedung Sate, Bandung",
    city: "Bandung",
    latitude: -6.9025,
    longitude: 107.6188,
  },
  {
    id: "orig-sby-tunjungan",
    name: "Tunjungan Plaza, Surabaya",
    city: "Surabaya",
    latitude: -7.2625,
    longitude: 112.7389,
  },
];

// PBI 17 (KEL2-81 / KEL2-160): Model Parameter Degradasi Baterai EV
export const BATTERY_DEGRADATION_MODELS: BatteryDegradationModelPreset[] = [
  {
    id: "lfp_standard",
    name: "LFP Standar — Pemakaian Harian Normal (1,5%/tahun)",
    chemistry: "LFP (Lithium Iron Phosphate)",
    annualDegradationRatePct: 1.5,
    warrantyThresholdSohPct: 70,
    usageProfile: "Kombinasi Home Charging AC & sesekali SPKLU DC",
    description:
      "Model degradasi baterai LFP standar dengan ketahanan siklus tinggi dan rata-rata penurunan kapasitas ~1,5% per tahun.",
  },
  {
    id: "nmc_standard",
    name: "NMC Standar — Pemakaian Harian Normal (2,0%/tahun)",
    chemistry: "NMC (Nickel Manganese Cobalt)",
    annualDegradationRatePct: 2.0,
    warrantyThresholdSohPct: 70,
    usageProfile: "Kombinasi pengisian rutin perkotaan & perjalanan antarkota",
    description:
      "Model degradasi baterai NMC berdensitas energi tinggi dengan rata-rata penurunan kapasitas ~2,0% per tahun.",
  },
  {
    id: "fast_charging_intensive",
    name: "Intensif — Dominan DC Fast Charging & Suhu Tinggi (3,0%/tahun)",
    chemistry: "LFP / NMC (beban termal & arus tinggi)",
    annualDegradationRatePct: 3.0,
    warrantyThresholdSohPct: 70,
    usageProfile: "Mobilitas tinggi dengan pengisian cepat DC secara rutin di iklim tropis",
    description:
      "Model degradasi pada penggunaan intensif dan frekuensi DC Fast Charging tinggi dengan laju penurunan ~3,0% per tahun.",
  },
  {
    id: "eco_home_charging",
    name: "Konservatif — Dominan AC Home Charging 20%–80% (1,0%/tahun)",
    chemistry: "LFP / NMC (manajemen SoC optimal)",
    annualDegradationRatePct: 1.0,
    warrantyThresholdSohPct: 70,
    usageProfile: "Pengisian lambat AC di rumah dengan batas SoC terjaga 20%–80%",
    description:
      "Model degradasi konservatif untuk perawatan baterai optimal dengan laju penurunan rata-rata ~1,0% per tahun.",
  },
];

// PBI 18 (KEL2-80 / KEL2-165): Parameter Harga Penggantian Baterai EV
export const BATTERY_REPLACEMENT_PRICE_PRESETS: BatteryReplacementPricePreset[] = [
  {
    id: "lfp_car_standard",
    name: "Baterai Mobil EV — LFP Standar (Rp 2.200.000/kWh)",
    chemistry: "LFP (Lithium Iron Phosphate)",
    vehicleCategory: "Mobil",
    pricePerKwhIdr: 2200000,
    installationFeeIdr: 3500000,
    unitLabel: "Rp/kWh",
    referencePeriod: "Acuan Harga Pasar Semester I 2026",
    warrantyYears: 8,
    estimatedLifespanYears: 10,
    description:
      "Estimasi penggantian pack baterai LFP untuk mobil listrik penumpang (seperti Wuling Air ev, BinguoEV, BYD Atto 3) termasuk jasa kalibrasi BMS dan instalasi.",
  },
  {
    id: "nmc_car_performance",
    name: "Baterai Mobil EV — NMC High Density (Rp 2.850.000/kWh)",
    chemistry: "NMC (Nickel Manganese Cobalt)",
    vehicleCategory: "Mobil",
    pricePerKwhIdr: 2850000,
    installationFeeIdr: 4500000,
    unitLabel: "Rp/kWh",
    referencePeriod: "Acuan Harga Pasar Semester I 2026",
    warrantyYears: 8,
    estimatedLifespanYears: 9,
    description:
      "Estimasi penggantian modul/pack baterai NMC berdensitas energi tinggi untuk SUV/Sedan listrik jarak jauh (seperti Hyundai Ioniq 5/6) beserta pendingin termal.",
  },
  {
    id: "lfp_motorcycle_pack",
    name: "Baterai Motor Listrik — LFP / Swappable Pack (Rp 2.400.000/kWh)",
    chemistry: "LFP / Li-Ion 72V Pack",
    vehicleCategory: "Motor",
    pricePerKwhIdr: 2400000,
    installationFeeIdr: 500000,
    unitLabel: "Rp/kWh",
    referencePeriod: "Acuan Harga Pasar Semester I 2026",
    warrantyYears: 3,
    estimatedLifespanYears: 5,
    description:
      "Estimasi penggantian unit baterai motor listrik roda dua (1,5 – 4,5 kWh) termasuk pemeriksaan konektor daya dan kontroler.",
  },
  {
    id: "remanufactured_modular",
    name: "Rekondisi / Modular Cell Refurbished Resmi (Rp 1.650.000/kWh)",
    chemistry: "LFP / NMC Certified Refurbished",
    vehicleCategory: "Semua",
    pricePerKwhIdr: 1650000,
    installationFeeIdr: 2500000,
    unitLabel: "Rp/kWh",
    referencePeriod: "Acuan Harga Pasar Semester I 2026",
    warrantyYears: 4,
    estimatedLifespanYears: 6,
    description:
      "Estimasi penggantian menggunakan modul sel baterai rekondisi tersertifikasi (remanufactured pack) dengan biaya lebih ekonomis.",
  },
];




// PBI 16: Parameter simulasi pembiayaan pembelian EV
export const FINANCING_TENOR_OPTIONS_MONTHS = [12, 24, 36, 48, 60] as const;
export const FINANCING_DEFAULT_INTEREST_RATE_PCT = 7;
export const FINANCING_MAX_INTEREST_RATE_PCT = 30;
export const FINANCING_MIN_VEHICLE_PRICE_IDR = 1_000_000;
export const FINANCING_MAX_VEHICLE_PRICE_IDR = 5_000_000_000;
