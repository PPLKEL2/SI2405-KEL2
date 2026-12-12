import type {
  TcoCalculationInput,
  TcoCalculationResult,
  TcoComponentBreakdown,
  TcoYearlyPoint,
} from "../types/domain.js";

const DAYS_PER_YEAR = 365;
export const MIN_OWNERSHIP_YEARS = 1;
export const MAX_OWNERSHIP_YEARS = 15;
export const MAX_VEHICLE_PRICE_IDR = 50_000_000_000;
export const MAX_ANNUAL_OP_COST_IDR = 5_000_000_000;
export const MAX_ENERGY_TARIFF_IDR = 1_000_000;
export const MAX_MONTHLY_RENTAL_IDR = 50_000_000;

export function calculateTco(input: Partial<TcoCalculationInput>): {
  ok: boolean;
  data?: TcoCalculationResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const ownershipYears = Number(input.ownershipYears);
  const dailyDistanceKm = Number(input.dailyDistanceKm);

  const icePurchasePriceIdr = Number(input.icePurchasePriceIdr);
  const iceKmPerLiter = Number(input.iceKmPerLiter);
  const fuelPricePerLiter = Number(input.fuelPricePerLiter);
  const iceAnnualMaintenanceIdr = Number(input.iceAnnualMaintenanceIdr ?? 0);
  const iceAnnualTaxIdr = Number(input.iceAnnualTaxIdr ?? 0);

  const evPurchasePriceIdr = Number(input.evPurchasePriceIdr);
  const rawIncentiveDiscount = Number(input.evIncentiveDiscountIdr ?? 0);
  const evConsumptionKwh100km = Number(input.evConsumptionKwh100km);
  const homeTariffPerKwh = Number(input.homeTariffPerKwh);
  const spkluTariffPerKwh = Number(input.spkluTariffPerKwh);
  const homeChargingPercentage = Number(input.homeChargingPercentage ?? 80);
  const evAnnualMaintenanceIdr = Number(input.evAnnualMaintenanceIdr ?? 0);
  const evAnnualTaxIdr = Number(input.evAnnualTaxIdr ?? 0);
  const evBatteryScheme: "BUYOUT" | "RENTAL" =
    input.evBatteryScheme === "RENTAL" ? "RENTAL" : "BUYOUT";
  const evBatteryMonthlyRentalIdr = Number(input.evBatteryMonthlyRentalIdr ?? 0);
  const evBatteryReplacementCostIdr = Number(input.evBatteryReplacementCostIdr ?? 0);

  // Validasi Periode Kepemilikan (KEL2-179)
  if (
    !Number.isFinite(ownershipYears) ||
    !Number.isInteger(ownershipYears) ||
    ownershipYears < MIN_OWNERSHIP_YEARS ||
    ownershipYears > MAX_OWNERSHIP_YEARS
  ) {
    errors.ownershipYears = `Periode kepemilikan harus berupa bilangan bulat antara ${MIN_OWNERSHIP_YEARS} hingga ${MAX_OWNERSHIP_YEARS} tahun.`;
  }

  if (!Number.isFinite(dailyDistanceKm) || dailyDistanceKm <= 0 || dailyDistanceKm > 2000) {
    errors.dailyDistanceKm = "Jarak tempuh harian harus antara 1 hingga 2.000 km/hari.";
  }

  if (
    !Number.isFinite(icePurchasePriceIdr) ||
    icePurchasePriceIdr <= 0 ||
    icePurchasePriceIdr > MAX_VEHICLE_PRICE_IDR
  ) {
    errors.icePurchasePriceIdr = "Harga beli kendaraan BBM harus antara Rp 1 hingga Rp 50 Miliar.";
  }

  if (!Number.isFinite(iceKmPerLiter) || iceKmPerLiter <= 0 || iceKmPerLiter > 200) {
    errors.iceKmPerLiter = "Efisiensi BBM (km/liter) harus bernilai positif yang masuk akal.";
  }

  if (
    !Number.isFinite(fuelPricePerLiter) ||
    fuelPricePerLiter <= 0 ||
    fuelPricePerLiter > MAX_ENERGY_TARIFF_IDR
  ) {
    errors.fuelPricePerLiter = "Harga BBM per liter harus antara Rp 1 hingga Rp 1.000.000.";
  }

  if (
    !Number.isFinite(iceAnnualMaintenanceIdr) ||
    iceAnnualMaintenanceIdr < 0 ||
    iceAnnualMaintenanceIdr > MAX_ANNUAL_OP_COST_IDR
  ) {
    errors.iceAnnualMaintenanceIdr =
      "Biaya perawatan tahunan BBM harus antara Rp 0 hingga Rp 5 Miliar.";
  }

  if (
    !Number.isFinite(iceAnnualTaxIdr) ||
    iceAnnualTaxIdr < 0 ||
    iceAnnualTaxIdr > MAX_ANNUAL_OP_COST_IDR
  ) {
    errors.iceAnnualTaxIdr = "Pajak tahunan kendaraan BBM harus antara Rp 0 hingga Rp 5 Miliar.";
  }

  if (
    !Number.isFinite(evPurchasePriceIdr) ||
    evPurchasePriceIdr <= 0 ||
    evPurchasePriceIdr > MAX_VEHICLE_PRICE_IDR
  ) {
    errors.evPurchasePriceIdr = "Harga beli kendaraan EV harus antara Rp 1 hingga Rp 50 Miliar.";
  }

  if (
    !Number.isFinite(rawIncentiveDiscount) ||
    rawIncentiveDiscount < 0 ||
    rawIncentiveDiscount > MAX_VEHICLE_PRICE_IDR
  ) {
    errors.evIncentiveDiscountIdr = "Potongan insentif/subsidi EV tidak valid.";
  }

  if (
    !Number.isFinite(evConsumptionKwh100km) ||
    evConsumptionKwh100km <= 0 ||
    evConsumptionKwh100km > 100
  ) {
    errors.evConsumptionKwh100km =
      "Konsumsi energi EV (kWh/100 km) harus bernilai positif yang masuk akal.";
  }

  if (
    !Number.isFinite(homeTariffPerKwh) ||
    homeTariffPerKwh <= 0 ||
    homeTariffPerKwh > MAX_ENERGY_TARIFF_IDR
  ) {
    errors.homeTariffPerKwh = "Tarif listrik PLN rumah harus antara Rp 1 hingga Rp 1.000.000/kWh.";
  }

  if (
    !Number.isFinite(spkluTariffPerKwh) ||
    spkluTariffPerKwh <= 0 ||
    spkluTariffPerKwh > MAX_ENERGY_TARIFF_IDR
  ) {
    errors.spkluTariffPerKwh = "Tarif pengisian SPKLU harus antara Rp 1 hingga Rp 1.000.000/kWh.";
  }

  if (
    !Number.isFinite(homeChargingPercentage) ||
    homeChargingPercentage < 0 ||
    homeChargingPercentage > 100
  ) {
    errors.homeChargingPercentage = "Porsi charging di rumah harus berada pada rentang 0% – 100%.";
  }

  if (
    !Number.isFinite(evAnnualMaintenanceIdr) ||
    evAnnualMaintenanceIdr < 0 ||
    evAnnualMaintenanceIdr > MAX_ANNUAL_OP_COST_IDR
  ) {
    errors.evAnnualMaintenanceIdr =
      "Biaya perawatan tahunan EV harus antara Rp 0 hingga Rp 5 Miliar.";
  }

  if (
    !Number.isFinite(evAnnualTaxIdr) ||
    evAnnualTaxIdr < 0 ||
    evAnnualTaxIdr > MAX_ANNUAL_OP_COST_IDR
  ) {
    errors.evAnnualTaxIdr = "Pajak tahunan kendaraan EV harus antara Rp 0 hingga Rp 5 Miliar.";
  }

  if (
    !Number.isFinite(evBatteryMonthlyRentalIdr) ||
    evBatteryMonthlyRentalIdr < 0 ||
    evBatteryMonthlyRentalIdr > MAX_MONTHLY_RENTAL_IDR
  ) {
    errors.evBatteryMonthlyRentalIdr =
      "Biaya sewa baterai per bulan harus antara Rp 0 hingga Rp 50 Juta.";
  }

  if (
    !Number.isFinite(evBatteryReplacementCostIdr) ||
    evBatteryReplacementCostIdr < 0 ||
    evBatteryReplacementCostIdr > MAX_VEHICLE_PRICE_IDR
  ) {
    errors.evBatteryReplacementCostIdr =
      "Estimasi biaya penggantian baterai harus antara Rp 0 hingga Rp 50 Miliar.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  // KEL2-181: Hitung Total Biaya Kepemilikan (TCO) BBM & EV
  const annualDistanceKm = dailyDistanceKm * DAYS_PER_YEAR;
  const totalDistanceKm = annualDistanceKm * ownershipYears;

  // --- Opsi 1: Kendaraan BBM (ICE) ---
  const icePurchase = Math.round(icePurchasePriceIdr);
  const iceAnnualLiters = annualDistanceKm / iceKmPerLiter;
  const iceAnnualEnergyCostIdr = Math.round(iceAnnualLiters * fuelPricePerLiter);
  const iceTotalEnergyCostIdr = iceAnnualEnergyCostIdr * ownershipYears;
  const iceAnnualMaint = Math.round(iceAnnualMaintenanceIdr);
  const iceTotalMaintenanceIdr = iceAnnualMaint * ownershipYears;
  const iceAnnualTax = Math.round(iceAnnualTaxIdr);
  const iceTotalTaxIdr = iceAnnualTax * ownershipYears;

  const iceAnnualOperationalIdr = iceAnnualEnergyCostIdr + iceAnnualMaint + iceAnnualTax;
  const iceTotalOperationalIdr = iceTotalEnergyCostIdr + iceTotalMaintenanceIdr + iceTotalTaxIdr;
  const iceTotalCostIdr = icePurchase + iceTotalOperationalIdr;

  // --- Opsi 2: Kendaraan Listrik (EV) ---
  const evGrossPurchase = Math.round(evPurchasePriceIdr);
  const evIncentiveDiscountIdr = Math.min(evGrossPurchase, Math.round(rawIncentiveDiscount));
  const evNetPurchasePriceIdr = Math.max(0, evGrossPurchase - evIncentiveDiscountIdr);

  const homeRatio = homeChargingPercentage / 100;
  const spkluRatio = 1 - homeRatio;
  const blendedTariffPerKwh =
    Math.round((homeTariffPerKwh * homeRatio + spkluTariffPerKwh * spkluRatio) * 100) / 100;

  const evAnnualKwh = (annualDistanceKm * evConsumptionKwh100km) / 100;
  const evAnnualEnergyCostIdr = Math.round(evAnnualKwh * blendedTariffPerKwh);
  const evTotalEnergyCostIdr = evAnnualEnergyCostIdr * ownershipYears;
  const evAnnualMaint = Math.round(evAnnualMaintenanceIdr);
  const evTotalMaintenanceIdr = evAnnualMaint * ownershipYears;
  const evAnnualTax = Math.round(evAnnualTaxIdr);
  const evTotalTaxIdr = evAnnualTax * ownershipYears;

  const batteryMonthlyRentalIdr =
    evBatteryScheme === "RENTAL" ? Math.round(evBatteryMonthlyRentalIdr) : 0;
  const evAnnualBatteryCostIdr =
    evBatteryScheme === "RENTAL" ? batteryMonthlyRentalIdr * 12 : 0;
  const evOneTimeBatteryReplacementIdr =
    evBatteryScheme === "BUYOUT" ? Math.round(evBatteryReplacementCostIdr) : 0;
  const evTotalBatteryCostIdr =
    evBatteryScheme === "RENTAL"
      ? evAnnualBatteryCostIdr * ownershipYears
      : evOneTimeBatteryReplacementIdr;

  const evAnnualOperationalIdr =
    evAnnualEnergyCostIdr + evAnnualMaint + evAnnualTax + evAnnualBatteryCostIdr;
  const evTotalOperationalIdr =
    evTotalEnergyCostIdr + evTotalMaintenanceIdr + evTotalTaxIdr + evTotalBatteryCostIdr;
  const evTotalCostIdr = evNetPurchasePriceIdr + evTotalOperationalIdr;

  // --- Analisis Selisih & Break-Even (KEL2-183) ---
  const totalDifferenceIdr = iceTotalCostIdr - evTotalCostIdr;
  const absoluteDifferenceIdr = Math.abs(totalDifferenceIdr);
  const moreEconomicalOption: "EV" | "ICE" | "EQUAL" =
    totalDifferenceIdr > 0 ? "EV" : totalDifferenceIdr < 0 ? "ICE" : "EQUAL";

  const baseForPct =
    moreEconomicalOption === "EV"
      ? iceTotalCostIdr
      : moreEconomicalOption === "ICE"
      ? evTotalCostIdr
      : iceTotalCostIdr;
  const savingsPercentage =
    baseForPct > 0 ? Math.round((absoluteDifferenceIdr / baseForPct) * 1000) / 10 : 0;

  const annualOperationalSavingsIdr = iceAnnualOperationalIdr - evAnnualOperationalIdr;
  const monthlyOperationalSavingsIdr = Math.round(annualOperationalSavingsIdr / 12);
  const initialPriceGapIdr = evNetPurchasePriceIdr - icePurchase;

  let breakEvenMonths: number | null = null;
  let breakEvenYear: number | null = null;
  if (initialPriceGapIdr <= 0 && annualOperationalSavingsIdr >= 0) {
    breakEvenMonths = 0;
    breakEvenYear = 0;
  } else if (initialPriceGapIdr > 0 && annualOperationalSavingsIdr > 0) {
    breakEvenMonths = Math.ceil((initialPriceGapIdr / annualOperationalSavingsIdr) * 12);
    breakEvenYear = Math.round((breakEvenMonths / 12) * 10) / 10;
  }

  const iceVehicleName = String(input.iceVehicleName || "Kendaraan BBM").trim();
  const evVehicleName = String(input.evVehicleName || "Kendaraan Listrik (EV)").trim();
  const evIncentiveLabel =
    evIncentiveDiscountIdr > 0
      ? String(input.evIncentiveLabel || "Insentif / Subsidi EV Pemerintah").trim()
      : null;

  // --- KEL2-182: Rincian Komponen Transparan ---
  const safePct = (part: number, total: number) =>
    total > 0 ? Math.round((part / total) * 1000) / 10 : 0;

  const components: TcoComponentBreakdown[] = [
    {
      key: "purchase",
      label: "Harga Beli Awal (Bersih)",
      description:
        evIncentiveDiscountIdr > 0
          ? `Harga OTR kendaraan BBM vs harga OTR EV setelah potongan insentif Rp ${evIncentiveDiscountIdr.toLocaleString("id-ID")}.`
          : "Harga OTR awal masing-masing kendaraan pada tahun ke-0.",
      iceTotalIdr: icePurchase,
      evTotalIdr: evNetPurchasePriceIdr,
      differenceIdr: icePurchase - evNetPurchasePriceIdr,
      iceSharePct: safePct(icePurchase, iceTotalCostIdr),
      evSharePct: safePct(evNetPurchasePriceIdr, evTotalCostIdr),
    },
    {
      key: "energy",
      label: `Biaya Energi (${ownershipYears} Tahun)`,
      description: `BBM: ${Math.round(iceAnnualLiters * ownershipYears).toLocaleString("id-ID")} liter (${iceKmPerLiter} km/l) vs EV: ${Math.round(evAnnualKwh * ownershipYears).toLocaleString("id-ID")} kWh (${homeChargingPercentage}% rumah / ${100 - homeChargingPercentage}% SPKLU).`,
      iceTotalIdr: iceTotalEnergyCostIdr,
      evTotalIdr: evTotalEnergyCostIdr,
      differenceIdr: iceTotalEnergyCostIdr - evTotalEnergyCostIdr,
      iceSharePct: safePct(iceTotalEnergyCostIdr, iceTotalCostIdr),
      evSharePct: safePct(evTotalEnergyCostIdr, evTotalCostIdr),
    },
    {
      key: "maintenance",
      label: `Perawatan & Servis (${ownershipYears} Tahun)`,
      description:
        "BBM mencakup oli, filter, busi, tune-up, ban/rem. EV tanpa oli/busi (servis berkala, ban/rem, cek baterai).",
      iceTotalIdr: iceTotalMaintenanceIdr,
      evTotalIdr: evTotalMaintenanceIdr,
      differenceIdr: iceTotalMaintenanceIdr - evTotalMaintenanceIdr,
      iceSharePct: safePct(iceTotalMaintenanceIdr, iceTotalCostIdr),
      evSharePct: safePct(evTotalMaintenanceIdr, evTotalCostIdr),
    },
    {
      key: "tax",
      label: `Pajak Tahunan / STNK (${ownershipYears} Tahun)`,
      description:
        "Pajak PKB/STNK tahunan BBM vs keringanan pembebasan PKB 0% untuk kendaraan listrik (KBLBB).",
      iceTotalIdr: iceTotalTaxIdr,
      evTotalIdr: evTotalTaxIdr,
      differenceIdr: iceTotalTaxIdr - evTotalTaxIdr,
      iceSharePct: safePct(iceTotalTaxIdr, iceTotalCostIdr),
      evSharePct: safePct(evTotalTaxIdr, evTotalCostIdr),
    },
    {
      key: "battery",
      label:
        evBatteryScheme === "RENTAL"
          ? `Sewa Baterai EV (${ownershipYears} Tahun)`
          : `Skema Baterai EV (Beli Putus)`,
      description:
        evBatteryScheme === "RENTAL"
          ? `Langganan sewa baterai Rp ${batteryMonthlyRentalIdr.toLocaleString("id-ID")}/bulan × ${ownershipYears * 12} bulan (garansi baterai seumur hidup selama menyewa).`
          : evOneTimeBatteryReplacementIdr > 0
          ? `Baterai milik sendiri tanpa sewa bulanan, dengan cadangan estimasi penggantian baterai Rp ${evOneTimeBatteryReplacementIdr.toLocaleString("id-ID")}.`
          : "Baterai milik sendiri (beli putus) — tanpa biaya sewa bulanan (Rp 0/bln).",
      iceTotalIdr: 0,
      evTotalIdr: evTotalBatteryCostIdr,
      differenceIdr: 0 - evTotalBatteryCostIdr,
      iceSharePct: 0,
      evSharePct: safePct(evTotalBatteryCostIdr, evTotalCostIdr),
    },
  ];

  // Proyeksi Akumulasi Biaya per Tahun (Tahun 0 s/d Tahun ke-N)
  const replacementTargetYear = Math.min(ownershipYears, 5);
  const yearlyProjection: TcoYearlyPoint[] = [];
  for (let yr = 0; yr <= ownershipYears; yr += 1) {
    const iceCum = icePurchase + iceAnnualOperationalIdr * yr;
    const buyoutReplacementAdd =
      evBatteryScheme === "BUYOUT" &&
      evOneTimeBatteryReplacementIdr > 0 &&
      yr >= replacementTargetYear
        ? evOneTimeBatteryReplacementIdr
        : 0;
    const evCum = evNetPurchasePriceIdr + evAnnualOperationalIdr * yr + buyoutReplacementAdd;
    yearlyProjection.push({
      year: yr,
      iceCumulativeIdr: iceCum,
      evCumulativeIdr: evCum,
      cumulativeDifferenceIdr: iceCum - evCum,
      evIsCheaper: evCum < iceCum,
    });
  }

  let recommendationSummary = "";
  if (moreEconomicalOption === "EV") {
    recommendationSummary = `Dalam periode ${ownershipYears} tahun, ${evVehicleName} lebih ekonomis sebesar Rp ${absoluteDifferenceIdr.toLocaleString("id-ID")} (${savingsPercentage}%) dibandingkan ${iceVehicleName}.`;
  } else if (moreEconomicalOption === "ICE") {
    recommendationSummary = `Dalam periode ${ownershipYears} tahun, ${iceVehicleName} masih lebih rendah Rp ${absoluteDifferenceIdr.toLocaleString("id-ID")} (${savingsPercentage}%) dibandingkan ${evVehicleName}${
      breakEvenYear !== null
        ? `, namun EV akan mulai lebih hemat setelah sekitar ${breakEvenYear} tahun pemakaian.`
        : "."
    }`;
  } else {
    recommendationSummary = `Dalam periode ${ownershipYears} tahun, total biaya kepemilikan ${iceVehicleName} dan ${evVehicleName} setara.`;
  }

  return {
    ok: true,
    data: {
      ownershipYears,
      dailyDistanceKm,
      annualDistanceKm,
      totalDistanceKm,
      iceVehicleName,
      evVehicleName,
      evIncentiveLabel,
      ice: {
        purchasePriceIdr: icePurchase,
        annualEnergyCostIdr: iceAnnualEnergyCostIdr,
        totalEnergyCostIdr: iceTotalEnergyCostIdr,
        annualMaintenanceIdr: iceAnnualMaint,
        totalMaintenanceIdr: iceTotalMaintenanceIdr,
        annualTaxIdr: iceAnnualTax,
        totalTaxIdr: iceTotalTaxIdr,
        annualOperationalIdr: iceAnnualOperationalIdr,
        totalOperationalIdr: iceTotalOperationalIdr,
        totalCostIdr: iceTotalCostIdr,
        costPerYearIdr: Math.round(iceTotalCostIdr / ownershipYears),
        costPerMonthIdr: Math.round(iceTotalCostIdr / (ownershipYears * 12)),
        costPerKmIdr: totalDistanceKm > 0 ? Math.round(iceTotalCostIdr / totalDistanceKm) : 0,
      },
      ev: {
        grossPurchasePriceIdr: evGrossPurchase,
        incentiveDiscountIdr: evIncentiveDiscountIdr,
        netPurchasePriceIdr: evNetPurchasePriceIdr,
        blendedTariffPerKwh,
        annualEnergyCostIdr: evAnnualEnergyCostIdr,
        totalEnergyCostIdr: evTotalEnergyCostIdr,
        annualMaintenanceIdr: evAnnualMaint,
        totalMaintenanceIdr: evTotalMaintenanceIdr,
        annualTaxIdr: evAnnualTax,
        totalTaxIdr: evTotalTaxIdr,
        batteryScheme: evBatteryScheme,
        batteryMonthlyRentalIdr,
        annualBatteryCostIdr: evAnnualBatteryCostIdr,
        totalBatteryCostIdr: evTotalBatteryCostIdr,
        annualOperationalIdr: evAnnualOperationalIdr,
        totalOperationalIdr: evTotalOperationalIdr,
        totalCostIdr: evTotalCostIdr,
        costPerYearIdr: Math.round(evTotalCostIdr / ownershipYears),
        costPerMonthIdr: Math.round(evTotalCostIdr / (ownershipYears * 12)),
        costPerKmIdr: totalDistanceKm > 0 ? Math.round(evTotalCostIdr / totalDistanceKm) : 0,
      },
      totalDifferenceIdr,
      absoluteDifferenceIdr,
      savingsPercentage,
      moreEconomicalOption,
      annualOperationalSavingsIdr,
      monthlyOperationalSavingsIdr,
      initialPriceGapIdr,
      breakEvenMonths,
      breakEvenYear,
      recommendationSummary,
      components,
      yearlyProjection,
    },
  };
}
