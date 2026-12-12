import type {
  ConsultationAnswers,
  ConsultationPath,
  ConsultationPathState,
  ConsultationSimulationResult,
  ConsultationStep,
  EvCatalogItem,
  IcePresetItem,
  VehicleCategory,
} from "./types";

export const PLN_HOME_TARIFF_PER_KWH = 1444.7;
export const SPKLU_TARIFF_PER_KWH = 2466;
export const PERTALITE_PRICE_PER_LITER = 10000;

export const FALLBACK_ICE_PRESETS: IcePresetItem[] = [
  {
    id: "ice-vario-125",
    name: "Honda Vario 125",
    category: "Motor",
    defaultKmPerLiter: 48,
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
    defaultKmPerLiter: 55,
    annualOilAndFilterIdr: 360000,
    annualSparkPlugIdr: 100000,
    annualPeriodicServiceIdr: 400000,
    annualTiresAndBrakesIdr: 300000,
    annualStnkTaxIdr: 280000,
  },
  {
    id: "ice-nmax-155",
    name: "Yamaha NMAX 155",
    category: "Motor",
    defaultKmPerLiter: 40,
    annualOilAndFilterIdr: 540000,
    annualSparkPlugIdr: 150000,
    annualPeriodicServiceIdr: 600000,
    annualTiresAndBrakesIdr: 480000,
    annualStnkTaxIdr: 480000,
  },
  {
    id: "ice-avanza-15",
    name: "Toyota Avanza 1.5 G",
    category: "Mobil",
    defaultKmPerLiter: 13.5,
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
    defaultKmPerLiter: 16.5,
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
    defaultKmPerLiter: 10.5,
    annualOilAndFilterIdr: 1850000,
    annualSparkPlugIdr: 600000,
    annualPeriodicServiceIdr: 2400000,
    annualTiresAndBrakesIdr: 1750000,
    annualStnkTaxIdr: 4800000,
  },
];

export const FALLBACK_EV_MODELS: EvCatalogItem[] = [
  {
    id: "ev-polytron-fox-r",
    brand: "Polytron",
    modelName: "Fox-R",
    category: "Motor",
    otrPriceIdr: 20500000,
    batteryKwh: 3.74,
    consumptionKwh100km: 2.9,
    wltpRangeKm: 130,
    motorPowerKw: 3.0,
    chargerType: "AC Portable 800W / Fast Charging",
    warrantyLabel: "Garansi seumur hidup (sewa baterai)",
    promoLabel: "Subsidi Rp 7 Jt",
    serviceCostPerKmIdr: 35,
    comparableIceName: "Honda Vario 125",
    comparableIcePriceIdr: 24500000,
  },
  {
    id: "ev-gesits-g1",
    brand: "Gesits",
    modelName: "G1 DLX",
    category: "Motor",
    otrPriceIdr: 28970000,
    batteryKwh: 2.88,
    consumptionKwh100km: 3.0,
    wltpRangeKm: 100,
    motorPowerKw: 5.0,
    chargerType: "Swap Baterai SPBKLU / AC 450W",
    warrantyLabel: "3 Tahun Baterai",
    promoLabel: "Siap Swap SPBKLU",
    serviceCostPerKmIdr: 35,
    comparableIceName: "Honda Vario 125",
    comparableIcePriceIdr: 24500000,
  },
  {
    id: "ev-united-t1800",
    brand: "United",
    modelName: "T1800",
    category: "Motor",
    otrPriceIdr: 30500000,
    batteryKwh: 1.68,
    consumptionKwh100km: 2.6,
    wltpRangeKm: 65,
    motorPowerKw: 1.8,
    chargerType: "AC Portable 450W",
    warrantyLabel: "3 Tahun Baterai Lithium",
    serviceCostPerKmIdr: 30,
    comparableIceName: "Honda BeAT 110",
    comparableIcePriceIdr: 19500000,
  },
  {
    id: "ev-alva-one",
    brand: "Alva",
    modelName: "One XP",
    category: "Motor",
    otrPriceIdr: 38500000,
    batteryKwh: 2.7,
    consumptionKwh100km: 3.1,
    wltpRangeKm: 90,
    motorPowerKw: 4.0,
    chargerType: "AC Home Charger 840W",
    warrantyLabel: "3 Tahun / 25.000 km",
    promoLabel: "Gratis Home Charger",
    serviceCostPerKmIdr: 40,
    comparableIceName: "Yamaha NMAX 155",
    comparableIcePriceIdr: 32500000,
  },
  {
    id: "ev-wuling-air-ev",
    brand: "Wuling",
    modelName: "Air ev Long Range",
    category: "Mobil",
    otrPriceIdr: 275000000,
    batteryKwh: 26.7,
    consumptionKwh100km: 9.2,
    wltpRangeKm: 300,
    motorPowerKw: 30.0,
    chargerType: "AC Type 2 (6.6 kW)",
    warrantyLabel: "Seumur Hidup Komponen Inti EV",
    promoLabel: "PPN DTP 1%",
    serviceCostPerKmIdr: 120,
    comparableIceName: "Honda Brio Satya 1.2",
    comparableIcePriceIdr: 198000000,
  },
  {
    id: "ev-wuling-binguo",
    brand: "Wuling",
    modelName: "BinguoEV 410 km",
    category: "Mobil",
    otrPriceIdr: 372000000,
    batteryKwh: 37.9,
    consumptionKwh100km: 11.4,
    wltpRangeKm: 410,
    motorPowerKw: 50.0,
    chargerType: "AC 7 kW / DC Fast Charging",
    warrantyLabel: "Seumur Hidup Komponen Inti EV",
    promoLabel: "Gratis Wallbox 7 kW",
    serviceCostPerKmIdr: 135,
    comparableIceName: "Toyota Avanza 1.5 G",
    comparableIcePriceIdr: 276000000,
  },
  {
    id: "ev-byd-atto-3",
    brand: "BYD",
    modelName: "Atto 3 Extended Range",
    category: "Mobil",
    otrPriceIdr: 515000000,
    batteryKwh: 60.48,
    consumptionKwh100km: 14.9,
    wltpRangeKm: 480,
    motorPowerKw: 150.0,
    chargerType: "AC Type 2 (7 kW) / DC CCS2 (88 kW)",
    warrantyLabel: "8 Tahun / 160.000 km Blade Battery",
    promoLabel: "Bebas Ganjil Genap",
    serviceCostPerKmIdr: 155,
    comparableIceName: "Toyota Kijang Innova 2.0",
    comparableIcePriceIdr: 430000000,
  },
  {
    id: "ev-hyundai-ioniq-5",
    brand: "Hyundai",
    modelName: "Ioniq 5 Long Range",
    category: "Mobil",
    otrPriceIdr: 785000000,
    batteryKwh: 72.6,
    consumptionKwh100km: 15.8,
    wltpRangeKm: 481,
    motorPowerKw: 160.0,
    chargerType: "AC Type 2 (11 kW) / Ultra Fast DC (220 kW)",
    warrantyLabel: "8 Tahun / 160.000 km",
    promoLabel: "PPN DTP 1%",
    serviceCostPerKmIdr: 175,
    comparableIceName: "Toyota Kijang Innova 2.0",
    comparableIcePriceIdr: 430000000,
  },
];

function parsePositiveNumber(raw: string, fallback: number): number {
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(",", ".");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export function inferCategoryFromIceName(name: string): VehicleCategory {
  const lower = name.toLowerCase();
  const carKeywords = ["avanza", "brio", "xpander", "innova", "mobil", "sedan", "suv", "mpv", "calya", "agya", "jazz", "hrv", "crv", "ertiga"];
  return carKeywords.some((kw) => lower.includes(kw)) ? "Mobil" : "Motor";
}

export const JALUR_B_STEPS: ConsultationStep[] = [
  {
    stepNumber: 1,
    key: "currentVehicle",
    question: "Halo! Saya asisten MobilitiQ. Kendaraan BBM apa yang Anda pakai sekarang?",
    options: () => [
      { label: "Honda Vario 125", value: "Honda Vario 125" },
      { label: "Honda Beat", value: "Honda Beat" },
      { label: "Yamaha NMAX", value: "Yamaha NMAX" },
      { label: "Toyota Avanza", value: "Toyota Avanza" },
      { label: "Honda Brio", value: "Honda Brio" },
      { label: "Mitsubishi Xpander", value: "Mitsubishi Xpander" },
    ],
    manualInputPlaceholder: "Atau ketik kendaraan lain (mis. Honda PCX 160)",
    manualInputType: "text",
    parseAnswer: (raw) => {
      const cleaned = raw.trim() || "Honda Vario 125";
      return {
        currentVehicle: cleaned,
        targetCategory: inferCategoryFromIceName(cleaned),
      };
    },
  },
  {
    stepNumber: 2,
    key: "dailyDistanceKm",
    question: "Berapa rata-rata jarak tempuh Anda setiap hari untuk aktivitas rutin?",
    options: () => [
      { label: "15 km / hari (< 20 km)", value: "15" },
      { label: "30 km / hari (Komuter dekat)", value: "30" },
      { label: "60 km / hari (Komuter aktif)", value: "60" },
      { label: "90 km / hari (> 70 km)", value: "90" },
    ],
    manualInputPlaceholder: "Masukkan jarak manual (contoh: 45)",
    manualInputType: "number",
    manualInputUnit: "km / hari",
    parseAnswer: (raw) => {
      const dist = Math.min(400, Math.max(5, parsePositiveNumber(raw, 40)));
      return { dailyDistanceKm: dist };
    },
  },
  {
    stepNumber: 3,
    key: "monthlyFuelSpendIdr",
    question: "Sekitar berapa total pengeluaran BBM Anda per bulan saat ini?",
    options: () => [
      { label: "Rp 200.000 / bln", value: "200000" },
      { label: "Rp 400.000 / bln", value: "400000" },
      { label: "Rp 800.000 / bln", value: "800000" },
      { label: "Rp 1.500.000 / bln", value: "1500000" },
    ],
    manualInputPlaceholder: "Masukkan nominal Rp/bulan (contoh: 450000)",
    manualInputType: "number",
    manualInputUnit: "Rp / bln",
    parseAnswer: (raw) => {
      const parsed = parsePositiveNumber(raw, 400000);
      const spend = parsed < 5000 ? parsed * 1000 : parsed;
      return { monthlyFuelSpendIdr: spend };
    },
  },
  {
    stepNumber: 4,
    key: "replacementBudgetIdr",
    question: "Berapa kisaran anggaran atau preferensi kendaraan listrik pengganti yang Anda pertimbangkan?",
    options: (answers) => {
      const isCar = answers.targetCategory === "Mobil";
      if (isCar) {
        return [
          { label: "Rp 275 jt (Mobil EV Compact)", value: "275000000" },
          { label: "Rp 380 jt (Mobil EV Hatchback)", value: "380000000" },
          { label: "Rp 525 jt (Mobil EV SUV)", value: "525000000" },
          { label: "> Rp 750 jt (Mobil EV Premium)", value: "800000000" },
        ];
      }
      return [
        { label: "Di bawah Rp 25 jt (Motor EV Hemat)", value: "24000000" },
        { label: "Rp 25 jt - Rp 32 jt (Motor EV Harian)", value: "31000000" },
        { label: "Rp 32 jt - Rp 45 jt (Motor EV Premium)", value: "42000000" },
        { label: "Ingin Naik Kelas ke Mobil EV (~Rp 280 jt)", value: "280000000" },
      ];
    },
    manualInputPlaceholder: "Masukkan anggaran dalam juta Rp (contoh: 30)",
    manualInputType: "number",
    manualInputUnit: "jt Rp",
    parseAnswer: (raw) => {
      const parsed = parsePositiveNumber(raw, 25000000);
      const budget = parsed < 5000 ? parsed * 1000000 : parsed;
      return {
        replacementBudgetIdr: budget,
        targetCategory: budget >= 150000000 ? "Mobil" : "Motor",
      };
    },
  },
];

export const JALUR_A_STEPS: ConsultationStep[] = [
  {
    stepNumber: 1,
    key: "targetCategory",
    question: "Halo! Saya asisten MobilitiQ. Jenis kendaraan listrik baru apa yang sedang Anda cari?",
    options: () => [
      { label: "Motor Listrik", value: "Motor" },
      { label: "Mobil Listrik", value: "Mobil" },
    ],
    manualInputPlaceholder: "Ketik Motor atau Mobil",
    manualInputType: "text",
    parseAnswer: (raw) => {
      const isMobil = raw.toLowerCase().includes("mobil");
      return { targetCategory: isMobil ? "Mobil" : "Motor" };
    },
  },
  {
    stepNumber: 2,
    key: "purchaseBudgetIdr",
    question: "Berapa rentang anggaran pembelian (OTR) yang Anda siapkan?",
    options: (answers) => {
      if (answers.targetCategory === "Mobil") {
        return [
          { label: "Di bawah Rp 300 jt", value: "285000000" },
          { label: "Rp 300 jt - Rp 420 jt", value: "390000000" },
          { label: "Rp 420 jt - Rp 550 jt", value: "530000000" },
          { label: "Rp 550 jt - Rp 800 jt", value: "800000000" },
        ];
      }
      return [
        { label: "Di bawah Rp 25 jt", value: "23000000" },
        { label: "Rp 25 jt - Rp 32 jt", value: "31000000" },
        { label: "Rp 32 jt - Rp 45 jt", value: "42000000" },
      ];
    },
    manualInputPlaceholder: "Masukkan anggaran dalam juta Rp (contoh: 28)",
    manualInputType: "number",
    manualInputUnit: "jt Rp",
    parseAnswer: (raw, answers) => {
      const fallback = answers.targetCategory === "Mobil" ? 300000000 : 25000000;
      const parsed = parsePositiveNumber(raw, fallback);
      const budget = parsed < 5000 ? parsed * 1000000 : parsed;
      return { purchaseBudgetIdr: budget };
    },
  },
  {
    stepNumber: 3,
    key: "dailyDistanceKm",
    question: "Berapa perkiraan jarak tempuh harian Anda?",
    options: () => [
      { label: "15 km / hari (< 20 km)", value: "15" },
      { label: "35 km / hari (20 - 50 km)", value: "35" },
      { label: "60 km / hari (50 - 80 km)", value: "60" },
      { label: "100 km / hari (> 80 km)", value: "100" },
    ],
    manualInputPlaceholder: "Masukkan jarak manual (contoh: 50)",
    manualInputType: "number",
    manualInputUnit: "km / hari",
    parseAnswer: (raw) => {
      const dist = Math.min(400, Math.max(5, parsePositiveNumber(raw, 40)));
      return { dailyDistanceKm: dist };
    },
  },
  {
    stepNumber: 4,
    key: "chargingPreference",
    question: "Bagaimana rencana pengisian daya dan kebutuhan penggunaan utama Anda?",
    options: () => [
      { label: "Charge di Rumah (PLN 1.300 VA+)", value: "Charge di Rumah (PLN)" },
      { label: "SPKLU / Swap Baterai Publik", value: "SPKLU / Swap Baterai Publik" },
      { label: "Kombinasi Rumah & SPKLU", value: "Kombinasi Rumah & SPKLU" },
      { label: "Mobilitas Harian Intensif (Komuter)", value: "Mobilitas Harian Intensif (Komuter)" },
    ],
    manualInputPlaceholder: "Atau tulis preferensi charging Anda",
    manualInputType: "text",
    parseAnswer: (raw) => ({
      chargingPreference: raw.trim() || "Charge di Rumah (PLN)",
    }),
  },
];

export function getStepsForPath(path: ConsultationPath): ConsultationStep[] {
  return path === "jalur-a" ? JALUR_A_STEPS : JALUR_B_STEPS;
}

export function createInitialPathState(path: ConsultationPath): ConsultationPathState {
  const steps = getStepsForPath(path);
  return {
    stepIndex: 0,
    completed: false,
    messages: [
      {
        id: `${path}-bot-1`,
        sender: "bot",
        text: steps[0].question,
        stepNumber: 1,
      },
    ],
    answers: {},
  };
}

export function formatCompactOtr(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "Rp 0";
  const jutaan = value / 1_000_000;
  const formatted = jutaan.toLocaleString("id-ID", {
    minimumFractionDigits: jutaan % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `Rp ${formatted} jt`;
}

export function calculateConsultationRecommendation(
  path: ConsultationPath,
  answers: ConsultationAnswers,
  evCatalog: EvCatalogItem[],
  icePresets: IcePresetItem[]
): ConsultationSimulationResult {
  const catalog = evCatalog.length > 0 ? evCatalog : FALLBACK_EV_MODELS;
  const presets = icePresets.length > 0 ? icePresets : FALLBACK_ICE_PRESETS;

  const dailyDistanceKm = Math.max(5, Number(answers.dailyDistanceKm || 60));

  let category: VehicleCategory = answers.targetCategory || "Motor";
  if (path === "jalur-b" && !answers.targetCategory && answers.currentVehicle) {
    category = inferCategoryFromIceName(answers.currentVehicle);
  }

  const targetBudgetIdr =
    path === "jalur-a"
      ? Number(answers.purchaseBudgetIdr || (category === "Mobil" ? 300000000 : 25000000))
      : Number(answers.replacementBudgetIdr || (category === "Mobil" ? 380000000 : 25000000));

  const categoryPool = catalog.filter((m) => m.category === category);
  const candidates = categoryPool.length > 0 ? categoryPool : catalog;

  // Score models by budget fit + daily range safety
  const scored = [...candidates]
    .map((ev) => {
      const withinBudget = ev.otrPriceIdr <= targetBudgetIdr;
      const rangeOk = ev.wltpRangeKm >= dailyDistanceKm * 1.2;
      const priceDiff = Math.abs(ev.otrPriceIdr - targetBudgetIdr);
      const score =
        (withinBudget ? 100 : -Math.min(80, Math.round((ev.otrPriceIdr - targetBudgetIdr) / 1000000))) +
        (rangeOk ? 40 : -30) -
        priceDiff / 100_000_000;
      return { ev, score, withinBudget, rangeOk };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  const recommendedEv = best.ev;
  const alternativeEvs = scored
    .slice(1)
    .map((item) => item.ev)
    .slice(0, 3);

  // ICE baseline calculation
  const matchedIce =
    (answers.currentVehicle
      ? presets.find((p) => {
          const left = p.name.toLowerCase();
          const right = answers.currentVehicle!.toLowerCase();
          return left.includes(right) || right.includes(left.split(" ")[1] || left);
        })
      : undefined) ||
    presets.find((p) => p.category === category) ||
    presets[0];

  const monthlyKm = dailyDistanceKm * 30;
  const annualKm = dailyDistanceKm * 365;

  const calculatedIceMonthlyFuel = Math.round(
    (monthlyKm / Math.max(1, matchedIce.defaultKmPerLiter)) * PERTALITE_PRICE_PER_LITER
  );
  const iceMonthlyEnergyCostIdr =
    path === "jalur-b" && answers.monthlyFuelSpendIdr
      ? Math.round(answers.monthlyFuelSpendIdr)
      : calculatedIceMonthlyFuel;

  const usageScale = Math.max(0.4, annualKm / 14600);
  const iceAnnualMaint =
    Math.round(matchedIce.annualOilAndFilterIdr * usageScale) +
    Math.round(matchedIce.annualSparkPlugIdr * usageScale) +
    Math.round(matchedIce.annualPeriodicServiceIdr * usageScale) +
    Math.round(matchedIce.annualTiresAndBrakesIdr * usageScale) +
    matchedIce.annualStnkTaxIdr;
  const iceMonthlyMaintenanceCostIdr = Math.round(iceAnnualMaint / 12);
  const iceMonthlyTotalCostIdr = iceMonthlyEnergyCostIdr + iceMonthlyMaintenanceCostIdr;

  // EV cost calculation based on charging preference
  const chargingPref = (answers.chargingPreference || "").toLowerCase();
  const homeShare = chargingPref.includes("spklu")
    ? 0.25
    : chargingPref.includes("kombinasi")
    ? 0.7
    : 0.9;
  const blendedTariffPerKwh =
    homeShare * PLN_HOME_TARIFF_PER_KWH + (1 - homeShare) * SPKLU_TARIFF_PER_KWH;

  const evMonthlyKwh = (monthlyKm * recommendedEv.consumptionKwh100km) / 100;
  const evMonthlyEnergyCostIdr = Math.round(evMonthlyKwh * blendedTariffPerKwh);

  const evServicePerKm = recommendedEv.serviceCostPerKmIdr ?? (category === "Motor" ? 35 : 130);
  const evMonthlyStnk = Math.round((category === "Motor" ? 50000 : 300000) / 12);
  const evMonthlyMaintenanceCostIdr = Math.round(monthlyKm * evServicePerKm * 0.45) + evMonthlyStnk;
  const evMonthlyTotalCostIdr = evMonthlyEnergyCostIdr + evMonthlyMaintenanceCostIdr;

  const monthlySavingsIdr = Math.max(0, iceMonthlyTotalCostIdr - evMonthlyTotalCostIdr);
  const annualSavingsIdr = monthlySavingsIdr * 12;
  const threeYearSavingsIdr = annualSavingsIdr * 3;
  const fiveYearSavingsIdr = annualSavingsIdr * 5;
  const savingsPercentage =
    iceMonthlyTotalCostIdr > 0
      ? Math.max(0, Math.min(95, Math.round((monthlySavingsIdr / iceMonthlyTotalCostIdr) * 100)))
      : 0;

  // CO2 factor: ~2.31 kg CO2/liter petrol vs ~0.78 kg CO2/kWh grid
  const annualIceLiters = annualKm / Math.max(1, matchedIce.defaultKmPerLiter);
  const annualEvKwh = (annualKm * recommendedEv.consumptionKwh100km) / 100;
  const annualCo2SavedKg = Math.max(0, Math.round(annualIceLiters * 2.31 - annualEvKwh * 0.78));

  const isWithinBudget = recommendedEv.otrPriceIdr <= targetBudgetIdr;
  const budgetFitLabel = isWithinBudget
    ? "Sesuai Anggaran"
    : `Selisih +${formatCompactOtr(recommendedEv.otrPriceIdr - targetBudgetIdr)}`;

  const chargeCycleDays = Math.max(
    1,
    Math.floor((recommendedEv.wltpRangeKm * 0.8) / dailyDistanceKm)
  );

  const suitabilityLabel =
    isWithinBudget && best.rangeOk
      ? "Sangat Cocok"
      : isWithinBudget || best.rangeOk
      ? "Cocok"
      : "Perlu Penyesuaian";

  const suitabilityReason =
    isWithinBudget && best.rangeOk
      ? `Jarak tempuh ${recommendedEv.wltpRangeKm} km cukup untuk ${chargeCycleDays} hari pemakaian rutin (${dailyDistanceKm} km/hari) dan harga OTR masuk dalam anggaran Anda.`
      : !isWithinBudget
      ? `Unit ini paling mendekati kebutuhan jarak ${dailyDistanceKm} km/hari Anda, dengan estimasi penghematan operasional Rp ${monthlySavingsIdr.toLocaleString("id-ID")}/bulan untuk menutup selisih OTR.`
      : `Harga OTR sesuai anggaran Anda; disarankan pengisian daya rutin setiap hari karena rute harian (${dailyDistanceKm} km) mendekati jarak tempuh unit.`;

  return {
    recommendedEv,
    alternativeEvs,
    category,
    dailyDistanceKm,
    targetBudgetIdr,
    budgetFitLabel,
    isWithinBudget,
    suitabilityLabel,
    suitabilityReason,
    iceMonthlyEnergyCostIdr,
    iceMonthlyMaintenanceCostIdr,
    iceMonthlyTotalCostIdr,
    evMonthlyEnergyCostIdr,
    evMonthlyMaintenanceCostIdr,
    evMonthlyTotalCostIdr,
    monthlySavingsIdr,
    annualSavingsIdr,
    threeYearSavingsIdr,
    fiveYearSavingsIdr,
    savingsPercentage,
    annualCo2SavedKg,
    chargeCycleDays,
    comparableIceLabel:
      path === "jalur-b" && answers.currentVehicle
        ? answers.currentVehicle
        : recommendedEv.comparableIceName || matchedIce.name,
  };
}
