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
  promoLabel?: string;
}

interface EnergyTariff {
  id: string;
  code: string;
  name: string;
  category: "PLN_HOME" | "SPKLU" | "BBM";
  pricePerUnit: number;
  unit: string;
}

interface EvIncentive {
  id: string;
  code: string;
  name: string;
  category: "TAX" | "CUSTOMS" | "INCENTIVE" | "SUBSIDY";
  vehicleType: "Motor" | "Mobil" | "Semua";
  valueType: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  calculationBasis: string;
  isActive: boolean;
}

interface TcoComponentBreakdown {
  key: string;
  label: string;
  description: string;
  iceTotalIdr: number;
  evTotalIdr: number;
  differenceIdr: number;
  iceSharePct: number;
  evSharePct: number;
}

interface TcoYearlyPoint {
  year: number;
  iceCumulativeIdr: number;
  evCumulativeIdr: number;
  cumulativeDifferenceIdr: number;
  evIsCheaper: boolean;
}

interface TcoCalculationResult {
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

const PERIOD_PRESETS = [3, 5, 7, 10];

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

function formatCompactJuta(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  }
  return formatRupiah(value);
}

export default function TcoComparisonPage() {
  // Data komponen dari backend (KEL2-180)
  const [icePresets, setIcePresets] = useState<IcePreset[]>([]);
  const [evMaintPresets, setEvMaintPresets] = useState<EvMaintenancePreset[]>([]);
  const [evModels, setEvModels] = useState<EvModel[]>([]);
  const [fuelTariffs, setFuelTariffs] = useState<EnergyTariff[]>([]);
  const [plnTariffs, setPlnTariffs] = useState<EnergyTariff[]>([]);
  const [spkluTariffs, setSpkluTariffs] = useState<EnergyTariff[]>([]);
  const [incentives, setIncentives] = useState<EvIncentive[]>([]);
  const [bootstrapped, setBootstrapped] = useState(false);

  // Form parameter (KEL2-179)
  const [vehicleCategory, setVehicleCategory] = useState<"Motor" | "Mobil">("Motor");
  const [ownershipYears, setOwnershipYears] = useState("5");
  const [dailyDistanceKm, setDailyDistanceKm] = useState("50");

  // Parameter BBM
  const [selectedIceId, setSelectedIceId] = useState("ice-vario-125");
  const [iceVehicleName, setIceVehicleName] = useState("Honda Vario 125");
  const [icePurchasePrice, setIcePurchasePrice] = useState("24500000");
  const [iceKmPerLiter, setIceKmPerLiter] = useState("48");
  const [selectedFuelCode, setSelectedFuelCode] = useState("BBM_PERTALITE_RON90");
  const [fuelPricePerLiter, setFuelPricePerLiter] = useState("10000");
  const [iceAnnualMaintenance, setIceAnnualMaintenance] = useState("1380000");
  const [iceAnnualTax, setIceAnnualTax] = useState("350000");

  // Parameter EV
  const [selectedEvId, setSelectedEvId] = useState("ev-polytron-fox-r");
  const [evVehicleName, setEvVehicleName] = useState("Polytron Fox-R");
  const [evPurchasePrice, setEvPurchasePrice] = useState("20500000");
  const [evConsumptionKwh100km, setEvConsumptionKwh100km] = useState("2.9");
  const [selectedPlnCode, setSelectedPlnCode] = useState("PLN_R1_1300_2200VA");
  const [homeTariffPerKwh, setHomeTariffPerKwh] = useState("1444.7");
  const [selectedSpkluCode, setSelectedSpkluCode] = useState("");
  const [spkluTariffPerKwh, setSpkluTariffPerKwh] = useState("2466");
  const [homeChargingPercentage, setHomeChargingPercentage] = useState("85");
  const [evAnnualMaintenance, setEvAnnualMaintenance] = useState("450000");
  const [evAnnualTax, setEvAnnualTax] = useState("50000");
  const [selectedIncentiveId, setSelectedIncentiveId] = useState("AUTO");
  const [evBatteryScheme, setEvBatteryScheme] = useState<"BUYOUT" | "RENTAL">("RENTAL");
  const [evBatteryMonthlyRental, setEvBatteryMonthlyRental] = useState("200000");
  const [evBatteryReplacementCost, setEvBatteryReplacementCost] = useState("0");

  // State hasil & validasi
  const [result, setResult] = useState<TcoCalculationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showYearlyTable, setShowYearlyTable] = useState(true);
  const [syncedFromPayback, setSyncedFromPayback] = useState(false);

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
      setOwnershipYears("5");
      setDailyDistanceKm("50");
      setVehicleCategory("Motor");
      setHomeChargingPercentage("85");
      setSelectedIncentiveId("AUTO");
      setEvBatteryReplacementCost("0");
      setSyncedFromPayback(false);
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

      const defaultSpklu = spkluList[0];
      if (defaultSpklu) {
        setSelectedSpkluCode(defaultSpklu.code);
        setSpkluTariffPerKwh(String(defaultSpklu.pricePerUnit));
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
        evs.find((m) => m.id === "ev-polytron-fox-r") ||
        evs.find((m) => m.category === "Motor") ||
        evs[0];
      if (defaultEv) {
        setSelectedEvId(defaultEv.id);
        setEvVehicleName(`${defaultEv.brand} ${defaultEv.modelName}`);
        setEvPurchasePrice(String(defaultEv.otrPriceIdr));
        setEvConsumptionKwh100km(String(defaultEv.consumptionKwh100km));
        const nextScheme =
          defaultEv.category === "Motor" &&
          ((defaultEv.warrantyLabel || "").toLowerCase().includes("sewa") ||
            defaultEv.id === "ev-polytron-fox-r")
            ? "RENTAL"
            : "BUYOUT";
        setEvBatteryScheme(nextScheme);
        setEvBatteryMonthlyRental(nextScheme === "RENTAL" ? "200000" : "0");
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

  // KEL2-180: Ambil komponen biaya kendaraan, tarif energi aktif, dan insentif aktif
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
        const data = res.data;
        const ices = data.icePresets || [];
        const evMaint = data.evMaintenancePresets || [];
        const evs = data.evModels || [];
        const allTariffs = data.energyTariffs || [];
        const bbmList = allTariffs.filter((t) => t.category === "BBM");
        const plnList = allTariffs.filter((t) => t.category === "PLN_HOME");
        const spkluList = allTariffs.filter((t) => t.category === "SPKLU");
        const incList = (data.evIncentives || []).filter((i) => i.isActive);

        setIcePresets(ices);
        setEvMaintPresets(evMaint);
        setEvModels(evs);
        setFuelTariffs(bbmList);
        setPlnTariffs(plnList);
        setSpkluTariffs(spkluList);
        setIncentives(incList);

        applyDefaults(ices, evMaint, evs, bbmList, plnList, spkluList, incList);

        // Jika datang dari Balik Modal (sinkronisasi 1-klik), terapkan parameter query
        if (typeof window !== "undefined") {
          const qs = new URLSearchParams(window.location.search);
          if (qs.get("from") === "payback") {
            const cat = qs.get("cat");
            if (cat === "Motor" || cat === "Mobil") setVehicleCategory(cat);
            if (qs.get("years")) setOwnershipYears(qs.get("years")!);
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
            setSyncedFromPayback(true);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        setBootstrapped(true);
      });
  }, [applyDefaults]);

  const filteredIcePresets = useMemo(
    () => icePresets.filter((p) => p.category === vehicleCategory),
    [icePresets, vehicleCategory]
  );

  const filteredEvModels = useMemo(
    () => evModels.filter((m) => m.category === vehicleCategory),
    [evModels, vehicleCategory]
  );

  // Filter insentif/subsidi sesuai kategori kendaraan yang dipilih (Motor vs Mobil + Semua)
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

    let chosen: EvIncentive | undefined;
    if (selectedIncentiveId === "AUTO") {
      chosen = filteredIncentives[0];
    } else {
      chosen = filteredIncentives.find((i) => i.id === selectedIncentiveId);
    }

    if (!chosen) return { discountIdr: 0, label: "" };
    const discountIdr =
      chosen.valueType === "FIXED_AMOUNT"
        ? Math.min(grossPrice, Number(chosen.value))
        : Math.round(grossPrice * (Number(chosen.value) / 100));

    return {
      discountIdr: Math.max(0, discountIdr),
      label: chosen.name,
    };
  }, [evPurchasePrice, filteredIncentives, selectedIncentiveId]);

  const detectDefaultBatteryScheme = (model?: EvModel): "BUYOUT" | "RENTAL" => {
    if (!model) return "BUYOUT";
    const warranty = (model.warrantyLabel || "").toLowerCase();
    if (model.category === "Motor" && (warranty.includes("sewa") || model.id === "ev-polytron-fox-r")) {
      return "RENTAL";
    }
    return "BUYOUT";
  };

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
      const nextScheme = detectDefaultBatteryScheme(nextEv);
      setEvBatteryScheme(nextScheme);
      setEvBatteryMonthlyRental(nextScheme === "RENTAL" ? "200000" : "0");
      setEvBatteryReplacementCost("0");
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
      const nextScheme = detectDefaultBatteryScheme(found);
      setEvBatteryScheme(nextScheme);
      setEvBatteryMonthlyRental(nextScheme === "RENTAL" ? "200000" : "0");
      setEvBatteryReplacementCost("0");
    }
  };

  // KEL2-181: Hitung TCO via backend API
  const runTcoCalculation = useCallback(async () => {
    setErrorMsg(null);
    setLoading(true);

    const payload = {
      ownershipYears: Number(ownershipYears),
      dailyDistanceKm: Number(dailyDistanceKm),
      vehicleCategory,
      icePresetId: selectedIceId,
      iceVehicleName,
      icePurchasePriceIdr: Number(icePurchasePrice),
      iceKmPerLiter: Number(iceKmPerLiter),
      fuelPricePerLiter: Number(fuelPricePerLiter),
      iceAnnualMaintenanceIdr: Number(iceAnnualMaintenance),
      iceAnnualTaxIdr: Number(iceAnnualTax),
      evModelId: selectedEvId,
      evVehicleName,
      evPurchasePriceIdr: Number(evPurchasePrice),
      evIncentiveDiscountIdr: applicableIncentiveInfo.discountIdr,
      evIncentiveLabel: applicableIncentiveInfo.label,
      evConsumptionKwh100km: Number(evConsumptionKwh100km),
      homeTariffPerKwh: Number(homeTariffPerKwh),
      spkluTariffPerKwh: Number(spkluTariffPerKwh),
      homeChargingPercentage: Number(homeChargingPercentage),
      evAnnualMaintenanceIdr: Number(evAnnualMaintenance),
      evAnnualTaxIdr: Number(evAnnualTax),
      evBatteryScheme,
      evBatteryMonthlyRentalIdr:
        evBatteryScheme === "RENTAL" ? Number(evBatteryMonthlyRental) : 0,
      evBatteryReplacementCostIdr:
        evBatteryScheme === "BUYOUT" ? Number(evBatteryReplacementCost) : 0,
    };

    try {
      const res = await apiFetch<{ data: TcoCalculationResult }>("/calculations/tco", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResult(res.data);
    } catch (err) {
      setResult(null);
      if (err instanceof ApiHttpError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal menghitung total biaya kepemilikan. Periksa kembali masukan Anda.");
      }
    } finally {
      setLoading(false);
    }
  }, [
    ownershipYears,
    dailyDistanceKm,
    vehicleCategory,
    selectedIceId,
    iceVehicleName,
    icePurchasePrice,
    iceKmPerLiter,
    fuelPricePerLiter,
    iceAnnualMaintenance,
    iceAnnualTax,
    selectedEvId,
    evVehicleName,
    evPurchasePrice,
    applicableIncentiveInfo,
    evConsumptionKwh100km,
    homeTariffPerKwh,
    spkluTariffPerKwh,
    homeChargingPercentage,
    evAnnualMaintenance,
    evAnnualTax,
    evBatteryScheme,
    evBatteryMonthlyRental,
    evBatteryReplacementCost,
  ]);

  useEffect(() => {
    if (!bootstrapped) return;
    runTcoCalculation();
  }, [bootstrapped, runTcoCalculation]);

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

  // URL 1-klik membawa seluruh parameter simulasi TCO ke Kalkulator Waktu Balik Modal (PBI 22)
  const paybackHref = useMemo(() => {
    const qs = new URLSearchParams({
      from: "tco",
      years: ownershipYears,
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
    return `/kalkulator/balik-modal?${qs.toString()}`;
  }, [
    ownershipYears,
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

  const parsedYears = Math.max(1, Math.min(15, Number(ownershipYears) || 5));
  const parsedDist = Math.max(0, Number(dailyDistanceKm) || 0);
  const projectedTotalKm = parsedDist * 365 * parsedYears;

  const maxTotalTco = result
    ? Math.max(result.ice.totalCostIdr, result.ev.totalCostIdr, 1)
    : 1;

  const maxYearlyCum = result
    ? Math.max(
        ...result.yearlyProjection.map((p) =>
          Math.max(p.iceCumulativeIdr, p.evCumulativeIdr)
        ),
        1
      )
    : 1;

  const componentColors: Record<string, string> = {
    purchase: "bg-[#2563EB]",
    energy: "bg-[#0EA5E9]",
    maintenance: "bg-[#8B5CF6]",
    tax: "bg-[#F59E0B]",
    battery: "bg-[#EC4899]",
  };

  const componentColorsIce: Record<string, string> = {
    purchase: "bg-slate-600",
    energy: "bg-slate-400",
    maintenance: "bg-purple-400",
    tax: "bg-amber-400",
    battery: "bg-pink-400",
  };

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-bold text-[#2563EB]">
              Total Cost of Ownership (TCO) · Jangka Panjang
            </span>
            <h1 className="mt-2 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Perbandingan Total Biaya Kepemilikan BBM vs EV
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm">
              Hitung dan bandingkan seluruh komponen biaya kendaraan BBM vs kendaraan listrik — mulai dari
              harga beli awal, potongan insentif EV, biaya energi, perawatan, hingga pajak tahunan selama
              periode kepemilikan pilihan Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              data-testid="tco-print-btn"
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
              href={paybackHref}
              data-testid="tco-to-payback-link"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              Analisis Balik Modal →
            </Link>
            <Link
              href="/katalog"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              Lihat Katalog EV →
            </Link>
          </div>
        </div>

        {/* Info Banner Sinkronisasi dari Balik Modal */}
        {syncedFromPayback && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#2563EB]/25 bg-[#EEF5FF] px-4 py-3 text-xs text-slate-800 print:hidden">
            <span>
              <strong className="text-[#2563EB]">Tersinkronisasi:</strong> Parameter kendaraan,
              jarak, tarif, dan periode dibawa otomatis dari halaman Analisis Balik Modal.
            </span>
            <button
              type="button"
              onClick={() => setSyncedFromPayback(false)}
              className="shrink-0 text-[11px] font-bold text-[#2563EB] hover:underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Pesan Validasi / Error */}
        {errorMsg && (
          <div
            role="alert"
            data-testid="tco-error-alert"
            className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-red-200 text-xs font-extrabold text-red-800">
              !
            </span>
            <div>
              <p className="font-bold text-red-900">Input Parameter Tidak Valid</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[345px_1fr] print:grid-cols-1">
          {/* KOLOM KIRI: Form Pemilihan Periode & Parameter Komponen Biaya (KEL2-179 & KEL2-180) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runTcoCalculation();
            }}
            noValidate
            className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs print:hidden"
          >
            {/* 1. PERIODE KEPEMILIKAN (KEL2-179) */}
            <div className="rounded-xl border border-[#2563EB]/20 bg-[#EEF5FF]/50 p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tco-years-input"
                  className="text-xs font-extrabold text-slate-900"
                >
                  Periode Kepemilikan
                </label>
                <span
                  data-testid="tco-years-badge"
                  className="num rounded-lg bg-[#2563EB] px-2.5 py-0.5 text-xs font-extrabold text-white"
                >
                  {ownershipYears || "0"} Tahun
                </span>
              </div>

              {/* Preset Cepat Periode */}
              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                {PERIOD_PRESETS.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    data-testid={`tco-period-preset-${yr}`}
                    onClick={() => setOwnershipYears(String(yr))}
                    className={`h-8 rounded-lg text-xs font-bold transition ${
                      Number(ownershipYears) === yr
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
                data-testid="tco-years-slider"
                min="1"
                max="15"
                step="1"
                value={parsedYears}
                onChange={(e) => setOwnershipYears(e.target.value)}
                className="mt-3 h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    id="tco-years-input"
                    data-testid="tco-years-input"
                    type="number"
                    min="1"
                    max="15"
                    value={ownershipYears}
                    onChange={(e) => setOwnershipYears(e.target.value)}
                    className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold num focus:border-[#2563EB] focus:outline-none"
                  />
                  <span className="text-[11px] font-medium text-slate-600">tahun (1–15)</span>
                </div>
                <span className="num text-[11px] font-semibold text-[#2563EB]">
                  {projectedTotalKm.toLocaleString("id-ID")} km
                </span>
              </div>
            </div>

            {/* 2. KATEGORI & JARAK TEMPUH */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-800">
                Kategori Kendaraan
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["Motor", "Mobil"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`tco-cat-${cat.toLowerCase()}`}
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

              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="tco-distance-input" className="text-xs font-bold text-slate-800">
                    Jarak tempuh harian
                  </label>
                  <span className="num text-xs font-bold text-[#2563EB]">
                    {parsedDist} km/hari
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="200"
                  step="5"
                  value={Math.min(200, Math.max(10, parsedDist || 10))}
                  onChange={(e) => setDailyDistanceKm(e.target.value)}
                  className="h-2 w-full cursor-pointer accent-[#2563EB]"
                />
                <div className="mt-1.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <input
                      id="tco-distance-input"
                      data-testid="tco-distance-input"
                      type="number"
                      min="1"
                      max="2000"
                      value={dailyDistanceKm}
                      onChange={(e) => setDailyDistanceKm(e.target.value)}
                      className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-500">km/hari</span>
                  </div>
                  <span className="num text-[11px] text-slate-400">
                    {(parsedDist * 365).toLocaleString("id-ID")} km/th
                  </span>
                </div>
              </div>
            </div>

            {/* 3. KOMPONEN KENDARAAN BBM (KEL2-180) */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  Opsi A · Kendaraan BBM
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  Konvensional
                </span>
              </div>

              <select
                data-testid="tco-ice-select"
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

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Harga OTR BBM (Rp)
                  </label>
                  <input
                    data-testid="tco-ice-price-input"
                    type="number"
                    min="1000000"
                    step="500000"
                    value={icePurchasePrice}
                    onChange={(e) => setIcePurchasePrice(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Konsumsi (km/liter)
                  </label>
                  <input
                    data-testid="tco-ice-efficiency-input"
                    type="number"
                    min="1"
                    step="0.5"
                    value={iceKmPerLiter}
                    onChange={(e) => setIceKmPerLiter(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[10px] font-semibold text-slate-500">
                    Jenis BBM
                  </label>
                  <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563EB]">
                    Tarif Superadmin
                  </span>
                </div>
                <select
                  data-testid="tco-fuel-select"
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

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Perawatan / th (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    value={iceAnnualMaintenance}
                    onChange={(e) => setIceAnnualMaintenance(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Pajak STNK / th (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="25000"
                    value={iceAnnualTax}
                    onChange={(e) => setIceAnnualTax(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 4. KOMPONEN KENDARAAN LISTRIK / EV (KEL2-180) */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#2563EB]">
                  Opsi B · Kendaraan Listrik (EV)
                </span>
                <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                  Listrik
                </span>
              </div>

              <select
                data-testid="tco-ev-select"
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

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Harga OTR EV (Rp)
                  </label>
                  <input
                    data-testid="tco-ev-price-input"
                    type="number"
                    min="1000000"
                    step="500000"
                    value={evPurchasePrice}
                    onChange={(e) => setEvPurchasePrice(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Konsumsi (kWh/100km)
                  </label>
                  <input
                    data-testid="tco-ev-consumption-input"
                    type="number"
                    min="0.5"
                    step="0.1"
                    value={evConsumptionKwh100km}
                    onChange={(e) => setEvConsumptionKwh100km(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num font-semibold focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              {/* Skema Baterai EV: Beli Putus vs Sewa Baterai */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-700">
                    Skema Baterai EV
                  </span>
                  <span className="text-[9px] font-semibold text-slate-400">
                    {vehicleCategory === "Motor" ? "Sewa / Beli Putus" : "Umumnya Beli Putus"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="tco-battery-buyout"
                    onClick={() => {
                      setEvBatteryScheme("BUYOUT");
                    }}
                    className={`h-7 rounded-lg text-[11px] font-bold transition ${
                      evBatteryScheme === "BUYOUT"
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Beli Putus
                  </button>
                  <button
                    type="button"
                    data-testid="tco-battery-rental"
                    onClick={() => {
                      setEvBatteryScheme("RENTAL");
                      if (Number(evBatteryMonthlyRental) <= 0) {
                        setEvBatteryMonthlyRental("200000");
                      }
                    }}
                    className={`h-7 rounded-lg text-[11px] font-bold transition ${
                      evBatteryScheme === "RENTAL"
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Sewa Baterai
                  </button>
                </div>

                {evBatteryScheme === "RENTAL" ? (
                  <div className="mt-2">
                    <label className="mb-1 block text-[10px] font-semibold text-slate-600">
                      Biaya sewa baterai / bulan (Rp)
                    </label>
                    <input
                      data-testid="tco-battery-rental-input"
                      type="number"
                      min="0"
                      step="25000"
                      value={evBatteryMonthlyRental}
                      onChange={(e) => setEvBatteryMonthlyRental(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">
                      = {formatRupiah((Number(evBatteryMonthlyRental) || 0) * 12)}/th · Garansi baterai seumur hidup selama menyewa.
                    </p>
                  </div>
                ) : (
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-600">
                        Est. ganti baterai (opsional, Rp)
                      </label>
                      {vehicleCategory === "Motor" && (
                        <button
                          type="button"
                          onClick={() =>
                            setEvBatteryReplacementCost(
                              Number(evBatteryReplacementCost) > 0 ? "0" : "7000000"
                            )
                          }
                          className="text-[9px] font-bold text-[#2563EB] hover:underline"
                        >
                          {Number(evBatteryReplacementCost) > 0 ? "Set Rp 0" : "+ Est. Rp 7 jt"}
                        </button>
                      )}
                    </div>
                    <input
                      data-testid="tco-battery-replacement-input"
                      type="number"
                      min="0"
                      step="500000"
                      value={evBatteryReplacementCost}
                      onChange={(e) => setEvBatteryReplacementCost(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">
                      Rp 0/bln (baterai milik sendiri). Isi 0 jika masih tercakup garansi pabrikan.
                    </p>
                  </div>
                )}
              </div>

              {/* Insentif EV Superadmin (PBI 68 — difilter otomatis per kategori Motor/Mobil) */}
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
                  data-testid="tco-incentive-select"
                  value={selectedIncentiveId}
                  onChange={(e) => setSelectedIncentiveId(e.target.value)}
                  className="h-8 w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2 text-xs font-semibold text-slate-800 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="AUTO">Otomatis Terapkan Kebijakan {vehicleCategory} Aktif</option>
                  {filteredIncentives.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.name} ({inc.valueType === "FIXED_AMOUNT" ? formatRupiah(inc.value) : `${inc.value}%`})
                    </option>
                  ))}
                  <option value="NONE">Tanpa Insentif (Harga OTR Normal)</option>
                </select>
                {applicableIncentiveInfo.discountIdr > 0 && (
                  <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                    ✓ Potongan aktif: -{formatRupiah(applicableIncentiveInfo.discountIdr)}
                  </p>
                )}
              </div>

              {/* Tarif Listrik PLN & SPKLU (PBI 69) */}
              <div className="mt-2.5 grid grid-cols-1 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Tarif PLN Rumah (Superadmin)
                  </label>
                  <select
                    data-testid="tco-pln-select"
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
                    data-testid="tco-spklu-select"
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
                    {homeChargingPercentage}% Rumah · {100 - Number(homeChargingPercentage)}% SPKLU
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

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Perawatan EV / th (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    value={evAnnualMaintenance}
                    onChange={(e) => setEvAnnualMaintenance(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-slate-500">
                    Pajak EV / th (PKB 0%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={evAnnualTax}
                    onChange={(e) => setEvAnnualTax(e.target.value)}
                    className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                data-testid="tco-submit-btn"
                className="flex h-10 flex-1 items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                {loading ? "Menghitung..." : "Hitung Total Kepemilikan"}
              </button>
              <button
                type="button"
                data-testid="tco-reset-btn"
                onClick={handleResetDefaults}
                title="Kembalikan semua parameter ke nilai default"
                className="flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                Reset
              </button>
            </div>
          </form>

          {/* KOLOM KANAN: Hasil Perbandingan, Selisih & Rincian Transparan (KEL2-181, 182, 183) */}
          <div className="min-w-0 space-y-6">
            {result ? (
              <>
                {/* 1. Banner Kesimpulan Pilihan Paling Ekonomis (KEL2-183) */}
                <div
                  data-testid="tco-recommendation-banner"
                  className={`rounded-2xl border p-5 shadow-xs ${
                    result.moreEconomicalOption === "EV"
                      ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                      : result.moreEconomicalOption === "ICE"
                      ? "border-amber-200 bg-amber-50/80 text-amber-950"
                      : "border-slate-200 bg-white text-slate-900"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                          result.moreEconomicalOption === "EV"
                            ? "bg-emerald-200/80 text-emerald-900"
                            : result.moreEconomicalOption === "ICE"
                            ? "bg-amber-200/80 text-amber-900"
                            : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        {result.moreEconomicalOption === "EV"
                          ? "✓ Kendaraan Listrik (EV) Lebih Ekonomis"
                          : result.moreEconomicalOption === "ICE"
                          ? "BBM Lebih Rendah untuk Periode Ini"
                          : "Biaya Kepemilikan Setara"}
                      </span>
                      <p className="mt-2 text-sm font-bold leading-relaxed">
                        {result.recommendationSummary}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white/90 px-3.5 py-2.5 text-right shadow-xs">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Titik Impas (Break-Even)
                      </span>
                      <p
                        data-testid="tco-breakeven-label"
                        className="num font-heading text-sm font-extrabold text-slate-900"
                      >
                        {result.breakEvenMonths === 0
                          ? "Langsung Hemat (Tahun ke-0)"
                          : result.breakEvenMonths !== null
                          ? result.breakEvenMonths >= 12
                            ? result.breakEvenMonths % 12 === 0
                              ? `${Math.floor(result.breakEvenMonths / 12)} tahun`
                              : `${Math.floor(result.breakEvenMonths / 12)} th ${
                                  result.breakEvenMonths % 12
                                } bln`
                            : `${result.breakEvenMonths} bulan`
                          : "Belum tercapai"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Tiga Kartu Utama: Total BBM vs Total EV vs Selisih Total Biaya (KEL2-183) */}
                <div className="grid gap-4 sm:grid-cols-3">
                  {/* Total BBM */}
                  <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <span className="text-xs font-medium text-slate-500">
                      Total Biaya BBM ({result.ownershipYears} Tahun)
                    </span>
                    <p
                      data-testid="tco-ice-total"
                      className="mt-1.5 break-words num font-heading text-xl font-extrabold text-slate-900 xl:text-2xl"
                    >
                      {formatRupiah(result.ice.totalCostIdr)}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-600">
                      {result.iceVehicleName}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Rata-rata {formatRupiah(result.ice.costPerMonthIdr)}/bln ·{" "}
                      {formatRupiah(result.ice.costPerKmIdr)}/km
                    </p>
                  </div>

                  {/* Total EV */}
                  <div className="min-w-0 overflow-hidden rounded-2xl border border-[#2563EB]/30 bg-white p-5 shadow-xs">
                    <span className="text-xs font-medium text-[#2563EB]">
                      Total Biaya EV ({result.ownershipYears} Tahun)
                    </span>
                    <p
                      data-testid="tco-ev-total"
                      className="mt-1.5 break-words num font-heading text-xl font-extrabold text-[#2563EB] xl:text-2xl"
                    >
                      {formatRupiah(result.ev.totalCostIdr)}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      {result.evVehicleName}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Rata-rata {formatRupiah(result.ev.costPerMonthIdr)}/bln ·{" "}
                      {formatRupiah(result.ev.costPerKmIdr)}/km
                    </p>
                  </div>

                  {/* Selisih Total Biaya */}
                  <div
                    className={`min-w-0 overflow-hidden rounded-2xl border p-5 shadow-xs ${
                      result.moreEconomicalOption === "EV"
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-amber-200 bg-amber-50/70"
                    }`}
                  >
                    <span
                      className={`text-xs font-bold ${
                        result.moreEconomicalOption === "EV"
                          ? "text-emerald-800"
                          : "text-amber-800"
                      }`}
                    >
                      Selisih Total Biaya ({result.ownershipYears} Th)
                    </span>
                    <p
                      data-testid="tco-difference-total"
                      className={`mt-1.5 break-words num font-heading text-xl font-extrabold xl:text-2xl ${
                        result.moreEconomicalOption === "EV"
                          ? "text-emerald-700"
                          : "text-amber-800"
                      }`}
                    >
                      {formatRupiah(result.absoluteDifferenceIdr)}
                    </p>
                    <p
                      data-testid="tco-savings-pct"
                      className={`mt-1 text-xs font-bold ${
                        result.moreEconomicalOption === "EV"
                          ? "text-emerald-700"
                          : "text-amber-800"
                      }`}
                    >
                      {result.moreEconomicalOption === "EV"
                        ? `EV lebih hemat ${formatNumberId(result.savingsPercentage, 1)}%`
                        : result.moreEconomicalOption === "ICE"
                        ? `BBM lebih rendah ${formatNumberId(result.savingsPercentage, 1)}%`
                        : "0% (Setara)"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {result.annualOperationalSavingsIdr >= 0
                        ? "Hemat operasional:"
                        : "Selisih operasional:"}{" "}
                      {formatRupiah(result.annualOperationalSavingsIdr)}/th
                    </p>
                  </div>
                </div>

                {/* 3. Visual Komposisi Komponen Biaya (Stacked Bar Transparan — KEL2-182) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Komposisi Total Biaya Kepemilikan ({result.ownershipYears} Tahun)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Proporsi harga beli awal, energi, perawatan, pajak, dan baterai pada total jarak{" "}
                        <strong className="num text-slate-700">
                          {result.totalDistanceKm.toLocaleString("id-ID")} km
                        </strong>
                        .
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4">
                    {/* Bar BBM */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          BBM · {result.iceVehicleName}
                        </span>
                        <span className="num font-extrabold text-slate-900">
                          {formatRupiah(result.ice.totalCostIdr)}
                        </span>
                      </div>
                      <div className="flex h-7 w-full overflow-hidden rounded-xl bg-slate-100">
                        {result.components.map((comp) => {
                          const widthPct = (comp.iceTotalIdr / maxTotalTco) * 100;
                          if (widthPct <= 0) return null;
                          return (
                            <div
                              key={comp.key}
                              style={{ width: `${widthPct}%` }}
                              title={`${comp.label}: ${formatRupiah(comp.iceTotalIdr)} (${comp.iceSharePct}%)`}
                              className={`h-full transition-all duration-300 ${
                                componentColorsIce[comp.key] || "bg-slate-500"
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Bar EV */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#2563EB]">
                          EV · {result.evVehicleName}
                        </span>
                        <span className="num font-extrabold text-[#2563EB]">
                          {formatRupiah(result.ev.totalCostIdr)}
                        </span>
                      </div>
                      <div className="flex h-7 w-full overflow-hidden rounded-xl bg-slate-100">
                        {result.components.map((comp) => {
                          const widthPct = (comp.evTotalIdr / maxTotalTco) * 100;
                          if (widthPct <= 0) return null;
                          return (
                            <div
                              key={comp.key}
                              style={{ width: `${widthPct}%` }}
                              title={`${comp.label}: ${formatRupiah(comp.evTotalIdr)} (${comp.evSharePct}%)`}
                              className={`h-full transition-all duration-300 ${
                                componentColors[comp.key] || "bg-[#2563EB]"
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Legenda Warna Komponen */}
                  <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
                      Harga Beli Awal (Bersih)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#0EA5E9]" />
                      Biaya Energi ({result.ownershipYears} th)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
                      Perawatan &amp; Servis
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" />
                      Pajak Tahunan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#EC4899]" />
                      Biaya Baterai ({result.ev.batteryScheme === "RENTAL" ? "Sewa" : "Beli Putus"})
                    </span>
                  </div>
                </div>

                {/* 4. Tabel Rincian Komponen Biaya Secara Transparan (KEL2-182) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Rincian Komponen Biaya Secara Transparan
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Setiap komponen ditampilkan terbuka lengkap dengan dasar perhitungannya.
                      </p>
                    </div>
                    {result.ev.incentiveDiscountIdr > 0 && (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        Insentif EV: -{formatRupiah(result.ev.incentiveDiscountIdr)}
                      </span>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table
                      data-testid="tco-breakdown-table"
                      className="w-full min-w-[600px] text-left text-xs"
                    >
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400">
                          <th className="pb-2.5 font-semibold">Komponen Biaya</th>
                          <th className="pb-2.5 text-right font-semibold text-slate-700">
                            Kendaraan BBM
                          </th>
                          <th className="pb-2.5 text-right font-semibold text-[#2563EB]">
                            Kendaraan EV
                          </th>
                          <th className="pb-2.5 text-right font-semibold text-emerald-700">
                            Selisih (BBM - EV)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.components.map((comp) => (
                          <tr key={comp.key} data-testid={`tco-component-row-${comp.key}`}>
                            <td className="py-3 pr-4 align-top">
                              <div className="font-bold text-slate-900">{comp.label}</div>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                                {comp.description}
                              </p>
                            </td>
                            <td className="num py-3 text-right align-top">
                              <div className="font-semibold text-slate-800">
                                {formatRupiah(comp.iceTotalIdr)}
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {formatNumberId(comp.iceSharePct, 1)}% dari TCO
                              </span>
                            </td>
                            <td className="num py-3 text-right align-top">
                              <div className="font-semibold text-[#2563EB]">
                                {formatRupiah(comp.evTotalIdr)}
                              </div>
                              <span className="text-[10px] text-slate-400">
                                {formatNumberId(comp.evSharePct, 1)}% dari TCO
                              </span>
                            </td>
                            <td className="num py-3 text-right align-top">
                              <span
                                className={`font-bold ${
                                  comp.differenceIdr > 0
                                    ? "text-emerald-700"
                                    : comp.differenceIdr < 0
                                    ? "text-amber-700"
                                    : "text-slate-500"
                                }`}
                              >
                                {comp.differenceIdr > 0
                                  ? `EV hemat ${formatRupiah(comp.differenceIdr)}`
                                  : comp.differenceIdr < 0
                                  ? `EV +${formatRupiah(Math.abs(comp.differenceIdr))}`
                                  : "Rp 0"}
                              </span>
                            </td>
                          </tr>
                        ))}

                        {/* Baris TOTAL TCO */}
                        <tr className="bg-[#F8FAFC] font-extrabold">
                          <td className="py-3.5 pl-2 font-heading text-sm text-slate-900">
                            TOTAL BIAYA KEPEMILIKAN ({result.ownershipYears} TAHUN)
                          </td>
                          <td className="num py-3.5 text-right font-heading text-sm text-slate-900">
                            {formatRupiah(result.ice.totalCostIdr)}
                          </td>
                          <td className="num py-3.5 text-right font-heading text-sm text-[#2563EB]">
                            {formatRupiah(result.ev.totalCostIdr)}
                          </td>
                          <td
                            className={`num py-3.5 pr-2 text-right font-heading text-sm ${
                              result.totalDifferenceIdr >= 0
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {result.totalDifferenceIdr >= 0
                              ? `Hemat ${formatRupiah(result.absoluteDifferenceIdr)}`
                              : `Selisih -${formatRupiah(result.absoluteDifferenceIdr)}`}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 5. Proyeksi Akumulasi Biaya per Tahun (Tahun 0 s/d Tahun ke-N — KEL2-183) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Proyeksi Akumulasi Biaya per Tahun (Tahun 0 – Tahun {result.ownershipYears})
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Pantau perkembangan total pengeluaran dari tahun pembelian hingga akhir masa
                        kepemilikan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowYearlyTable((v) => !v)}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                    >
                      {showYearlyTable ? "Sembunyikan Tabel" : "Lihat Tabel Tahunan"}
                    </button>
                  </div>

                  {/* Grafik Batang Akumulasi Tahunan */}
                  <div className="mt-6 overflow-x-auto pb-2">
                    <div className="flex min-w-[520px] items-end justify-between gap-2">
                      {result.yearlyProjection.map((pt) => {
                        const iceH = Math.max(
                          14,
                          Math.round((pt.iceCumulativeIdr / maxYearlyCum) * 140)
                        );
                        const evH = Math.max(
                          14,
                          Math.round((pt.evCumulativeIdr / maxYearlyCum) * 140)
                        );
                        return (
                          <div
                            key={pt.year}
                            className="flex flex-1 flex-col items-center"
                          >
                            <div className="flex h-40 items-end gap-1">
                              <div
                                style={{ height: `${iceH}px` }}
                                title={`Tahun ${pt.year} BBM: ${formatRupiah(pt.iceCumulativeIdr)}`}
                                className="w-3.5 rounded-t-md bg-slate-400 transition-all duration-300 sm:w-5"
                              />
                              <div
                                style={{ height: `${evH}px` }}
                                title={`Tahun ${pt.year} EV: ${formatRupiah(pt.evCumulativeIdr)}`}
                                className={`w-3.5 rounded-t-md transition-all duration-300 sm:w-5 ${
                                  pt.evIsCheaper ? "bg-emerald-500" : "bg-[#2563EB]"
                                }`}
                              />
                            </div>
                            <span className="mt-2 text-[11px] font-bold text-slate-600">
                              Th {pt.year}
                            </span>
                            <span className="num text-[9px] text-slate-400">
                              {formatCompactJuta(pt.evCumulativeIdr)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
                      Kumulatif BBM
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
                      Kumulatif EV (sebelum impas)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                      Kumulatif EV (lebih ekonomis dari BBM)
                    </span>
                  </div>

                  {/* Tabel Proyeksi Kumulatif */}
                  {showYearlyTable && (
                    <div className="mt-5 overflow-x-auto border-t border-slate-100 pt-4">
                      <table
                        data-testid="tco-yearly-table"
                        className="w-full min-w-[540px] text-left text-xs"
                      >
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-400">
                            <th className="pb-2 font-semibold">Tahun</th>
                            <th className="pb-2 text-right font-semibold text-slate-700">
                              Kumulatif BBM
                            </th>
                            <th className="pb-2 text-right font-semibold text-[#2563EB]">
                              Kumulatif EV
                            </th>
                            <th className="pb-2 text-right font-semibold text-emerald-700">
                              Selisih Kumulatif
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {result.yearlyProjection.map((pt) => (
                            <tr key={pt.year}>
                              <td className="py-2 font-semibold text-slate-800">
                                {pt.year === 0 ? "Tahun 0 (Beli Awal)" : `Tahun ke-${pt.year}`}
                              </td>
                              <td className="num py-2 text-right text-slate-700">
                                {formatRupiah(pt.iceCumulativeIdr)}
                              </td>
                              <td className="num py-2 text-right font-semibold text-[#2563EB]">
                                {formatRupiah(pt.evCumulativeIdr)}
                              </td>
                              <td
                                className={`num py-2 text-right font-bold ${
                                  pt.cumulativeDifferenceIdr > 0
                                    ? "text-emerald-700"
                                    : pt.cumulativeDifferenceIdr < 0
                                    ? "text-amber-700"
                                    : "text-slate-500"
                                }`}
                              >
                                {pt.cumulativeDifferenceIdr > 0
                                  ? `EV hemat ${formatRupiah(pt.cumulativeDifferenceIdr)}`
                                  : pt.cumulativeDifferenceIdr < 0
                                  ? `BBM lebih rendah ${formatRupiah(
                                      Math.abs(pt.cumulativeDifferenceIdr)
                                    )}`
                                  : "Setara"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 5. PANEL TRANSPARANSI RUMUS & PARAMETER AKTIF (PBI 21) */}
                <div
                  data-testid="tco-formula-panel"
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        Transparansi Perhitungan
                      </span>
                      <h2 className="mt-1.5 font-heading text-base font-extrabold text-slate-900">
                        Rumus &amp; Parameter Aktif TCO ({result.ownershipYears} Tahun)
                      </h2>
                    </div>
                    <Link
                      href={paybackHref}
                      className="text-xs font-bold text-[#2563EB] hover:underline print:hidden"
                    >
                      Bawa hasil ini ke Analisis Balik Modal →
                    </Link>
                  </div>

                  {/* Kotak Rumus */}
                  <div className="mt-4 space-y-2 rounded-xl border border-[#2563EB]/20 bg-[#EEF5FF]/60 p-4 text-xs">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        Rumus TCO Kendaraan BBM (ICE)
                      </span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        TCO BBM = Harga OTR BBM + (Biaya BBM/th + Perawatan/th + Pajak STNK/th) ×{" "}
                        {result.ownershipYears} Tahun
                      </p>
                    </div>
                    <div className="border-t border-[#2563EB]/15 pt-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        Rumus TCO Kendaraan Listrik (EV)
                      </span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        TCO EV = (Harga OTR EV − Insentif) + (Biaya Listrik/th + Perawatan EV/th +
                        Pajak EV/th{" "}
                        {result.ev.batteryScheme === "RENTAL"
                          ? "+ Sewa Baterai/th"
                          : result.ev.totalBatteryCostIdr > 0
                          ? "+ Cadangan Baterai"
                          : ""}
                        ) × {result.ownershipYears} Tahun
                      </p>
                    </div>
                  </div>

                  {/* Grid Parameter Aktif */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Pasangan &amp; Jarak Tempuh
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {result.iceVehicleName} vs {result.evVehicleName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {result.dailyDistanceKm.toLocaleString("id-ID")} km/hari · Total{" "}
                        {result.totalDistanceKm.toLocaleString("id-ID")} km ({result.ownershipYears}{" "}
                        th)
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Harga Beli &amp; Insentif EV
                      </span>
                      <p className="mt-1 num text-xs font-bold text-slate-900">
                        BBM {formatRupiah(result.ice.purchasePriceIdr)} vs EV{" "}
                        {formatRupiah(result.ev.netPurchasePriceIdr)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {result.ev.incentiveDiscountIdr > 0
                          ? `OTR EV ${formatRupiah(result.ev.grossPurchasePriceIdr)} − ${
                              result.evIncentiveLabel || "Insentif"
                            } (${formatRupiah(result.ev.incentiveDiscountIdr)})`
                          : "Tanpa potongan insentif tambahan."}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Parameter Energi BBM
                      </span>
                      <p className="mt-1 num text-xs font-bold text-slate-900">
                        {iceKmPerLiter} km/liter · {formatRupiah(Number(fuelPricePerLiter))}/liter
                      </p>
                      <p className="mt-0.5 num text-[11px] text-slate-500">
                        Biaya BBM: {formatRupiah(result.ice.annualEnergyCostIdr)}/tahun
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Parameter Listrik EV
                      </span>
                      <p className="mt-1 num text-xs font-bold text-slate-900">
                        {evConsumptionKwh100km} kWh/100 km ·{" "}
                        {formatRupiah(Math.round(result.ev.blendedTariffPerKwh))}/kWh
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {homeChargingPercentage}% PLN Rumah + {100 - Number(homeChargingPercentage)}%
                        SPKLU ({formatRupiah(result.ev.annualEnergyCostIdr)}/th)
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Perawatan &amp; Pajak / Tahun
                      </span>
                      <p className="mt-1 num text-xs font-bold text-slate-900">
                        BBM {formatRupiah(result.ice.annualMaintenanceIdr + result.ice.annualTaxIdr)}{" "}
                        vs EV {formatRupiah(result.ev.annualMaintenanceIdr + result.ev.annualTaxIdr)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        EV bebas ganti oli/busi &amp; keringanan PKB 0%.
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Skema Baterai EV
                      </span>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        {result.ev.batteryScheme === "RENTAL"
                          ? `Sewa Baterai (${formatRupiah(result.ev.batteryMonthlyRentalIdr)}/bln)`
                          : "Beli Putus (Milik Sendiri)"}
                      </p>
                      <p className="mt-0.5 num text-[11px] text-slate-500">
                        Total {result.ownershipYears} th:{" "}
                        {formatRupiah(result.ev.totalBatteryCostIdr)}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                {loading
                  ? "Menghitung perbandingan total biaya kepemilikan..."
                  : "Silakan lengkapi parameter periode kepemilikan dan klik Hitung Total Kepemilikan."}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
