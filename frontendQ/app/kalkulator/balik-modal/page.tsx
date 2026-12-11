"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ApiHttpError, apiFetch, formatNumberId, formatRupiah } from "@/lib/api";

interface IcePreset {
  id: string;
  name: string;
  category: "Motor" | "Mobil";
  otrPriceIdr: number;
  defaultKmPerLiter: number;
  defaultFuelCode: string;
  annualOilAndFilterIdr: number;
  annualSparkPlugIdr: number;
  annualPeriodicServiceIdr: number;
  annualTiresAndBrakesIdr: number;
  annualStnkTaxIdr: number;
}

interface EvMaintenancePreset {
  id: string;
  name: string;
  category: "Motor" | "Mobil";
  annualPeriodicServiceIdr: number;
  annualTiresAndBrakesIdr: number;
  annualBatteryInspectionIdr: number;
  annualStnkTaxIdr: number;
}

interface EvModel {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  otrPriceIdr: number;
  batteryKwh: number;
  consumptionKwh100km: number;
  wltpRangeKm: number;
  warrantyLabel: string;
}

interface EnergyTariff {
  id: string;
  code: string;
  name: string;
  category: "PLN_HOME" | "SPKLU" | "BBM";
  pricePerUnit: number;
}

interface EvIncentive {
  id: string;
  name: string;
  category: "TAX" | "CUSTOMS" | "INCENTIVE" | "SUBSIDY";
  vehicleType: "Motor" | "Mobil" | "Semua";
  valueType: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  isActive: boolean;
}

type PaybackStatus =
  | "IMMEDIATE"
  | "ACHIEVED_WITHIN_PERIOD"
  | "EXCEEDS_SIMULATION_PERIOD"
  | "NEVER_RECOVERED";

type FinancialFeasibilityRating =
  | "SANGAT_LAYAK"
  | "LAYAK"
  | "PERLU_PERTIMBANGAN"
  | "TIDAK_LAYAK";

interface PaybackAssumptionItem {
  key: string;
  label: string;
  value: string;
  note?: string;
}

interface PaybackTimelinePoint {
  year: number;
  month: number;
  cumulativeSavingsIdr: number;
  remainingGapIdr: number;
  netBalanceIdr: number;
  recoveryPct: number;
  isRecovered: boolean;
}

interface PaybackCalculationResult {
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

const SIM_PERIOD_PRESETS = [3, 5, 7, 10];

function sumIceMaintenance(preset: IcePreset): number {
  return (
    preset.annualOilAndFilterIdr +
    preset.annualSparkPlugIdr +
    preset.annualPeriodicServiceIdr +
    preset.annualTiresAndBrakesIdr
  );
}

function sumEvMaintenance(preset: EvMaintenancePreset): number {
  return (
    preset.annualPeriodicServiceIdr +
    preset.annualTiresAndBrakesIdr +
    preset.annualBatteryInspectionIdr
  );
}

export default function PaybackPeriodPage() {
  const [icePresets, setIcePresets] = useState<IcePreset[]>([]);
  const [evMaintPresets, setEvMaintPresets] = useState<EvMaintenancePreset[]>([]);
  const [evModels, setEvModels] = useState<EvModel[]>([]);
  const [fuelTariffs, setFuelTariffs] = useState<EnergyTariff[]>([]);
  const [plnTariffs, setPlnTariffs] = useState<EnergyTariff[]>([]);
  const [spkluTariffs, setSpkluTariffs] = useState<EnergyTariff[]>([]);
  const [incentives, setIncentives] = useState<EvIncentive[]>([]);
  const [bootstrapped, setBootstrapped] = useState(false);

  // Mode: Profil Kendaraan (Otomatis) vs Input Manual Langsung
  const [inputMode, setInputMode] = useState<"VEHICLE" | "MANUAL">("VEHICLE");
  const [simulationPeriodYears, setSimulationPeriodYears] = useState("5");

  // Mode MANUAL
  const [manualInitialGap, setManualInitialGap] = useState("15000000");
  const [manualMonthlySavings, setManualMonthlySavings] = useState("450000");

  // Mode VEHICLE
  const [vehicleCategory, setVehicleCategory] = useState<"Motor" | "Mobil">("Motor");
  const [dailyDistanceKm, setDailyDistanceKm] = useState("50");

  const [selectedIceId, setSelectedIceId] = useState("ice-vario-125");
  const [iceVehicleName, setIceVehicleName] = useState("Honda Vario 125");
  const [icePurchasePrice, setIcePurchasePrice] = useState("24500000");
  const [iceKmPerLiter, setIceKmPerLiter] = useState("48");
  const [selectedFuelCode, setSelectedFuelCode] = useState("BBM_PERTALITE_RON90");
  const [fuelPricePerLiter, setFuelPricePerLiter] = useState("10000");
  const [iceAnnualMaintenance, setIceAnnualMaintenance] = useState("1380000");
  const [iceAnnualTax, setIceAnnualTax] = useState("350000");

  const [selectedEvId, setSelectedEvId] = useState("ev-alva-one");
  const [evVehicleName, setEvVehicleName] = useState("Alva One XP");
  const [evPurchasePrice, setEvPurchasePrice] = useState("38500000");
  const [evHomeChargerSetupCost, setEvHomeChargerSetupCost] = useState("0");
  const [evConsumptionKwh100km, setEvConsumptionKwh100km] = useState("3.1");
  const [selectedPlnCode, setSelectedPlnCode] = useState("PLN_R1_1300_2200VA");
  const [homeTariffPerKwh, setHomeTariffPerKwh] = useState("1444.7");
  const [selectedSpkluCode, setSelectedSpkluCode] = useState("");
  const [spkluTariffPerKwh, setSpkluTariffPerKwh] = useState("2466");
  const [homeChargingPercentage, setHomeChargingPercentage] = useState("85");
  const [evAnnualMaintenance, setEvAnnualMaintenance] = useState("450000");
  const [evAnnualTax, setEvAnnualTax] = useState("35000");
  const [selectedIncentiveId, setSelectedIncentiveId] = useState("AUTO");
  const [evBatteryScheme, setEvBatteryScheme] = useState<"BUYOUT" | "RENTAL">("BUYOUT");
  const [evBatteryMonthlyRental, setEvBatteryMonthlyRental] = useState("0");

  // Hasil & state
  const [result, setResult] = useState<PaybackCalculationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncedFromTco, setSyncedFromTco] = useState(false);

  const detectDefaultBatteryScheme = (model?: EvModel): "BUYOUT" | "RENTAL" => {
    if (!model) return "BUYOUT";
    const warranty = (model.warrantyLabel || "").toLowerCase();
    if (model.category === "Motor" && (warranty.includes("sewa") || model.id === "ev-polytron-fox-r")) {
      return "RENTAL";
    }
    return "BUYOUT";
  };

  const applyDefaults = useCallback(
    (
      ices: IcePreset[],
      evMaint: EvMaintenancePreset[],
      evs: EvModel[],
      bbmList: EnergyTariff[],
      plnList: EnergyTariff[],
      spkluList: EnergyTariff[],
      incList: EvIncentive[]
    ) => {
      setSimulationPeriodYears("5");
      setManualInitialGap("15000000");
      setManualMonthlySavings("450000");
      setVehicleCategory("Motor");
      setDailyDistanceKm("50");
      setEvHomeChargerSetupCost("0");
      setHomeChargingPercentage("85");
      setSelectedIncentiveId("AUTO");
      setSyncedFromTco(false);
      setErrorMsg(null);

      const defaultFuel =
        bbmList.find((t) => t.code === "BBM_PERTALITE_RON90") || bbmList[0];
      if (defaultFuel) {
        setSelectedFuelCode(defaultFuel.code);
        setFuelPricePerLiter(String(defaultFuel.pricePerUnit));
      }

      const defaultPln =
        plnList.find((t) => t.code === "PLN_R1_1300_2200VA") || plnList[0];
      if (defaultPln) {
        setSelectedPlnCode(defaultPln.code);
        setHomeTariffPerKwh(String(defaultPln.pricePerUnit));
      }

      if (spkluList[0]) {
        setSelectedSpkluCode(spkluList[0].code);
        setSpkluTariffPerKwh(String(spkluList[0].pricePerUnit));
      }

      const defaultIce =
        ices.find((p) => p.id === "ice-vario-125") ||
        ices.find((p) => p.category === "Motor") ||
        ices[0];
      if (defaultIce) {
        setSelectedIceId(defaultIce.id);
        setIceVehicleName(defaultIce.name);
        setIcePurchasePrice(String(defaultIce.otrPriceIdr));
        setIceKmPerLiter(String(defaultIce.defaultKmPerLiter));
        setIceAnnualMaintenance(String(sumIceMaintenance(defaultIce)));
        setIceAnnualTax(String(defaultIce.annualStnkTaxIdr));
      }

      const defaultEv =
        evs.find((m) => m.id === "ev-alva-one") ||
        evs.find((m) => m.category === "Motor") ||
        evs[0];
      if (defaultEv) {
        setSelectedEvId(defaultEv.id);
        setEvVehicleName(`${defaultEv.brand} ${defaultEv.modelName}`);
        setEvPurchasePrice(String(defaultEv.otrPriceIdr));
        setEvConsumptionKwh100km(String(defaultEv.consumptionKwh100km));
        const scheme = detectDefaultBatteryScheme(defaultEv);
        setEvBatteryScheme(scheme);
        setEvBatteryMonthlyRental(scheme === "RENTAL" ? "200000" : "0");
      }

      const defaultEvMaint =
        evMaint.find((m) => m.category === "Motor") || evMaint[0];
      if (defaultEvMaint) {
        setEvAnnualMaintenance(String(sumEvMaintenance(defaultEvMaint)));
        const hasZeroPkb = incList.some(
          (i) => i.category === "TAX" && Number(i.value) === 0
        );
        setEvAnnualTax(String(hasZeroPkb ? 35000 : defaultEvMaint.annualStnkTaxIdr));
      }
    },
    []
  );

  // KEL2-184: Muat data komponen investasi awal, tarif energi & insentif aktif
  useEffect(() => {
    apiFetch<{
      data: {
        icePresets: IcePreset[];
        evMaintenancePresets: EvMaintenancePreset[];
        evModels: EvModel[];
        energyTariffs: EnergyTariff[];
        evIncentives: EvIncentive[];
      };
    }>("/calculations/tco-components")
      .then((res) => {
        const d = res.data;
        const ices = d.icePresets || [];
        const evMaint = d.evMaintenancePresets || [];
        const evs = d.evModels || [];
        const tariffs = d.energyTariffs || [];
        const bbmList = tariffs.filter((t) => t.category === "BBM");
        const plnList = tariffs.filter((t) => t.category === "PLN_HOME");
        const spkluList = tariffs.filter((t) => t.category === "SPKLU");
        const incList = (d.evIncentives || []).filter((i) => i.isActive);

        setIcePresets(ices);
        setEvMaintPresets(evMaint);
        setEvModels(evs);
        setFuelTariffs(bbmList);
        setPlnTariffs(plnList);
        setSpkluTariffs(spkluList);
        setIncentives(incList);

        applyDefaults(ices, evMaint, evs, bbmList, plnList, spkluList, incList);

        // Jika datang dari PBI 21 (TCO Multi-Tahun), sinkronkan seluruh parameter pilihan user
        if (typeof window !== "undefined") {
          const qs = new URLSearchParams(window.location.search);
          if (qs.get("from") === "tco") {
            setInputMode("VEHICLE");
            const cat = qs.get("cat");
            if (cat === "Motor" || cat === "Mobil") setVehicleCategory(cat);
            if (qs.get("years")) setSimulationPeriodYears(qs.get("years")!);
            if (qs.get("dist")) setDailyDistanceKm(qs.get("dist")!);
            if (qs.get("iceId")) setSelectedIceId(qs.get("iceId")!);
            if (qs.get("iceName")) setIceVehicleName(qs.get("iceName")!);
            if (qs.get("icePrice")) setIcePurchasePrice(qs.get("icePrice")!);
            if (qs.get("iceKml")) setIceKmPerLiter(qs.get("iceKml")!);
            if (qs.get("fuelCode")) setSelectedFuelCode(qs.get("fuelCode")!);
            if (qs.get("fuelPrice")) setFuelPricePerLiter(qs.get("fuelPrice")!);
            if (qs.get("iceMaint")) setIceAnnualMaintenance(qs.get("iceMaint")!);
            if (qs.get("iceTax")) setIceAnnualTax(qs.get("iceTax")!);
            if (qs.get("evId")) setSelectedEvId(qs.get("evId")!);
            if (qs.get("evName")) setEvVehicleName(qs.get("evName")!);
            if (qs.get("evPrice")) setEvPurchasePrice(qs.get("evPrice")!);
            if (qs.get("evKwh")) setEvConsumptionKwh100km(qs.get("evKwh")!);
            if (qs.get("plnCode")) setSelectedPlnCode(qs.get("plnCode")!);
            if (qs.get("plnPrice")) setHomeTariffPerKwh(qs.get("plnPrice")!);
            if (qs.get("spkluCode")) setSelectedSpkluCode(qs.get("spkluCode")!);
            if (qs.get("spkluPrice")) setSpkluTariffPerKwh(qs.get("spkluPrice")!);
            if (qs.get("homePct")) setHomeChargingPercentage(qs.get("homePct")!);
            if (qs.get("evMaint")) setEvAnnualMaintenance(qs.get("evMaint")!);
            if (qs.get("evTax")) setEvAnnualTax(qs.get("evTax")!);
            if (qs.get("incId")) setSelectedIncentiveId(qs.get("incId")!);
            const batScheme = qs.get("batScheme");
            if (batScheme === "BUYOUT" || batScheme === "RENTAL") {
              setEvBatteryScheme(batScheme);
            }
            if (qs.get("batRent")) setEvBatteryMonthlyRental(qs.get("batRent")!);
            setSyncedFromTco(true);
          }
        }
      })
      .catch(() => {})
      .finally(() => setBootstrapped(true));
  }, [applyDefaults]);

  const filteredIcePresets = useMemo(
    () => icePresets.filter((p) => p.category === vehicleCategory),
    [icePresets, vehicleCategory]
  );

  const filteredEvModels = useMemo(
    () => evModels.filter((m) => m.category === vehicleCategory),
    [evModels, vehicleCategory]
  );

  const filteredIncentives = useMemo(
    () =>
      incentives.filter(
        (i) =>
          i.isActive &&
          (i.category === "SUBSIDY" || i.category === "INCENTIVE") &&
          (i.vehicleType === vehicleCategory || i.vehicleType === "Semua")
      ),
    [incentives, vehicleCategory]
  );

  const applicableIncentiveInfo = useMemo(() => {
    const grossPrice = Number(evPurchasePrice) || 0;
    if (selectedIncentiveId === "NONE" || grossPrice <= 0) {
      return { discountIdr: 0, label: "" };
    }
    const chosen =
      selectedIncentiveId === "AUTO"
        ? filteredIncentives[0]
        : filteredIncentives.find((i) => i.id === selectedIncentiveId);
    if (!chosen) return { discountIdr: 0, label: "" };
    const discountIdr =
      chosen.valueType === "FIXED_AMOUNT"
        ? Math.min(grossPrice, Number(chosen.value))
        : Math.round(grossPrice * (Number(chosen.value) / 100));
    return { discountIdr: Math.max(0, discountIdr), label: chosen.name };
  }, [evPurchasePrice, filteredIncentives, selectedIncentiveId]);

  const handleCategorySwitch = (nextCat: "Motor" | "Mobil") => {
    setVehicleCategory(nextCat);
    setSelectedIncentiveId("AUTO");

    const nextIce = icePresets.find((p) => p.category === nextCat);
    if (nextIce) {
      setSelectedIceId(nextIce.id);
      setIceVehicleName(nextIce.name);
      setIcePurchasePrice(String(nextIce.otrPriceIdr));
      setIceKmPerLiter(String(nextIce.defaultKmPerLiter));
      setIceAnnualMaintenance(String(sumIceMaintenance(nextIce)));
      setIceAnnualTax(String(nextIce.annualStnkTaxIdr));
      const matchedFuel = fuelTariffs.find((t) => t.code === nextIce.defaultFuelCode);
      if (matchedFuel) {
        setSelectedFuelCode(matchedFuel.code);
        setFuelPricePerLiter(String(matchedFuel.pricePerUnit));
      }
    }

    const nextEv = evModels.find((m) => m.category === nextCat);
    if (nextEv) {
      setSelectedEvId(nextEv.id);
      setEvVehicleName(`${nextEv.brand} ${nextEv.modelName}`);
      setEvPurchasePrice(String(nextEv.otrPriceIdr));
      setEvConsumptionKwh100km(String(nextEv.consumptionKwh100km));
      const scheme = detectDefaultBatteryScheme(nextEv);
      setEvBatteryScheme(scheme);
      setEvBatteryMonthlyRental(scheme === "RENTAL" ? "200000" : "0");
    }

    const nextEvMaint = evMaintPresets.find((m) => m.category === nextCat);
    if (nextEvMaint) {
      setEvAnnualMaintenance(String(sumEvMaintenance(nextEvMaint)));
      const hasZeroPkb = incentives.some(
        (i) => i.category === "TAX" && Number(i.value) === 0
      );
      setEvAnnualTax(
        String(hasZeroPkb ? (nextCat === "Motor" ? 35000 : 143000) : nextEvMaint.annualStnkTaxIdr)
      );
    }
  };

  const handleSelectIce = (iceId: string) => {
    setSelectedIceId(iceId);
    const found = icePresets.find((p) => p.id === iceId);
    if (found) {
      setIceVehicleName(found.name);
      setIcePurchasePrice(String(found.otrPriceIdr));
      setIceKmPerLiter(String(found.defaultKmPerLiter));
      setIceAnnualMaintenance(String(sumIceMaintenance(found)));
      setIceAnnualTax(String(found.annualStnkTaxIdr));
      const matchedFuel = fuelTariffs.find((t) => t.code === found.defaultFuelCode);
      if (matchedFuel) {
        setSelectedFuelCode(matchedFuel.code);
        setFuelPricePerLiter(String(matchedFuel.pricePerUnit));
      }
    }
  };

  const handleSelectEv = (evId: string) => {
    setSelectedEvId(evId);
    const found = evModels.find((m) => m.id === evId);
    if (found) {
      setEvVehicleName(`${found.brand} ${found.modelName}`);
      setEvPurchasePrice(String(found.otrPriceIdr));
      setEvConsumptionKwh100km(String(found.consumptionKwh100km));
      const scheme = detectDefaultBatteryScheme(found);
      setEvBatteryScheme(scheme);
      setEvBatteryMonthlyRental(scheme === "RENTAL" ? "200000" : "0");
    }
  };

  const runPaybackCalc = useCallback(async () => {
    setErrorMsg(null);
    setLoading(true);

    const payload =
      inputMode === "MANUAL"
        ? {
            mode: "MANUAL",
            simulationPeriodYears: Number(simulationPeriodYears),
            manualInitialGapIdr: Number(manualInitialGap),
            manualMonthlySavingsIdr: Number(manualMonthlySavings),
          }
        : {
            mode: "VEHICLE",
            simulationPeriodYears: Number(simulationPeriodYears),
            vehicleCategory,
            dailyDistanceKm: Number(dailyDistanceKm),
            iceVehicleName,
            icePurchasePriceIdr: Number(icePurchasePrice),
            iceKmPerLiter: Number(iceKmPerLiter),
            fuelPricePerLiter: Number(fuelPricePerLiter),
            iceAnnualMaintenanceIdr: Number(iceAnnualMaintenance),
            iceAnnualTaxIdr: Number(iceAnnualTax),
            evVehicleName,
            evPurchasePriceIdr: Number(evPurchasePrice),
            evIncentiveDiscountIdr: applicableIncentiveInfo.discountIdr,
            evIncentiveLabel: applicableIncentiveInfo.label,
            evHomeChargerSetupCostIdr: Number(evHomeChargerSetupCost),
            evConsumptionKwh100km: Number(evConsumptionKwh100km),
            homeTariffPerKwh: Number(homeTariffPerKwh),
            spkluTariffPerKwh: Number(spkluTariffPerKwh),
            homeChargingPercentage: Number(homeChargingPercentage),
            evAnnualMaintenanceIdr: Number(evAnnualMaintenance),
            evAnnualTaxIdr: Number(evAnnualTax),
            evBatteryScheme,
            evBatteryMonthlyRentalIdr:
              evBatteryScheme === "RENTAL" ? Number(evBatteryMonthlyRental) : 0,
          };

    try {
      const res = await apiFetch<{ data: PaybackCalculationResult }>(
        "/calculations/payback",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      setResult(res.data);
    } catch (err) {
      setResult(null);
      if (err instanceof ApiHttpError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal menghitung estimasi waktu balik modal. Periksa parameter masukan Anda.");
      }
    } finally {
      setLoading(false);
    }
  }, [
    inputMode,
    simulationPeriodYears,
    manualInitialGap,
    manualMonthlySavings,
    vehicleCategory,
    dailyDistanceKm,
    iceVehicleName,
    icePurchasePrice,
    iceKmPerLiter,
    fuelPricePerLiter,
    iceAnnualMaintenance,
    iceAnnualTax,
    evVehicleName,
    evPurchasePrice,
    applicableIncentiveInfo,
    evHomeChargerSetupCost,
    evConsumptionKwh100km,
    homeTariffPerKwh,
    spkluTariffPerKwh,
    homeChargingPercentage,
    evAnnualMaintenance,
    evAnnualTax,
    evBatteryScheme,
    evBatteryMonthlyRental,
  ]);

  useEffect(() => {
    if (!bootstrapped) return;
    runPaybackCalc();
  }, [bootstrapped, runPaybackCalc]);

  const statusStyles = useMemo(() => {
    if (!result) return null;
    switch (result.paybackStatus) {
      case "IMMEDIATE":
      case "ACHIEVED_WITHIN_PERIOD":
        return {
          container: "border-emerald-200 bg-emerald-50/80 text-emerald-950",
          badge: "bg-emerald-200/80 text-emerald-900",
          accentText: "text-emerald-700",
          bar: "bg-emerald-500",
          icon: "✓",
        };
      case "EXCEEDS_SIMULATION_PERIOD":
        return {
          container: "border-amber-200 bg-amber-50/85 text-amber-950",
          badge: "bg-amber-200/90 text-amber-950",
          accentText: "text-amber-800",
          bar: "bg-amber-500",
          icon: "!",
        };
      case "NEVER_RECOVERED":
        return {
          container: "border-red-200 bg-red-50/85 text-red-950",
          badge: "bg-red-200/90 text-red-900",
          accentText: "text-red-700",
          bar: "bg-red-500",
          icon: "✕",
        };
    }
  }, [result]);

  const maxTimelineVal = useMemo(() => {
    if (!result) return 1;
    const maxSavings = Math.max(
      ...result.timeline.map((p) => Math.max(0, p.cumulativeSavingsIdr)),
      0
    );
    return Math.max(maxSavings, Math.max(0, result.initialInvestmentGapIdr), 1);
  }, [result]);

  const parsedYears = Math.max(1, Math.min(15, Number(simulationPeriodYears) || 5));

  const handleResetDefaults = () => {
    applyDefaults(
      icePresets,
      evMaintPresets,
      evModels,
      fuelTariffs,
      plnTariffs,
      spkluTariffs,
      incentives
    );
  };

  // URL 1-klik membawa konfigurasi aktif kembali ke TCO Multi-Tahun (PBI 21)
  const tcoHref = useMemo(() => {
    if (inputMode !== "VEHICLE") return "/kalkulator/tco";
    const qs = new URLSearchParams({
      from: "payback",
      years: simulationPeriodYears,
      cat: vehicleCategory,
      dist: dailyDistanceKm,
      iceId: selectedIceId,
      iceName: iceVehicleName,
      icePrice: icePurchasePrice,
      iceKml: iceKmPerLiter,
      fuelCode: selectedFuelCode,
      fuelPrice: fuelPricePerLiter,
      iceMaint: iceAnnualMaintenance,
      iceTax: iceAnnualTax,
      evId: selectedEvId,
      evName: evVehicleName,
      evPrice: evPurchasePrice,
      evKwh: evConsumptionKwh100km,
      plnCode: selectedPlnCode,
      plnPrice: homeTariffPerKwh,
      spkluCode: selectedSpkluCode,
      spkluPrice: spkluTariffPerKwh,
      homePct: homeChargingPercentage,
      evMaint: evAnnualMaintenance,
      evTax: evAnnualTax,
      incId: selectedIncentiveId,
      batScheme: evBatteryScheme,
      batRent: evBatteryScheme === "RENTAL" ? evBatteryMonthlyRental : "0",
    });
    return `/kalkulator/tco?${qs.toString()}`;
  }, [
    inputMode,
    simulationPeriodYears,
    vehicleCategory,
    dailyDistanceKm,
    selectedIceId,
    iceVehicleName,
    icePurchasePrice,
    iceKmPerLiter,
    selectedFuelCode,
    fuelPricePerLiter,
    iceAnnualMaintenance,
    iceAnnualTax,
    selectedEvId,
    evVehicleName,
    evPurchasePrice,
    evConsumptionKwh100km,
    selectedPlnCode,
    homeTariffPerKwh,
    selectedSpkluCode,
    spkluTariffPerKwh,
    homeChargingPercentage,
    evAnnualMaintenance,
    evAnnualTax,
    selectedIncentiveId,
    evBatteryScheme,
    evBatteryMonthlyRental,
  ]);

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-bold text-[#2563EB]">
              Payback Period · Analisis Kelayakan Finansial EV
            </span>
            <h1 className="mt-2 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Kalkulator Waktu Balik Modal (Break-Even Point) EV
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm">
              Ketahui berapa bulan dan tahun yang dibutuhkan agar penghematan operasional kendaraan
              listrik menutup selisih investasi awal terhadap kendaraan BBM, lengkap dengan status
              kelayakan dan asumsi perhitungan transparan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              data-testid="payback-print-btn"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Cetak / PDF
            </button>
            <Link
              href={tcoHref}
              data-testid="payback-to-tco-link"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              Lihat TCO Multi-Tahun →
            </Link>
          </div>
        </div>

        {/* Banner Sinkronisasi dari TCO Multi-Tahun */}
        {syncedFromTco && (
          <div
            data-testid="payback-synced-banner"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#2563EB]/25 bg-[#EEF5FF] px-4 py-3 text-xs text-slate-800 print:hidden"
          >
            <span>
              <strong className="text-[#2563EB]">Tersinkronisasi dari TCO Multi-Tahun:</strong>{" "}
              Pasangan kendaraan, jarak tempuh, tarif energi, insentif, skema baterai, dan periode
              dibawa otomatis dari simulasi TCO Anda.
            </span>
            <button
              type="button"
              onClick={() => setSyncedFromTco(false)}
              className="shrink-0 text-[11px] font-bold text-[#2563EB] hover:underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Pesan Error Validasi */}
        {errorMsg && (
          <div
            role="alert"
            data-testid="payback-error-alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-red-200 text-xs font-extrabold text-red-800">
              !
            </span>
            <div>
              <p className="font-bold text-red-900">Parameter Tidak Valid</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[345px_1fr] print:grid-cols-1">
          {/* KOLOM KIRI: Form Parameter Investasi Awal, Penghematan & Periode Simulasi (KEL2-184) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPaybackCalc();
            }}
            noValidate
            className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs print:hidden"
          >
            {/* Switch Mode Perhitungan */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-800">
                Sumber Data Investasi &amp; Penghematan
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  data-testid="payback-mode-vehicle"
                  onClick={() => setInputMode("VEHICLE")}
                  className={`h-8 rounded-lg text-xs font-bold transition ${
                    inputMode === "VEHICLE"
                      ? "bg-white text-[#2563EB] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Profil Kendaraan
                </button>
                <button
                  type="button"
                  data-testid="payback-mode-manual"
                  onClick={() => setInputMode("MANUAL")}
                  className={`h-8 rounded-lg text-xs font-bold transition ${
                    inputMode === "MANUAL"
                      ? "bg-white text-[#2563EB] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Input Manual
                </button>
              </div>
            </div>

            {/* Periode Simulasi Evaluasi */}
            <div className="rounded-xl border border-[#2563EB]/20 bg-[#EEF5FF]/50 p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="payback-period-input"
                  className="text-xs font-extrabold text-slate-900"
                >
                  Periode Simulasi
                </label>
                <span
                  data-testid="payback-period-badge"
                  className="num rounded-lg bg-[#2563EB] px-2.5 py-0.5 text-xs font-extrabold text-white"
                >
                  {simulationPeriodYears || "0"} Tahun ({parsedYears * 12} bln)
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                {SIM_PERIOD_PRESETS.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    data-testid={`payback-period-preset-${yr}`}
                    onClick={() => setSimulationPeriodYears(String(yr))}
                    className={`h-8 rounded-lg text-xs font-bold transition ${
                      Number(simulationPeriodYears) === yr
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                    }`}
                  >
                    {yr} Th
                  </button>
                ))}
              </div>

              <input
                type="range"
                min="1"
                max="15"
                step="1"
                value={parsedYears}
                onChange={(e) => setSimulationPeriodYears(e.target.value)}
                className="mt-3 h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="payback-period-input"
                  data-testid="payback-period-input"
                  type="number"
                  min="1"
                  max="15"
                  value={simulationPeriodYears}
                  onChange={(e) => setSimulationPeriodYears(e.target.value)}
                  className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] font-medium text-slate-600">
                  tahun batas evaluasi (1–15)
                </span>
              </div>
            </div>

            {inputMode === "MANUAL" ? (
              /* MODE INPUT MANUAL LANGSUNG */
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div>
                  <label
                    htmlFor="payback-manual-gap"
                    className="mb-1 block text-xs font-bold text-slate-800"
                  >
                    Selisih Investasi Awal EV − BBM (Rp)
                  </label>
                  <input
                    id="payback-manual-gap"
                    data-testid="payback-manual-gap"
                    type="number"
                    min="-50000000000"
                    max="50000000000"
                    step="500000"
                    value={manualInitialGap}
                    onChange={(e) => setManualInitialGap(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold num focus:border-[#2563EB] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Rentang: -Rp 50 Miliar s/d Rp 50 Miliar. Contoh: Rp 15.000.000 jika EV bersih lebih mahal Rp 15 jt dibanding BBM.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="payback-manual-savings"
                    className="mb-1 block text-xs font-bold text-slate-800"
                  >
                    Penghematan Operasional per Bulan (Rp)
                  </label>
                  <input
                    id="payback-manual-savings"
                    data-testid="payback-manual-savings"
                    type="number"
                    min="-1000000000"
                    max="1000000000"
                    step="50000"
                    value={manualMonthlySavings}
                    onChange={(e) => setManualMonthlySavings(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold num focus:border-[#2563EB] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Rentang: -Rp 1 Miliar s/d Rp 1 Miliar/bln. Isi 0 atau negatif untuk simulasi investasi tidak kembali.
                  </p>
                </div>

                {/* Preset Uji Cepat Kondisi */}
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Skenario Uji Cepat
                  </span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setManualInitialGap("12000000");
                        setManualMonthlySavings("500000");
                        setSimulationPeriodYears("5");
                      }}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      Balik Modal 2 Th
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualInitialGap("60000000");
                        setManualMonthlySavings("600000");
                        setSimulationPeriodYears("5");
                      }}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      Melewati Periode
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualInitialGap("15000000");
                        setManualMonthlySavings("-50000");
                        setSimulationPeriodYears("5");
                      }}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-100"
                    >
                      Tidak Kembali
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* MODE OTOMATIS DARI PROFIL KENDARAAN */
              <div className="space-y-4">
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-slate-800">
                    Kategori Kendaraan
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Motor", "Mobil"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        data-testid={`payback-cat-${cat.toLowerCase()}`}
                        onClick={() => handleCategorySwitch(cat)}
                        className={`h-9 rounded-xl text-xs font-bold transition ${
                          vehicleCategory === cat
                            ? "bg-[#2563EB] text-white shadow-xs"
                            : "border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {cat === "Motor" ? "Motor (Roda 2)" : "Mobil (Roda 4)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="payback-distance-input"
                      className="text-xs font-bold text-slate-800"
                    >
                      Jarak tempuh harian
                    </label>
                    <span className="num text-xs font-bold text-[#2563EB]">
                      {dailyDistanceKm} km/hari
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="200"
                    step="5"
                    value={Math.min(200, Math.max(5, Number(dailyDistanceKm) || 5))}
                    onChange={(e) => setDailyDistanceKm(e.target.value)}
                    className="h-2 w-full cursor-pointer accent-[#2563EB]"
                  />
                  <div className="mt-1.5 flex items-center justify-between">
                    <input
                      id="payback-distance-input"
                      data-testid="payback-distance-input"
                      type="number"
                      min="1"
                      max="2000"
                      value={dailyDistanceKm}
                      onChange={(e) => setDailyDistanceKm(e.target.value)}
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                    />
                    <span className="num text-[11px] text-slate-400">
                      {((Number(dailyDistanceKm) || 0) * 365).toLocaleString("id-ID")} km/th
                    </span>
                  </div>
                </div>

                {/* Pilihan BBM */}
                <div className="border-t border-slate-100 pt-3">
                  <span className="mb-1.5 block text-xs font-extrabold text-slate-900">
                    Kendaraan BBM Pembanding
                  </span>
                  <select
                    data-testid="payback-ice-select"
                    value={selectedIceId}
                    onChange={(e) => handleSelectIce(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  >
                    {filteredIcePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {formatRupiah(p.otrPriceIdr)}
                      </option>
                    ))}
                  </select>

                  <div className="mt-2">
                    <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                      Jenis BBM (Tarif Superadmin)
                    </label>
                    <select
                      value={selectedFuelCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        setSelectedFuelCode(code);
                        const found = fuelTariffs.find((t) => t.code === code);
                        if (found) setFuelPricePerLiter(String(found.pricePerUnit));
                      }}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#2563EB] focus:outline-none"
                    >
                      {fuelTariffs.map((t) => (
                        <option key={t.id || t.code} value={t.code}>
                          {t.name} ({formatRupiah(t.pricePerUnit)}/L)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Pilihan EV */}
                <div className="border-t border-slate-100 pt-3">
                  <span className="mb-1.5 block text-xs font-extrabold text-[#2563EB]">
                    Kendaraan Listrik (EV)
                  </span>
                  <select
                    data-testid="payback-ev-select"
                    value={selectedEvId}
                    onChange={(e) => handleSelectEv(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  >
                    {filteredEvModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.brand} {m.modelName} · {formatRupiah(m.otrPriceIdr)}
                      </option>
                    ))}
                  </select>

                  {/* Insentif Khusus Kategori */}
                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-500">
                        Insentif &amp; Subsidi ({vehicleCategory})
                      </label>
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700">
                        Khusus {vehicleCategory}
                      </span>
                    </div>
                    <select
                      data-testid="payback-incentive-select"
                      value={selectedIncentiveId}
                      onChange={(e) => setSelectedIncentiveId(e.target.value)}
                      className="h-8 w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2 text-xs font-semibold text-slate-800 focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="AUTO">
                        Otomatis Terapkan Kebijakan {vehicleCategory} Aktif
                      </option>
                      {filteredIncentives.map((inc) => (
                        <option key={inc.id} value={inc.id}>
                          {inc.name} (
                          {inc.valueType === "FIXED_AMOUNT"
                            ? formatRupiah(inc.value)
                            : `${inc.value}%`}
                          )
                        </option>
                      ))}
                      <option value="NONE">Tanpa Insentif (Harga OTR Normal)</option>
                    </select>
                  </div>

                  {/* Skema Baterai */}
                  <div className="mt-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5">
                    <span className="mb-1.5 block text-[10px] font-bold text-slate-700">
                      Skema Baterai EV
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEvBatteryScheme("BUYOUT")}
                        className={`h-7 rounded-lg text-[11px] font-bold transition ${
                          evBatteryScheme === "BUYOUT"
                            ? "bg-[#2563EB] text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        Beli Putus
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEvBatteryScheme("RENTAL");
                          if (Number(evBatteryMonthlyRental) <= 0) {
                            setEvBatteryMonthlyRental("200000");
                          }
                        }}
                        className={`h-7 rounded-lg text-[11px] font-bold transition ${
                          evBatteryScheme === "RENTAL"
                            ? "bg-[#2563EB] text-white"
                            : "border border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        Sewa Baterai
                      </button>
                    </div>
                    {evBatteryScheme === "RENTAL" && (
                      <div className="mt-2">
                        <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                          Sewa baterai / bulan (Rp)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="25000"
                          value={evBatteryMonthlyRental}
                          onChange={(e) => setEvBatteryMonthlyRental(e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Biaya Tambahan Instalasi Charger / Tambah Daya (Opsional) */}
                  <div className="mt-2.5">
                    <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                      Biaya instalasi charger / tambah daya PLN (opsional, Rp)
                    </label>
                    <input
                      data-testid="payback-charger-setup-input"
                      type="number"
                      min="0"
                      step="250000"
                      value={evHomeChargerSetupCost}
                      onChange={(e) => setEvHomeChargerSetupCost(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  {/* Tarif PLN & SPKLU */}
                  <div className="mt-2.5 grid grid-cols-1 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                        Tarif PLN Rumah (Superadmin)
                      </label>
                      <select
                        value={selectedPlnCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          setSelectedPlnCode(code);
                          const found = plnTariffs.find((t) => t.code === code);
                          if (found) setHomeTariffPerKwh(String(found.pricePerUnit));
                        }}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#2563EB] focus:outline-none"
                      >
                        {plnTariffs.map((t) => (
                          <option key={t.id || t.code} value={t.code}>
                            {t.name} ({formatRupiah(t.pricePerUnit)}/kWh)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                        Tarif SPKLU Publik (Superadmin)
                      </label>
                      <select
                        value={selectedSpkluCode}
                        onChange={(e) => {
                          const code = e.target.value;
                          setSelectedSpkluCode(code);
                          const found = spkluTariffs.find((t) => t.code === code);
                          if (found) setSpkluTariffPerKwh(String(found.pricePerUnit));
                        }}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-[#2563EB] focus:outline-none"
                      >
                        {spkluTariffs.map((t) => (
                          <option key={t.id || t.code} value={t.code}>
                            {t.name} ({formatRupiah(t.pricePerUnit)}/kWh)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600">Porsi Charging Rumah</span>
                      <span className="num font-bold text-[#2563EB]">
                        {homeChargingPercentage}% Rumah
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={Number(homeChargingPercentage)}
                      onChange={(e) => setHomeChargingPercentage(e.target.value)}
                      className="h-1.5 w-full cursor-pointer accent-[#2563EB]"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                data-testid="payback-submit-btn"
                className="flex h-10 flex-1 items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                {loading ? "Menghitung..." : "Hitung Waktu Balik Modal"}
              </button>
              <button
                type="button"
                data-testid="payback-reset-btn"
                onClick={handleResetDefaults}
                title="Kembalikan semua parameter ke nilai default"
                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                Reset
              </button>
            </div>
          </form>

          {/* KOLOM KANAN: Hasil Estimasi Waktu Balik Modal, Status, Timeline & Asumsi */}
          <div className="min-w-0 space-y-6">
            {result && statusStyles ? (
              <>
                {/* 1. KARTU HERO STATUS & ESTIMASI WAKTU BALIK MODAL (KEL2-186 & KEL2-187) */}
                <div
                  data-testid="payback-status-card"
                  data-status={result.paybackStatus}
                  className={`overflow-hidden rounded-2xl border p-6 shadow-xs ${statusStyles.container}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 max-w-xl flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          data-testid="payback-status-badge"
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${statusStyles.badge}`}
                        >
                          <span>{statusStyles.icon}</span>
                          <span>{result.statusLabel}</span>
                        </span>
                        <span className="rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                          {result.feasibilityLabel}
                        </span>
                      </div>

                      <div className="mt-4">
                        <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                          Estimasi Waktu Balik Modal (Break-Even Point)
                        </span>
                        <p
                          data-testid="payback-duration-result"
                          className={`mt-1 break-words num font-heading text-2xl font-extrabold sm:text-3xl ${statusStyles.accentText}`}
                        >
                          {result.paybackFormatted}
                        </p>
                      </div>

                      <p className="mt-3 break-words text-xs leading-relaxed opacity-90">
                        {result.statusDescription}
                      </p>
                    </div>

                    {/* Ringkasan Angka Bulan & Tahun */}
                    <div className="min-w-[160px] shrink-0 rounded-2xl bg-white/90 p-4 text-right shadow-xs">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Dalam Tahun / Bulan
                      </span>
                      <p className="mt-1 num font-heading text-xl font-extrabold text-slate-900">
                        {result.paybackYearsExact === null
                          ? "—"
                          : result.paybackMonths === 0
                          ? "0 tahun"
                          : result.paybackMonthsExact !== null && result.paybackMonthsExact < 1
                          ? "< 0,1 tahun"
                          : `${formatNumberId(result.paybackYearsExact, 1)} tahun`}
                      </p>
                      <p className="num text-xs font-semibold text-slate-500">
                        {result.paybackMonths === null
                          ? "Tidak tercapai"
                          : result.paybackMonths === 0
                          ? "0 bulan (Langsung)"
                          : result.paybackMonthsExact !== null && result.paybackMonthsExact < 1
                          ? "< 1 bulan"
                          : `± ${result.paybackMonths} bulan`}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar Pemulihan Investasi dalam Periode Simulasi */}
                  <div className="mt-5 rounded-xl bg-white/80 p-3.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-700">
                        Progres Penutupan Selisih Investasi (Periode {result.simulationPeriodYears}{" "}
                        Tahun)
                      </span>
                      <span className="num shrink-0 font-extrabold text-slate-900">
                        {result.recoveryPercentageInPeriod >= 100
                          ? "100% Tertutup"
                          : `${formatNumberId(result.recoveryPercentageInPeriod, 1)}% Tertutup`}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(0, result.recoveryPercentageInPeriod))}%`,
                        }}
                        className={`h-full rounded-full transition-all duration-300 ${statusStyles.bar}`}
                      />
                    </div>
                    <p className="mt-2 break-words text-[11px] font-medium text-slate-600">
                      {result.recommendationNote}
                    </p>
                  </div>
                </div>

                {/* 2. EMPAT KARTU METRIK INVESTASI & PENGHEMATAN (KEL2-184) */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Selisih Investasi Awal
                    </span>
                    <p
                      data-testid="payback-initial-gap"
                      className={`mt-1.5 break-words num font-heading text-base font-extrabold xl:text-lg ${
                        result.initialInvestmentGapIdr <= 0 ? "text-emerald-700" : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(result.initialInvestmentGapIdr)}
                    </p>
                    <span className="mt-1 block text-[10px] text-slate-400">
                      {result.initialInvestmentGapIdr < 0
                        ? "EV lebih murah di awal"
                        : result.initialInvestmentGapIdr === 0
                        ? "Harga awal setara"
                        : "EV bersih − BBM"}
                    </span>
                  </div>

                  <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Penghematan / Bulan
                    </span>
                    <p
                      data-testid="payback-monthly-savings"
                      className={`mt-1.5 break-words num font-heading text-base font-extrabold xl:text-lg ${
                        result.monthlySavingsIdr > 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {formatRupiah(result.monthlySavingsIdr)}
                    </p>
                    <span className="mt-1 block text-[10px] text-slate-400">
                      Operasional BBM − EV
                    </span>
                  </div>

                  <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Penghematan / Tahun
                    </span>
                    <p
                      className={`mt-1.5 break-words num font-heading text-base font-extrabold xl:text-lg ${
                        result.annualSavingsIdr > 0 ? "text-[#2563EB]" : "text-red-600"
                      }`}
                    >
                      {formatRupiah(result.annualSavingsIdr)}
                    </p>
                    <span className="mt-1 block text-[10px] text-slate-400">
                      Akumulasi 12 bulan
                    </span>
                  </div>

                  <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Saldo Akhir (Tahun ke-{result.simulationPeriodYears})
                    </span>
                    <p
                      data-testid="payback-net-balance"
                      className={`mt-1.5 break-words num font-heading text-base font-extrabold xl:text-lg ${
                        result.netProfitAtEndOfPeriodIdr >= 0
                          ? "text-emerald-700"
                          : "text-amber-700"
                      }`}
                    >
                      {result.netProfitAtEndOfPeriodIdr >= 0
                        ? `+${formatRupiah(result.netProfitAtEndOfPeriodIdr)}`
                        : `-${formatRupiah(Math.abs(result.netProfitAtEndOfPeriodIdr))}`}
                    </p>
                    <span className="mt-1 block text-[10px] text-slate-400">
                      {result.netProfitAtEndOfPeriodIdr >= 0
                        ? "Keuntungan bersih"
                        : "Sisa belum tertutup"}
                    </span>
                  </div>
                </div>

                {/* 3. TIMELINE PEMULIHAN INVESTASI (KEL2-187) */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Timeline Pemulihan Investasi (Tahun 0 – Tahun {result.simulationPeriodYears})
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Perbandingan akumulasi penghematan operasional terhadap target selisih
                        investasi awal{" "}
                        <strong className="num text-slate-800">
                          {formatRupiah(Math.max(0, result.initialInvestmentGapIdr))}
                        </strong>
                        .
                      </p>
                    </div>
                    {result.initialInvestmentGapIdr > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        <span className="inline-block w-3 border-t-2 border-dashed border-amber-500" />
                        Target: {formatRupiah(result.initialInvestmentGapIdr)}
                      </span>
                    )}
                  </div>

                  {/* Bar Chart Kumulatif Penghematan vs Garis Target Investasi */}
                  <div className="mt-6 overflow-x-auto pb-2">
                    <div className="relative flex min-w-[500px] items-end justify-between gap-2 pt-2">
                      {result.initialInvestmentGapIdr > 0 && (
                        <div
                          style={{
                            bottom: `${Math.min(
                              140,
                              Math.max(
                                12,
                                Math.round(
                                  (result.initialInvestmentGapIdr / maxTimelineVal) * 140
                                )
                              )
                            ) + 34}px`,
                          }}
                          className="pointer-events-none absolute left-0 right-0 z-10 border-t-2 border-dashed border-amber-500"
                        />
                      )}

                      {result.timeline.map((pt) => {
                        const hPx =
                          pt.cumulativeSavingsIdr <= 0
                            ? 6
                            : Math.max(
                                10,
                                Math.round((pt.cumulativeSavingsIdr / maxTimelineVal) * 140)
                              );
                        return (
                          <div key={pt.year} className="flex flex-1 flex-col items-center">
                            <div className="flex h-36 items-end">
                              <div
                                style={{ height: `${hPx}px` }}
                                title={`Tahun ${pt.year}: Penghematan ${formatRupiah(
                                  pt.cumulativeSavingsIdr
                                )}`}
                                className={`w-7 rounded-t-lg transition-all duration-300 sm:w-9 ${
                                  pt.isRecovered ? "bg-emerald-500" : "bg-[#2563EB]"
                                }`}
                              />
                            </div>
                            <span className="mt-2 text-[11px] font-bold text-slate-700">
                              Th {pt.year}
                            </span>
                            <span className="num text-[10px] text-slate-400">
                              {pt.recoveryPct >= 100 ? "✓ Impas" : `${Math.round(pt.recoveryPct)}%`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tabel Rincian Timeline */}
                  <div className="mt-5 overflow-x-auto border-t border-slate-100 pt-4">
                    <table
                      data-testid="payback-timeline-table"
                      className="w-full min-w-[540px] text-left text-xs"
                    >
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400">
                          <th className="pb-2 font-semibold">Periode</th>
                          <th className="pb-2 text-right font-semibold text-[#2563EB]">
                            Penghematan Kumulatif
                          </th>
                          <th className="pb-2 text-right font-semibold text-amber-700">
                            Sisa Investasi
                          </th>
                          <th className="pb-2 text-right font-semibold text-emerald-700">
                            Status / Saldo Bersih
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.timeline.map((pt) => (
                          <tr key={pt.year}>
                            <td className="py-2 font-semibold text-slate-800">
                              {pt.year === 0
                                ? "Tahun 0 (Bln 0)"
                                : `Tahun ke-${pt.year} (Bln ${pt.month})`}
                            </td>
                            <td className="num py-2 text-right font-semibold text-[#2563EB]">
                              {formatRupiah(pt.cumulativeSavingsIdr)}
                            </td>
                            <td className="num py-2 text-right text-slate-600">
                              {formatRupiah(pt.remainingGapIdr)}
                            </td>
                            <td className="num py-2 text-right font-bold">
                              {pt.isRecovered ? (
                                <span className="text-emerald-700">
                                  ✓ Balik Modal (+{formatRupiah(pt.netBalanceIdr)})
                                </span>
                              ) : (
                                <span className="text-amber-700">
                                  Belum impas (-{formatRupiah(Math.abs(pt.netBalanceIdr))})
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. PANEL ASUMSI & RUMUS PERHITUNGAN TRANSPARAN (KEL2-188) */}
                <div
                  data-testid="payback-assumptions-panel"
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Asumsi &amp; Rumus Perhitungan
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Seluruh parameter yang melandasi estimasi balik modal ditampilkan secara
                        transparan agar hasil dapat divalidasi.
                      </p>
                    </div>
                  </div>

                  {/* Kotak Rumus */}
                  <div className="mb-4 rounded-xl border border-blue-100 bg-[#EEF5FF]/60 p-3.5 text-xs">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                      Rumus Waktu Balik Modal
                    </span>
                    <p
                      data-testid="payback-formula-text"
                      className="mt-1 font-semibold text-slate-800"
                    >
                      {result.formulaSummary}
                    </p>
                  </div>

                  {/* Daftar Asumsi */}
                  <div className="divide-y divide-slate-100 text-xs">
                    {result.assumptions.map((item) => (
                      <div
                        key={item.key}
                        data-testid={`payback-assumption-${item.key}`}
                        className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-start"
                      >
                        <div>
                          <span className="font-bold text-slate-800">{item.label}</span>
                          {item.note && (
                            <p className="mt-0.5 text-[11px] text-slate-500">{item.note}</p>
                          )}
                        </div>
                        <span className="num shrink-0 font-bold text-slate-900 sm:text-right">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                {loading
                  ? "Menghitung estimasi waktu balik modal..."
                  : "Silakan lengkapi parameter dan klik Hitung Waktu Balik Modal."}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
