import type {
  FinancialFeasibilityRating,
  PaybackAssumptionItem,
  PaybackCalculationInput,
  PaybackCalculationResult,
  PaybackStatus,
  PaybackTimelinePoint,
} from "../types/domain.js";

const DAYS_PER_YEAR = 365;
export const MIN_PAYBACK_SIM_YEARS = 1;
export const MAX_PAYBACK_SIM_YEARS = 15;
export const MAX_INITIAL_GAP_IDR = 50_000_000_000; // Rp 50 Miliar
export const MAX_MONTHLY_SAVINGS_IDR = 1_000_000_000; // Rp 1 Miliar / bulan
export const MAX_VEHICLE_PRICE_IDR = 50_000_000_000; // Rp 50 Miliar
export const MAX_ANNUAL_OP_COST_IDR = 5_000_000_000; // Rp 5 Miliar / tahun
export const MAX_ENERGY_TARIFF_IDR = 1_000_000; // Rp 1 Juta / satuan

function formatRp(val: number): string {
  const sign = val < 0 ? "-" : "";
  return `${sign}Rp ${Math.round(Math.abs(val)).toLocaleString("id-ID")}`;
}

export function calculatePaybackPeriod(input: Partial<PaybackCalculationInput>): {
  ok: boolean;
  data?: PaybackCalculationResult;
  errors?: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const mode: "VEHICLE" | "MANUAL" = input.mode === "MANUAL" ? "MANUAL" : "VEHICLE";
  const simulationPeriodYears = Number(input.simulationPeriodYears);

  if (
    !Number.isFinite(simulationPeriodYears) ||
    !Number.isInteger(simulationPeriodYears) ||
    simulationPeriodYears < MIN_PAYBACK_SIM_YEARS ||
    simulationPeriodYears > MAX_PAYBACK_SIM_YEARS
  ) {
    errors.simulationPeriodYears = `Periode simulasi harus berupa bilangan bulat antara ${MIN_PAYBACK_SIM_YEARS} hingga ${MAX_PAYBACK_SIM_YEARS} tahun.`;
  }

  let iceInitialInvestmentIdr = 0;
  let evGrossPurchasePriceIdr = 0;
  let evIncentiveDiscountIdr = 0;
  let evHomeChargerSetupCostIdr = 0;
  let evNetInitialInvestmentIdr = 0;
  let initialInvestmentGapIdr = 0;

  let iceMonthlyOperationalIdr = 0;
  let evMonthlyOperationalIdr = 0;
  let monthlySavingsIdr = 0;

  const assumptions: PaybackAssumptionItem[] = [];

  if (mode === "MANUAL") {
    const manualGap = Number(input.manualInitialGapIdr);
    const manualMonthly = Number(input.manualMonthlySavingsIdr);

    if (!Number.isFinite(manualGap) || Math.abs(manualGap) > MAX_INITIAL_GAP_IDR) {
      errors.manualInitialGapIdr =
        "Selisih investasi awal harus berada di rentang -Rp 50 Miliar hingga Rp 50 Miliar.";
    }
    if (!Number.isFinite(manualMonthly) || Math.abs(manualMonthly) > MAX_MONTHLY_SAVINGS_IDR) {
      errors.manualMonthlySavingsIdr =
        "Penghematan berkala per bulan harus berada di rentang -Rp 1 Miliar hingga Rp 1 Miliar.";
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    initialInvestmentGapIdr = Math.round(manualGap);
    evNetInitialInvestmentIdr = Math.max(0, initialInvestmentGapIdr);
    evGrossPurchasePriceIdr = evNetInitialInvestmentIdr;
    monthlySavingsIdr = Math.round(manualMonthly);
    iceMonthlyOperationalIdr = Math.max(0, monthlySavingsIdr);
    evMonthlyOperationalIdr = monthlySavingsIdr < 0 ? Math.abs(monthlySavingsIdr) : 0;

    assumptions.push(
      {
        key: "mode",
        label: "Mode Perhitungan",
        value: "Input Manual Langsung",
        note: "Pengguna memasukkan langsung selisih investasi awal & estimasi penghematan bulanan.",
      },
      {
        key: "initial_gap",
        label: "Selisih Investasi Awal (EV − BBM)",
        value: formatRp(initialInvestmentGapIdr),
        note:
          initialInvestmentGapIdr <= 0
            ? "Investasi awal EV lebih rendah atau sama dengan BBM."
            : "Tambahan modal awal yang perlu ditutup oleh penghematan operasional EV.",
      },
      {
        key: "monthly_savings",
        label: "Penghematan Berkala per Bulan",
        value: `${formatRp(monthlySavingsIdr)} / bulan`,
        note: `Setara ${formatRp(monthlySavingsIdr * 12)} per tahun.`,
      },
      {
        key: "simulation_period",
        label: "Periode Evaluasi Simulasi",
        value: `${simulationPeriodYears} Tahun (${simulationPeriodYears * 12} Bulan)`,
        note: "Batas waktu evaluasi kelayakan balik modal.",
      }
    );
  } else {
    // Mode VEHICLE: KEL2-184 mengambil data investasi awal & penghematan berkala dari profil kendaraan
    const dailyDistanceKm = Number(input.dailyDistanceKm);
    const icePurchase = Number(input.icePurchasePriceIdr);
    const iceKmPerLiter = Number(input.iceKmPerLiter);
    const fuelPricePerLiter = Number(input.fuelPricePerLiter);
    const iceAnnualMaintenance = Number(input.iceAnnualMaintenanceIdr ?? 0);
    const iceAnnualTax = Number(input.iceAnnualTaxIdr ?? 0);

    const evPurchase = Number(input.evPurchasePriceIdr);
    const rawIncentive = Number(input.evIncentiveDiscountIdr ?? 0);
    const chargerSetup = Number(input.evHomeChargerSetupCostIdr ?? 0);
    const evConsumption = Number(input.evConsumptionKwh100km);
    const homeTariff = Number(input.homeTariffPerKwh);
    const spkluTariff = Number(input.spkluTariffPerKwh);
    const homePct = Number(input.homeChargingPercentage ?? 80);
    const evAnnualMaintenance = Number(input.evAnnualMaintenanceIdr ?? 0);
    const evAnnualTax = Number(input.evAnnualTaxIdr ?? 0);
    const batteryScheme: "BUYOUT" | "RENTAL" =
      input.evBatteryScheme === "RENTAL" ? "RENTAL" : "BUYOUT";
    const batteryMonthlyRental =
      batteryScheme === "RENTAL" ? Number(input.evBatteryMonthlyRentalIdr ?? 0) : 0;

    if (!Number.isFinite(dailyDistanceKm) || dailyDistanceKm <= 0 || dailyDistanceKm > 2000) {
      errors.dailyDistanceKm = "Jarak tempuh harian harus antara 1 hingga 2.000 km/hari.";
    }
    if (
      !Number.isFinite(icePurchase) ||
      icePurchase <= 0 ||
      icePurchase > MAX_VEHICLE_PRICE_IDR
    ) {
      errors.icePurchasePriceIdr =
        "Harga beli kendaraan BBM harus antara Rp 1 hingga Rp 50 Miliar.";
    }
    if (!Number.isFinite(iceKmPerLiter) || iceKmPerLiter <= 0 || iceKmPerLiter > 200) {
      errors.iceKmPerLiter = "Efisiensi BBM (km/liter) harus bernilai positif yang valid.";
    }
    if (
      !Number.isFinite(fuelPricePerLiter) ||
      fuelPricePerLiter <= 0 ||
      fuelPricePerLiter > MAX_ENERGY_TARIFF_IDR
    ) {
      errors.fuelPricePerLiter = "Harga BBM per liter harus antara Rp 1 hingga Rp 1.000.000.";
    }
    if (
      !Number.isFinite(iceAnnualMaintenance) ||
      iceAnnualMaintenance < 0 ||
      iceAnnualMaintenance > MAX_ANNUAL_OP_COST_IDR
    ) {
      errors.iceAnnualMaintenanceIdr =
        "Biaya perawatan tahunan BBM harus antara Rp 0 hingga Rp 5 Miliar.";
    }
    if (
      !Number.isFinite(iceAnnualTax) ||
      iceAnnualTax < 0 ||
      iceAnnualTax > MAX_ANNUAL_OP_COST_IDR
    ) {
      errors.iceAnnualTaxIdr = "Pajak tahunan BBM harus antara Rp 0 hingga Rp 5 Miliar.";
    }
    if (!Number.isFinite(evPurchase) || evPurchase <= 0 || evPurchase > MAX_VEHICLE_PRICE_IDR) {
      errors.evPurchasePriceIdr =
        "Harga beli kendaraan EV harus antara Rp 1 hingga Rp 50 Miliar.";
    }
    if (
      !Number.isFinite(rawIncentive) ||
      rawIncentive < 0 ||
      rawIncentive > MAX_VEHICLE_PRICE_IDR
    ) {
      errors.evIncentiveDiscountIdr = "Potongan insentif EV tidak valid.";
    }
    if (
      !Number.isFinite(chargerSetup) ||
      chargerSetup < 0 ||
      chargerSetup > MAX_ANNUAL_OP_COST_IDR
    ) {
      errors.evHomeChargerSetupCostIdr =
        "Biaya instalasi charger rumah harus antara Rp 0 hingga Rp 5 Miliar.";
    }
    if (!Number.isFinite(evConsumption) || evConsumption <= 0 || evConsumption > 100) {
      errors.evConsumptionKwh100km = "Konsumsi energi EV (kWh/100 km) harus bernilai positif.";
    }
    if (!Number.isFinite(homeTariff) || homeTariff <= 0 || homeTariff > MAX_ENERGY_TARIFF_IDR) {
      errors.homeTariffPerKwh = "Tarif listrik PLN rumah harus antara Rp 1 hingga Rp 1.000.000/kWh.";
    }
    if (
      !Number.isFinite(spkluTariff) ||
      spkluTariff <= 0 ||
      spkluTariff > MAX_ENERGY_TARIFF_IDR
    ) {
      errors.spkluTariffPerKwh = "Tarif SPKLU harus antara Rp 1 hingga Rp 1.000.000/kWh.";
    }
    if (!Number.isFinite(homePct) || homePct < 0 || homePct > 100) {
      errors.homeChargingPercentage = "Porsi charging rumah harus antara 0% – 100%.";
    }
    if (
      !Number.isFinite(evAnnualMaintenance) ||
      evAnnualMaintenance < 0 ||
      evAnnualMaintenance > MAX_ANNUAL_OP_COST_IDR
    ) {
      errors.evAnnualMaintenanceIdr =
        "Biaya perawatan tahunan EV harus antara Rp 0 hingga Rp 5 Miliar.";
    }
    if (
      !Number.isFinite(evAnnualTax) ||
      evAnnualTax < 0 ||
      evAnnualTax > MAX_ANNUAL_OP_COST_IDR
    ) {
      errors.evAnnualTaxIdr = "Pajak tahunan EV harus antara Rp 0 hingga Rp 5 Miliar.";
    }
    if (
      !Number.isFinite(batteryMonthlyRental) ||
      batteryMonthlyRental < 0 ||
      batteryMonthlyRental > MAX_MONTHLY_SAVINGS_IDR
    ) {
      errors.evBatteryMonthlyRentalIdr =
        "Biaya sewa baterai per bulan harus antara Rp 0 hingga Rp 1 Miliar.";
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    iceInitialInvestmentIdr = Math.round(icePurchase);
    evGrossPurchasePriceIdr = Math.round(evPurchase);
    evIncentiveDiscountIdr = Math.min(evGrossPurchasePriceIdr, Math.round(rawIncentive));
    evHomeChargerSetupCostIdr = Math.round(chargerSetup);
    evNetInitialInvestmentIdr = Math.max(
      0,
      evGrossPurchasePriceIdr - evIncentiveDiscountIdr + evHomeChargerSetupCostIdr
    );
    initialInvestmentGapIdr = evNetInitialInvestmentIdr - iceInitialInvestmentIdr;

    const annualDistanceKm = dailyDistanceKm * DAYS_PER_YEAR;
    const iceAnnualFuelIdr = Math.round((annualDistanceKm / iceKmPerLiter) * fuelPricePerLiter);
    const iceAnnualOp =
      iceAnnualFuelIdr + Math.round(iceAnnualMaintenance) + Math.round(iceAnnualTax);

    const homeRatio = homePct / 100;
    const blendedTariff = homeTariff * homeRatio + spkluTariff * (1 - homeRatio);
    const evAnnualEnergyIdr = Math.round(((annualDistanceKm * evConsumption) / 100) * blendedTariff);
    const evAnnualBatteryIdr = Math.round(batteryMonthlyRental) * 12;
    const evAnnualOp =
      evAnnualEnergyIdr +
      Math.round(evAnnualMaintenance) +
      Math.round(evAnnualTax) +
      evAnnualBatteryIdr;

    iceMonthlyOperationalIdr = Math.round(iceAnnualOp / 12);
    evMonthlyOperationalIdr = Math.round(evAnnualOp / 12);
    monthlySavingsIdr = iceMonthlyOperationalIdr - evMonthlyOperationalIdr;

    const iceName = String(input.iceVehicleName || "Kendaraan BBM").trim();
    const evName = String(input.evVehicleName || "Kendaraan Listrik (EV)").trim();

    assumptions.push(
      {
        key: "vehicles",
        label: "Pasangan Kendaraan Dibandingkan",
        value: `${iceName} vs ${evName}`,
        note: `Jarak tempuh ${dailyDistanceKm.toLocaleString("id-ID")} km/hari (${annualDistanceKm.toLocaleString("id-ID")} km/tahun).`,
      },
      {
        key: "initial_investment",
        label: "Investasi Awal BBM vs EV Bersih",
        value: `BBM ${formatRp(iceInitialInvestmentIdr)} vs EV ${formatRp(evNetInitialInvestmentIdr)}`,
        note:
          evIncentiveDiscountIdr > 0 || evHomeChargerSetupCostIdr > 0
            ? `OTR EV ${formatRp(evGrossPurchasePriceIdr)}${
                evIncentiveDiscountIdr > 0
                  ? ` − Insentif ${formatRp(evIncentiveDiscountIdr)}`
                  : ""
              }${
                evHomeChargerSetupCostIdr > 0
                  ? ` + Instalasi Charger ${formatRp(evHomeChargerSetupCostIdr)}`
                  : ""
              }.`
            : "Tanpa potongan insentif tambahan maupun biaya instalasi charger.",
      },
      {
        key: "fuel_tariff",
        label: "Asumsi BBM & Efisiensi",
        value: `${iceKmPerLiter} km/liter · ${formatRp(fuelPricePerLiter)}/liter`,
        note: `Biaya BBM ${formatRp(Math.round(iceAnnualFuelIdr / 12))}/bln + servis & pajak ${formatRp(
          Math.round((iceAnnualMaintenance + iceAnnualTax) / 12)
        )}/bln.`,
      },
      {
        key: "ev_tariff",
        label: "Asumsi Listrik EV & Bauran Charging",
        value: `${evConsumption} kWh/100 km · ${formatRp(Math.round(blendedTariff))}/kWh`,
        note: `${homePct}% PLN Rumah (${formatRp(homeTariff)}/kWh) + ${100 - homePct}% SPKLU (${formatRp(
          spkluTariff
        )}/kWh).`,
      },
      {
        key: "battery_scheme",
        label: "Skema Baterai EV",
        value:
          batteryScheme === "RENTAL"
            ? `Sewa Baterai (${formatRp(batteryMonthlyRental)}/bln)`
            : "Beli Putus (Rp 0/bln)",
        note:
          batteryScheme === "RENTAL"
            ? "Biaya sewa baterai bulanan diperhitungkan sebagai beban operasional EV."
            : "Baterai milik sendiri tanpa beban langganan bulanan.",
      },
      {
        key: "simulation_period",
        label: "Periode Evaluasi Simulasi",
        value: `${simulationPeriodYears} Tahun (${simulationPeriodYears * 12} Bulan)`,
        note: "Digunakan untuk menentukan apakah investasi balik modal dalam jangka waktu yang diinginkan.",
      }
    );
  }

  const simulationPeriodMonths = simulationPeriodYears * 12;
  const annualSavingsIdr = monthlySavingsIdr * 12;
  const totalSavingsInPeriodIdr = monthlySavingsIdr * simulationPeriodMonths;
  const netProfitAtEndOfPeriodIdr = totalSavingsInPeriodIdr - initialInvestmentGapIdr;

  // KEL2-185 & KEL2-186: Hitung Waktu Balik Modal & Tangani Kondisi Tidak Kembali
  let paybackStatus: PaybackStatus;
  let statusLabel: string;
  let statusDescription: string;
  let isAchievedWithinPeriod = false;
  let paybackMonthsExact: number | null = null;
  let paybackMonths: number | null = null;
  let paybackYearsExact: number | null = null;
  let paybackYearsPart: number | null = null;
  let paybackRemainingMonths: number | null = null;
  let paybackFormatted: string;
  let financialFeasibility: FinancialFeasibilityRating;
  let feasibilityLabel: string;
  let recommendationNote: string;

  if (initialInvestmentGapIdr <= 0 && monthlySavingsIdr >= 0) {
    paybackStatus = "IMMEDIATE";
    statusLabel = "Langsung Untung Sejak Awal (Tahun ke-0)";
    statusDescription =
      "Harga bersih awal EV sudah lebih rendah atau setara dengan kendaraan BBM sekaligus biaya operasionalnya lebih hemat, sehingga tidak diperlukan masa tunggu balik modal.";
    isAchievedWithinPeriod = true;
    paybackMonthsExact = 0;
    paybackMonths = 0;
    paybackYearsExact = 0;
    paybackYearsPart = 0;
    paybackRemainingMonths = 0;
    paybackFormatted = "0 bulan (Langsung hemat sejak hari pertama)";
    financialFeasibility = "SANGAT_LAYAK";
    feasibilityLabel = "Sangat Layak Secara Finansial";
    recommendationNote = `Anda langsung menghemat ${formatRp(
      Math.abs(initialInvestmentGapIdr)
    )} di awal pembelian dan menambah penghematan ${formatRp(
      monthlySavingsIdr
    )}/bulan (total keuntungan bersih ${formatRp(
      netProfitAtEndOfPeriodIdr
    )} dalam ${simulationPeriodYears} tahun).`;
  } else if (monthlySavingsIdr <= 0) {
    paybackStatus = "NEVER_RECOVERED";
    statusLabel = "Investasi Tidak Dapat Kembali";
    statusDescription =
      initialInvestmentGapIdr > 0
        ? `Biaya operasional bulanan EV (${formatRp(
            evMonthlyOperationalIdr
          )}/bln) tidak lebih rendah dari BBM (${formatRp(
            iceMonthlyOperationalIdr
          )}/bln), sehingga selisih investasi awal ${formatRp(
            initialInvestmentGapIdr
          )} tidak dapat tertutup oleh penghematan berkala.`
        : `Penghematan operasional berkala bernilai ${formatRp(
            monthlySavingsIdr
          )}/bulan sehingga selisih biaya tidak menghasilkan penghematan bulanan.`;
    isAchievedWithinPeriod = false;
    paybackFormatted = "Tidak tercapai (tidak ada penghematan bulanan)";
    financialFeasibility = "TIDAK_LAYAK";
    feasibilityLabel = "Tidak Layak Secara Finansial";
    recommendationNote =
      "Evaluasi ulang jarak tempuh harian, tingkatkan porsi charging di rumah (tarif PLN lebih murah dari SPKLU), atau pilih skema baterai beli putus / unit EV dengan biaya bulanan lebih rendah.";
  } else {
    // initialInvestmentGapIdr > 0 && monthlySavingsIdr > 0
    paybackMonthsExact = Math.round((initialInvestmentGapIdr / monthlySavingsIdr) * 10) / 10;
    paybackMonths = Math.ceil(initialInvestmentGapIdr / monthlySavingsIdr);
    paybackYearsExact = Math.round((paybackMonthsExact / 12) * 10) / 10;
    paybackYearsPart = Math.floor(paybackMonths / 12);
    paybackRemainingMonths = paybackMonths % 12;

    if (paybackMonthsExact < 1) {
      paybackFormatted = "Kurang dari 1 bulan";
    } else if (paybackYearsPart === 0) {
      paybackFormatted =
        paybackYearsExact > 0
          ? `${paybackMonths} bulan (${paybackYearsExact.toString().replace(".", ",")} tahun)`
          : `${paybackMonths} bulan`;
    } else if (paybackRemainingMonths === 0) {
      paybackFormatted = `${paybackYearsPart} tahun (${paybackMonths} bulan)`;
    } else {
      paybackFormatted = `${paybackYearsPart} tahun ${paybackRemainingMonths} bulan (${paybackMonths} bulan)`;
    }

    if (paybackMonths <= simulationPeriodMonths) {
      paybackStatus = "ACHIEVED_WITHIN_PERIOD";
      statusLabel = "Tercapai dalam Periode Simulasi";
      statusDescription = `Penghematan operasional EV sebesar ${formatRp(
        monthlySavingsIdr
      )}/bulan berhasil menutup selisih investasi awal ${formatRp(
        initialInvestmentGapIdr
      )} dalam waktu ${paybackFormatted} — masih di dalam periode simulasi ${simulationPeriodYears} tahun.`;
      isAchievedWithinPeriod = true;

      if (paybackMonths <= Math.round(simulationPeriodMonths * 0.5)) {
        financialFeasibility = "SANGAT_LAYAK";
        feasibilityLabel = "Sangat Layak Secara Finansial";
      } else {
        financialFeasibility = "LAYAK";
        feasibilityLabel = "Layak Secara Finansial";
      }
      recommendationNote = `Setelah balik modal pada bulan ke-${paybackMonths}, Anda akan memperoleh keuntungan bersih sebesar ${formatRp(
        netProfitAtEndOfPeriodIdr
      )} hingga akhir tahun ke-${simulationPeriodYears}.`;
    } else {
      paybackStatus = "EXCEEDS_SIMULATION_PERIOD";
      statusLabel = `Tidak Tercapai dalam Periode ${simulationPeriodYears} Tahun`;
      statusDescription = `Dengan penghematan ${formatRp(
        monthlySavingsIdr
      )}/bulan, waktu balik modal diperkirakan ${paybackFormatted}, melebihi batas periode simulasi ${simulationPeriodYears} tahun (${simulationPeriodMonths} bulan).`;
      isAchievedWithinPeriod = false;
      financialFeasibility = "PERLU_PERTIMBANGAN";
      feasibilityLabel = "Perlu Pertimbangan (Belum Balik Modal di Periode Ini)";
      recommendationNote = `Di akhir tahun ke-${simulationPeriodYears}, masih tersisa selisih investasi sebesar ${formatRp(
        Math.abs(netProfitAtEndOfPeriodIdr)
      )}. Pertimbangkan memperpanjang masa kepemilikan minimal ${Math.ceil(
        paybackMonths / 12
      )} tahun atau memanfaatkan insentif/subsidi EV.`;
    }
  }

  const recoveryPercentageInPeriod =
    initialInvestmentGapIdr <= 0
      ? 100
      : totalSavingsInPeriodIdr <= 0
      ? 0
      : Math.min(999, Math.round((totalSavingsInPeriodIdr / initialInvestmentGapIdr) * 1000) / 10);

  const remainingGapAtEndOfPeriodIdr = Math.max(
    0,
    initialInvestmentGapIdr - totalSavingsInPeriodIdr
  );

  // Timeline pemulihan investasi dari Tahun 0 s/d Tahun ke-N
  const timeline: PaybackTimelinePoint[] = [];
  for (let yr = 0; yr <= simulationPeriodYears; yr += 1) {
    const month = yr * 12;
    const cumSavings = monthlySavingsIdr * month;
    const remGap = Math.max(0, initialInvestmentGapIdr - cumSavings);
    const netBal = cumSavings - initialInvestmentGapIdr;
    const recPct =
      initialInvestmentGapIdr <= 0
        ? 100
        : cumSavings <= 0
        ? 0
        : Math.min(100, Math.round((cumSavings / initialInvestmentGapIdr) * 1000) / 10);

    timeline.push({
      year: yr,
      month,
      cumulativeSavingsIdr: cumSavings,
      remainingGapIdr: remGap,
      netBalanceIdr: netBal,
      recoveryPct: recPct,
      isRecovered: netBal >= 0,
    });
  }

  const formulaSummary =
    "Waktu Balik Modal (Bulan) = Selisih Investasi Awal (EV Bersih − BBM) ÷ Penghematan Operasional per Bulan (BBM − EV)";

  return {
    ok: true,
    data: {
      mode,
      simulationPeriodYears,
      simulationPeriodMonths,
      iceInitialInvestmentIdr,
      evGrossPurchasePriceIdr,
      evIncentiveDiscountIdr,
      evHomeChargerSetupCostIdr,
      evNetInitialInvestmentIdr,
      initialInvestmentGapIdr,
      iceMonthlyOperationalIdr,
      evMonthlyOperationalIdr,
      monthlySavingsIdr,
      annualSavingsIdr,
      paybackStatus,
      statusLabel,
      statusDescription,
      isAchievedWithinPeriod,
      paybackMonthsExact,
      paybackMonths,
      paybackYearsExact,
      paybackYearsPart,
      paybackRemainingMonths,
      paybackFormatted,
      totalSavingsInPeriodIdr,
      recoveryPercentageInPeriod,
      remainingGapAtEndOfPeriodIdr,
      netProfitAtEndOfPeriodIdr,
      financialFeasibility,
      feasibilityLabel,
      recommendationNote,
      formulaSummary,
      assumptions,
      timeline,
    },
  };
}
