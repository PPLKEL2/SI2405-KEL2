"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, formatNumberId, formatRupiah } from "@/lib/api";
import { saveSimulationSnapshot } from "@/lib/simulation-store";

interface EvModel {
  id: string;
  brand: string;
  modelName: string;
  category: string;
  batteryKwh: number;
  acChargerKw: number;
  chargerType?: string;
}

interface HomeChargerOption {
  id: string;
  ownerMitraName: string;
  brand: string;
  modelName: string;
  chargerPowerKw: number;
  connectorType: string;
  devicePriceIdr: number;
  dataSource: string;
  isActive: boolean;
}

const FALLBACK_EV_MODELS: EvModel[] = [
  {
    id: "ev-alva-one",
    brand: "Alva",
    modelName: "One XP",
    category: "Motor",
    batteryKwh: 2.7,
    acChargerKw: 0.84,
    chargerType: "AC Home Charger 840W",
  },
  {
    id: "ev-polytron-fox-r",
    brand: "Polytron",
    modelName: "Fox-R",
    category: "Motor",
    batteryKwh: 3.74,
    acChargerKw: 0.8,
    chargerType: "AC Portable 800W",
  },
  {
    id: "ev-gesits-g1",
    brand: "Gesits",
    modelName: "G1 DLX",
    category: "Motor",
    batteryKwh: 2.88,
    acChargerKw: 0.45,
    chargerType: "AC Portable 450W",
  },
  {
    id: "ev-united-t1800",
    brand: "United",
    modelName: "T1800",
    category: "Motor",
    batteryKwh: 1.68,
    acChargerKw: 0.45,
    chargerType: "AC Portable 450W",
  },
  {
    id: "ev-wuling-air-ev",
    brand: "Wuling",
    modelName: "Air ev Long Range",
    category: "Mobil",
    batteryKwh: 26.7,
    acChargerKw: 6.6,
    chargerType: "AC Type 2 (6.6 kW)",
  },
  {
    id: "ev-wuling-binguo",
    brand: "Wuling",
    modelName: "BinguoEV 410 km",
    category: "Mobil",
    batteryKwh: 37.9,
    acChargerKw: 7.0,
    chargerType: "AC Wallbox 7 kW",
  },
  {
    id: "ev-byd-atto-3",
    brand: "BYD",
    modelName: "Atto 3 Extended Range",
    category: "Mobil",
    batteryKwh: 60.48,
    acChargerKw: 7.0,
    chargerType: "AC Type 2 (7 kW)",
  },
  {
    id: "ev-hyundai-ioniq-5",
    brand: "Hyundai",
    modelName: "Ioniq 5 Long Range",
    category: "Mobil",
    batteryKwh: 72.6,
    acChargerKw: 11.0,
    chargerType: "AC Type 2 (11 kW)",
  },
];

const PLN_POWER_PRESETS = [
  { va: 450, label: "450 VA — Rumah Tangga R-1" },
  { va: 900, label: "900 VA — Rumah Tangga R-1" },
  { va: 1300, label: "1.300 VA — Rumah Tangga R-1" },
  { va: 2200, label: "2.200 VA — Rumah Tangga R-1" },
  { va: 3500, label: "3.500 VA — Rumah Tangga R-2" },
  { va: 4400, label: "4.400 VA — Rumah Tangga R-2" },
  { va: 5500, label: "5.500 VA — Rumah Tangga R-2" },
  { va: 6600, label: "6.600 VA — Rumah Tangga R-3" },
  { va: 7700, label: "7.700 VA — Rumah Tangga R-3" },
  { va: 11000, label: "11.000 VA — Rumah Tangga R-3 (3 Fasa)" },
];

const POWER_FACTOR = 0.95;
const NEC_CONTINUOUS_LIMIT = 0.80;
const CHARGING_EFFICIENCY = 0.90;
const PLN_TIERS_VA = [900, 1300, 2200, 3500, 4400, 5500, 6600, 7700, 10600, 11000, 13200, 16500, 23000];

const CHARGER_PRESETS_KW = [
  { kw: "0.45", label: "0,45 kW (450 W)" },
  { kw: "0.84", label: "0,84 kW (840 W)" },
  { kw: "1.3", label: "1,3 kW (1.300 W)" },
  { kw: "2.2", label: "2,2 kW (2.200 W)" },
  { kw: "6.6", label: "6,6 kW (6.600 W)" },
  { kw: "7", label: "7,0 kW (7.000 W)" },
  { kw: "11", label: "11,0 kW (11.000 W)" },
];

export default function HomeChargingFeasibilityPage() {
  const { user } = useAuth();
  const [evModels, setEvModels] = useState<EvModel[]>(FALLBACK_EV_MODELS);
  const [selectedEvId, setSelectedEvId] = useState<string>("ev-alva-one");
  const [homeChargers, setHomeChargers] = useState<HomeChargerOption[]>([]);
  const [selectedHomeChargerId, setSelectedHomeChargerId] = useState<string>("manual");

  const [homePowerInput, setHomePowerInput] = useState<string>("2200");
  const [chargerPowerInput, setChargerPowerInput] = useState<string>("0.84");
  const [energyNeededInput, setEnergyNeededInput] = useState<string>("2.7");
  const [householdLoadInput, setHouseholdLoadInput] = useState<string>("0");

  const [tariff900, setTariff900] = useState<number>(1352);
  const [tariff1300To2200, setTariff1300To2200] = useState<number>(1444.7);
  const [tariff3500Up, setTariff3500Up] = useState<number>(1699.53);

  const [manualError, setManualError] = useState<string | null>(null);

  const homePowerRef = useRef<HTMLInputElement | null>(null);
  const chargerPowerRef = useRef<HTMLInputElement | null>(null);
  const energyNeededRef = useRef<HTMLInputElement | null>(null);
  const householdLoadRef = useRef<HTMLInputElement | null>(null);

  const lastHomeRef = useRef<string>("2200");
  const lastChargerRef = useRef<string>("0.84");
  const lastEnergyRef = useRef<string>("2.7");
  const lastLoadRef = useRef<string>("0");

  useEffect(() => {
    if (user?.homePowerVa && Number(user.homePowerVa) > 0) {
      const nextVa = String(user.homePowerVa);
      lastHomeRef.current = nextVa;
      setHomePowerInput(nextVa);
      if (homePowerRef.current) homePowerRef.current.value = nextVa;
    }
  }, [user]);

  useEffect(() => {
    apiFetch<{
      data: { evModels: EvModel[]; energyTariffs: any[]; homeChargers?: HomeChargerOption[] };
    }>("/reference/bootstrap")
      .then((res) => {
        const apiModels = (res.data.evModels || []).filter(
          (m) => Number(m.batteryKwh) > 0 && Number(m.acChargerKw) > 0
        );
        if (apiModels.length > 0) {
          setEvModels(apiModels);
        }
        if (Array.isArray(res.data.homeChargers)) {
          setHomeChargers(res.data.homeChargers.filter((c) => c.isActive));
        }
        const tariffs = res.data.energyTariffs || [];
        const t900 = tariffs.find((t: any) => t.code === "PLN_R1_900VA");
        const t1300 = tariffs.find((t: any) => t.code === "PLN_R1_1300_2200VA");
        const t3500 = tariffs.find((t: any) => t.code === "PLN_R2_3500_5500VA");
        if (t900) setTariff900(Number(t900.pricePerUnit));
        if (t1300) setTariff1300To2200(Number(t1300.pricePerUnit));
        if (t3500) setTariff3500Up(Number(t3500.pricePerUnit));
      })
      .catch(() => {});

    apiFetch<{ data: HomeChargerOption[] }>("/home-chargers")
      .then((res) => {
        if (Array.isArray(res.data)) {
          setHomeChargers(res.data.filter((c) => c.isActive));
        }
      })
      .catch(() => {});
  }, []);

  // ponytail: sync WebDriver element.clear() / send_keys() DOM mutations
  useEffect(() => {
    const timer = setInterval(() => {
      if (homePowerRef.current && homePowerRef.current.value !== lastHomeRef.current) {
        lastHomeRef.current = homePowerRef.current.value;
        setHomePowerInput(homePowerRef.current.value);
        setManualError(null);
      }
      if (chargerPowerRef.current && chargerPowerRef.current.value !== lastChargerRef.current) {
        lastChargerRef.current = chargerPowerRef.current.value;
        setChargerPowerInput(chargerPowerRef.current.value);
        setManualError(null);
      }
      if (energyNeededRef.current && energyNeededRef.current.value !== lastEnergyRef.current) {
        lastEnergyRef.current = energyNeededRef.current.value;
        setEnergyNeededInput(energyNeededRef.current.value);
        setManualError(null);
      }
      if (householdLoadRef.current && householdLoadRef.current.value !== lastLoadRef.current) {
        lastLoadRef.current = householdLoadRef.current.value;
        setHouseholdLoadInput(householdLoadRef.current.value);
        setManualError(null);
      }
    }, 80);
    return () => clearInterval(timer);
  }, []);

  const syncHomePower = (val: string) => {
    lastHomeRef.current = val;
    setHomePowerInput(val);
    setManualError(null);
    if (homePowerRef.current) homePowerRef.current.value = val;
  };

  const syncChargerPower = (val: string) => {
    lastChargerRef.current = val;
    setChargerPowerInput(val);
    setManualError(null);
    if (chargerPowerRef.current) chargerPowerRef.current.value = val;
  };

  const syncEnergyNeeded = (val: string) => {
    lastEnergyRef.current = val;
    setEnergyNeededInput(val);
    setManualError(null);
    if (energyNeededRef.current) energyNeededRef.current.value = val;
  };

  const syncHouseholdLoad = (val: string) => {
    lastLoadRef.current = val;
    setHouseholdLoadInput(val);
    setManualError(null);
    if (householdLoadRef.current) householdLoadRef.current.value = val;
  };

  const handleSelectModel = (modelId: string) => {
    setSelectedEvId(modelId);
    if (modelId === "custom") return;
    const found =
      evModels.find((m) => m.id === modelId) ||
      FALLBACK_EV_MODELS.find((m) => m.id === modelId);
    if (found) {
      if (selectedHomeChargerId === "manual") {
        syncChargerPower(String(found.acChargerKw));
      }
      syncEnergyNeeded(String(found.batteryKwh));
    }
  };

  const selectedHomeCharger =
    selectedHomeChargerId !== "manual"
      ? homeChargers.find((c) => c.id === selectedHomeChargerId) || null
      : null;

  const handleSelectHomeCharger = (chargerId: string) => {
    setSelectedHomeChargerId(chargerId);
    if (chargerId === "manual") return;
    const found = homeChargers.find((c) => c.id === chargerId);
    if (found) {
      syncChargerPower(String(found.chargerPowerKw));
    }
  };

  const handleCalculateClick = () => {
    const rawHome = homePowerRef.current ? homePowerRef.current.value : homePowerInput;
    const rawCharger = chargerPowerRef.current ? chargerPowerRef.current.value : chargerPowerInput;
    const rawEnergy = energyNeededRef.current ? energyNeededRef.current.value : energyNeededInput;
    const rawLoad = householdLoadRef.current ? householdLoadRef.current.value : householdLoadInput;

    lastHomeRef.current = rawHome;
    lastChargerRef.current = rawCharger;
    lastEnergyRef.current = rawEnergy;
    lastLoadRef.current = rawLoad;

    setHomePowerInput(rawHome);
    setChargerPowerInput(rawCharger);
    setEnergyNeededInput(rawEnergy);
    setHouseholdLoadInput(rawLoad);

    if (rawHome.trim() === "" || !Number.isFinite(Number(rawHome)) || Number(rawHome) <= 0) {
      setManualError("Daya listrik rumah wajib diisi angka lebih besar dari 0 VA.");
      return;
    }
    if (rawCharger.trim() === "" || !Number.isFinite(Number(rawCharger)) || Number(rawCharger) <= 0) {
      setManualError("Daya charger wajib diisi angka lebih besar dari 0 kW (atau Watt).");
      return;
    }
    if (rawEnergy.trim() === "" || !Number.isFinite(Number(rawEnergy)) || Number(rawEnergy) <= 0) {
      setManualError("Kebutuhan energi wajib diisi angka lebih besar dari 0 kWh.");
      return;
    }
    if (rawLoad.trim() !== "" && (!Number.isFinite(Number(rawLoad)) || Number(rawLoad) < 0)) {
      setManualError("Beban peralatan rumah tangga tidak boleh bernilai negatif.");
      return;
    }
    setManualError(null);
  };

  const rawHome = homePowerInput.trim();
  const parsedHome = Number(rawHome);
  const rawCharger = chargerPowerInput.trim();
  const parsedCharger = Number(rawCharger);
  const rawEnergy = energyNeededInput.trim();
  const parsedEnergy = Number(rawEnergy);
  const rawLoad = householdLoadInput.trim();
  const parsedLoad = rawLoad === "" ? 0 : Number(rawLoad);

  const validationError =
    manualError ||
    (rawHome === ""
      ? "Daya listrik rumah wajib diisi."
      : !Number.isFinite(parsedHome) || parsedHome <= 0
      ? "Daya listrik rumah harus diisi angka lebih besar dari 0 VA."
      : rawCharger === ""
      ? "Daya charger wajib diisi."
      : !Number.isFinite(parsedCharger) || parsedCharger <= 0
      ? "Daya charger harus diisi angka lebih besar dari 0 kW (atau Watt)."
      : rawEnergy === ""
      ? "Kebutuhan energi wajib diisi."
      : !Number.isFinite(parsedEnergy) || parsedEnergy <= 0
      ? "Kebutuhan energi harus diisi angka lebih besar dari 0 kWh."
      : !Number.isFinite(parsedLoad) || parsedLoad < 0
      ? "Beban peralatan rumah tangga tidak boleh bernilai negatif."
      : null);

  // ponytail: dual-unit normalization (VA/Watt >= 100 vs kVA/kW < 100)
  const homePowerVa = !validationError
    ? parsedHome < 100
      ? Math.round(parsedHome * 1000)
      : Math.round(parsedHome)
    : 2200;

  const chargerPowerKw = !validationError
    ? parsedCharger >= 100
      ? parsedCharger / 1000
      : parsedCharger
    : 0.84;
  const chargerPowerWatt = Math.round(chargerPowerKw * 1000);

  const energyNeededKwh = !validationError ? parsedEnergy : 2.7;
  const householdLoadWatt = !validationError ? Math.round(parsedLoad) : 0;

  const totalLoadWatt = chargerPowerWatt + householdLoadWatt;
  const maxCapacityWatt = Math.round(homePowerVa * POWER_FACTOR);
  const safeLimitWatt = Math.round(maxCapacityWatt * NEC_CONTINUOUS_LIMIT);
  const remainingPowerWatt = maxCapacityWatt - totalLoadWatt;
  const deficitWatt = Math.max(0, totalLoadWatt - maxCapacityWatt);
  const utilizationPct = maxCapacityWatt > 0 ? (totalLoadWatt / maxCapacityWatt) * 100 : 0;
  const chargerSharePct = maxCapacityWatt > 0 ? Math.min(100, (chargerPowerWatt / maxCapacityWatt) * 100) : 0;
  const householdSharePct =
    maxCapacityWatt > 0
      ? Math.min(100 - chargerSharePct, (householdLoadWatt / maxCapacityWatt) * 100)
      : 0;

  // KEL2-170: Estimasi waktu charging realistis (efisiensi konversi AC-DC ~90%)
  const plnEnergyConsumedKwh = energyNeededKwh / CHARGING_EFFICIENCY;
  const rawHours = chargerPowerKw > 0 ? energyNeededKwh / (chargerPowerKw * CHARGING_EFFICIENCY) : 0;
  const totalMinutes = Math.max(1, Math.round(rawHours * 60));
  const hoursPart = Math.floor(totalMinutes / 60);
  const minutesPart = totalMinutes % 60;
  const durationFormatted =
    hoursPart === 0
      ? `${minutesPart} menit`
      : minutesPart === 0
      ? `${hoursPart} jam`
      : `${hoursPart} jam ${minutesPart} menit`;

  // KEL2-171, KEL2-172, KEL2-173: Status 3 tingkat kelayakan daya (AMAN, WASPADA, OVERLOAD)
  const isOverloaded = totalLoadWatt > maxCapacityWatt;
  const isWarningZone = !isOverloaded && totalLoadWatt > safeLimitWatt;
  const isSafe = totalLoadWatt <= safeLimitWatt;
  const hasOverloadRisk = isOverloaded || isWarningZone;
  const isCharger7kw = chargerPowerWatt >= 6900 && chargerPowerWatt <= 7400;

  const requiredMinVa = Math.ceil(totalLoadWatt / (NEC_CONTINUOUS_LIMIT * POWER_FACTOR));
  const recommendedPlnVa =
    PLN_TIERS_VA.find((tier) => tier >= requiredMinVa) ||
    Math.ceil(requiredMinVa / 1000) * 1000;

  const activePlnTariff =
    homePowerVa <= 900
      ? tariff900
      : homePowerVa <= 2200
      ? tariff1300To2200
      : tariff3500Up;
  const estimatedSessionCostIdr = Math.round(plnEnergyConsumedKwh * activePlnTariff);

  const selectedModel =
    evModels.find((m) => m.id === selectedEvId) ||
    FALLBACK_EV_MODELS.find((m) => m.id === selectedEvId);

  const isFullChargeTarget = Boolean(
    selectedModel && energyNeededKwh >= selectedModel.batteryKwh * 0.99
  );

  const matchedPresetVa = PLN_POWER_PRESETS.some((p) => p.va === homePowerVa)
    ? String(homePowerVa)
    : "custom";

  useEffect(() => {
    if (validationError) return;
    const status = isOverloaded
      ? "TIDAK_CUKUP"
      : isWarningZone
      ? "CUKUP_BERISIKO"
      : "CUKUP";
    const statusLabel = isOverloaded
      ? "OVERLOAD / MCB TRIP — Daya Rumah Tidak Memadai"
      : isWarningZone
      ? "WASPADA — Melewati Batas Aman 80%"
      : "AMAN — Layak untuk Charging di Rumah";
    const timer = setTimeout(() => {
      saveSimulationSnapshot({
        module: "home_charging",
        scenarioName: `Charging Rumah ${homePowerVa.toLocaleString("id-ID")} VA (${selectedModel ? `${selectedModel.brand} ${selectedModel.modelName}` : `${chargerPowerKw} kW`})`,
        vehicleSummary: selectedModel
          ? {
              evName: `${selectedModel.brand} ${selectedModel.modelName}`,
              category: selectedModel.category === "Mobil" ? "Mobil" : "Motor",
            }
          : undefined,
        inputs: {
          homePowerVa,
          chargerPowerKw,
          energyNeededKwh,
          householdLoadWatt,
          evModelId: selectedModel?.id,
        },
        result: {
          homePowerVa,
          homePowerKw: Number((homePowerVa / 1000).toFixed(2)),
          safeLimitWatt,
          chargerPowerKw: Number(chargerPowerKw.toFixed(3)),
          chargerPowerWatt,
          householdLoadWatt,
          totalLoadWatt,
          remainingPowerWatt,
          deficitWatt,
          utilizationPercentage: Number(utilizationPct.toFixed(1)),
          energyNeededKwh: Number(energyNeededKwh.toFixed(2)),
          estimatedHours: Number(rawHours.toFixed(2)),
          estimatedMinutesTotal: totalMinutes,
          durationFormatted,
          isSufficient: !isOverloaded,
          hasOverloadRisk,
          isOverloaded,
          status,
          statusLabel,
          overloadWarning: hasOverloadRisk
            ? `Utilisasi daya mencapai ${utilizationPct.toFixed(1)}% dari kapasitas ${homePowerVa.toLocaleString("id-ID")} VA.`
            : null,
          recommendedPlnVa,
          estimatedChargingCostIdr: estimatedSessionCostIdr,
        },
      });
    }, 450);
    return () => clearTimeout(timer);
  }, [
    validationError,
    homePowerVa,
    chargerPowerKw,
    chargerPowerWatt,
    energyNeededKwh,
    householdLoadWatt,
    totalLoadWatt,
    safeLimitWatt,
    remainingPowerWatt,
    deficitWatt,
    utilizationPct,
    rawHours,
    totalMinutes,
    durationFormatted,
    isOverloaded,
    isWarningZone,
    hasOverloadRisk,
    recommendedPlnVa,
    estimatedSessionCostIdr,
    selectedModel,
  ]);

  return (
    <AppShell>
      <div className="mx-auto w-full">
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Kelayakan &amp; Estimasi Waktu Charging di Rumah
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Cek apakah kapasitas meteran listrik rumah (VA) memadai untuk mengisi daya EV, hitung durasi pengisian, dan deteksi dini risiko overload (MCB trip).
          </p>
        </div>

        {validationError && (
          <div
            data-testid="validation-message"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            {validationError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          {/* Kolom Kiri: Form Input Daya Rumah, Daya Charger & Kebutuhan Energi (KEL2-169) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCalculateClick();
            }}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* 1. Daya Listrik Rumah */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="home-power-input"
                  className="text-xs font-bold text-slate-800"
                >
                  1. Daya listrik rumah (VA / Watt)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {homePowerVa.toLocaleString("id-ID")} VA
                </span>
              </div>

              <select
                id="home-power-select"
                data-testid="home-power-select"
                value={matchedPresetVa}
                onChange={(e) => {
                  if (e.target.value !== "custom") {
                    syncHomePower(e.target.value);
                  }
                }}
                className="mb-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {PLN_POWER_PRESETS.map((preset) => (
                  <option key={preset.va} value={String(preset.va)}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">Input Daya Rumah Manual (VA)</option>
              </select>

              <div className="flex items-center gap-2">
                <input
                  id="home-power-input"
                  ref={homePowerRef}
                  type="number"
                  min="1"
                  step="50"
                  data-testid="home-power-input"
                  defaultValue="2200"
                  onInput={(e) => syncHomePower((e.target as HTMLInputElement).value)}
                  onChange={(e) => syncHomePower(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="shrink-0 text-xs font-medium text-slate-500">VA</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {[900, 1300, 2200, 3500, 5500, 7700].map((va) => (
                  <button
                    key={va}
                    type="button"
                    onClick={() => syncHomePower(String(va))}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      homePowerVa === va
                        ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {va.toLocaleString("id-ID")} VA
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Batas aman beban kontinu MCB (80%):{" "}
                <strong className="num text-slate-700">
                  {safeLimitWatt.toLocaleString("id-ID")} W
                </strong>
              </p>
            </div>

            {/* 2. Referensi Unit EV (Opsional mempercepat pengisian) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor="ev-model-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Referensi unit kendaraan EV (opsional)
              </label>
              <select
                id="ev-model-select"
                data-testid="ev-model-select"
                value={selectedEvId}
                onChange={(e) => handleSelectModel(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {evModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.modelName} ({m.category} · {m.batteryKwh} kWh · Charger {m.acChargerKw} kW)
                  </option>
                ))}
                <option value="custom">Kustom / Masukkan Manual</option>
              </select>
            </div>

            {/* 3. Daya Charger EV + Pilihan Produk Home Charger (PBI 27) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-3">
                <label
                  htmlFor="home-charger-select"
                  className="mb-1.5 block text-xs font-bold text-slate-800"
                >
                  Pilihan produk home charger aktif (opsional)
                </label>
                <select
                  id="home-charger-select"
                  data-testid="home-charger-select"
                  value={selectedHomeCharger ? selectedHomeCharger.id : "manual"}
                  onChange={(e) => handleSelectHomeCharger(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="manual">Masukkan Daya Charger Manual</option>
                  {homeChargers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.brand} {c.modelName} ({formatNumberId(c.chargerPowerKw, 2)} kW · {c.connectorType})
                    </option>
                  ))}
                </select>
                {selectedHomeCharger && (
                  <div
                    data-testid="selected-home-charger-info"
                    className="mt-2 rounded-xl border border-blue-200 bg-[#EEF5FF]/70 p-3 text-[11px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">
                          {selectedHomeCharger.brand} {selectedHomeCharger.modelName}
                        </p>
                        <p className="text-slate-600">
                          {formatNumberId(selectedHomeCharger.chargerPowerKw, 2)} kW ·{" "}
                          {selectedHomeCharger.connectorType}
                        </p>
                      </div>
                      <span
                        data-testid="selected-home-charger-price"
                        className="num shrink-0 rounded-lg bg-white px-2 py-1 font-extrabold text-[#1E40AF] border border-blue-200"
                      >
                        {formatRupiah(selectedHomeCharger.devicePriceIdr)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-slate-500">
                      Harga perangkat sebagai informasi saja (belum termasuk instalasi, bukan transaksi pembelian). Sumber: {selectedHomeCharger.dataSource} · {selectedHomeCharger.ownerMitraName}.
                    </p>
                  </div>
                )}
              </div>

              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="charger-power-input"
                  className="text-xs font-bold text-slate-800"
                >
                  2. Daya charger EV (kW atau Watt)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {formatNumberId(chargerPowerKw, 2)} kW ({chargerPowerWatt.toLocaleString("id-ID")} W)
                </span>
              </div>

              {selectedHomeCharger && (
                <div className="mb-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      className="text-slate-500"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Terkunci sesuai produk charger
                  </span>
                  <button
                    type="button"
                    data-testid="unlock-manual-charger-btn"
                    onClick={() => setSelectedHomeChargerId("manual")}
                    className="font-bold text-[#2563EB] hover:underline"
                  >
                    Buka Mode Manual
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  id="charger-power-input"
                  ref={chargerPowerRef}
                  type="number"
                  min="0.1"
                  step="0.05"
                  data-testid="charger-power-input"
                  defaultValue="0.84"
                  disabled={Boolean(selectedHomeCharger)}
                  onInput={(e) => {
                    if (selectedHomeCharger) return;
                    setSelectedEvId("custom");
                    syncChargerPower((e.target as HTMLInputElement).value);
                  }}
                  onChange={(e) => {
                    if (selectedHomeCharger) return;
                    setSelectedEvId("custom");
                    syncChargerPower(e.target.value);
                  }}
                  className={`h-9 w-full rounded-xl border px-3 text-xs font-semibold num focus:outline-none ${
                    selectedHomeCharger
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                      : "border-slate-200 bg-white text-slate-900 focus:border-[#2563EB]"
                  }`}
                />
                <span className="shrink-0 text-xs font-medium text-slate-500">kW / W</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {CHARGER_PRESETS_KW.map((item) => (
                  <button
                    key={item.kw}
                    type="button"
                    disabled={Boolean(selectedHomeCharger)}
                    onClick={() => {
                      if (selectedHomeCharger) return;
                      setSelectedEvId("custom");
                      syncChargerPower(item.kw);
                    }}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      selectedHomeCharger
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                        : Math.abs(chargerPowerKw - Number(item.kw)) < 0.01
                        ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Mendukung satuan kW (mis. 0,84 atau 7) maupun Watt (mis. 840 atau 7000).
              </p>
            </div>

            {/* 4. Kebutuhan Energi (kWh) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="energy-needed-input"
                  className="text-xs font-bold text-slate-800"
                >
                  3. Kebutuhan energi pengisian (kWh)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {formatNumberId(energyNeededKwh, 2)} kWh
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="energy-needed-input"
                  ref={energyNeededRef}
                  type="number"
                  min="0.1"
                  step="0.1"
                  data-testid="energy-needed-input"
                  defaultValue="2.7"
                  onInput={(e) => syncEnergyNeeded((e.target as HTMLInputElement).value)}
                  onChange={(e) => syncEnergyNeeded(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="shrink-0 text-xs font-medium text-slate-500">kWh</span>
              </div>

              {selectedModel && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { label: "Isi 50%", factor: 0.5 },
                    { label: "20% → 80% (60%)", factor: 0.6 },
                    { label: "0% → 100% Penuh", factor: 1.0 },
                  ].map((preset) => {
                    const targetKwh = Number((selectedModel.batteryKwh * preset.factor).toFixed(2));
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => syncEnergyNeeded(String(targetKwh))}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          Math.abs(energyNeededKwh - targetKwh) < 0.05
                            ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {preset.label} ({formatNumberId(targetKwh, 2)} kWh)
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 5. Beban Listrik Rumah Tangga Aktif Lainnya (Opsional) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="household-load-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Beban rumah aktif lainnya (opsional)
                </label>
                <span className="num text-xs font-bold text-slate-700">
                  {householdLoadWatt.toLocaleString("id-ID")} W
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="household-load-input"
                  ref={householdLoadRef}
                  type="number"
                  min="0"
                  step="50"
                  data-testid="household-load-input"
                  defaultValue="0"
                  onInput={(e) => syncHouseholdLoad((e.target as HTMLInputElement).value)}
                  onChange={(e) => syncHouseholdLoad(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="shrink-0 text-xs font-medium text-slate-500">Watt</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  { w: 0, label: "0 W (Murni Charger)" },
                  { w: 300, label: "300 W (Lampu & Kulkas)" },
                  { w: 600, label: "600 W (+1 AC)" },
                  { w: 1000, label: "1.000 W (+AC & Pompa)" },
                ].map((item) => (
                  <button
                    key={item.w}
                    type="button"
                    onClick={() => syncHouseholdLoad(String(item.w))}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      householdLoadWatt === item.w
                        ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              data-testid="calculate-button"
              onClick={handleCalculateClick}
              className="mt-6 flex h-10 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
            >
              Hitung Kelayakan &amp; Waktu Charging
            </button>
          </form>

          {/* Kolom Kanan: Status Kelayakan, Estimasi Waktu, Evaluasi Daya, & Peringatan Overload */}
          <div className="space-y-6">
            {/* 3 Kartu Hasil Utama (KEL2-170, KEL2-171, KEL2-172) */}
            <div className="grid gap-4 sm:grid-cols-3">
              {/* Kartu 1: Status Kelayakan Charging di Rumah (KEL2-172) */}
              <div
                data-testid="feasibility-status"
                className={`rounded-2xl border p-5 shadow-xs ${
                  isOverloaded
                    ? "border-red-200 bg-red-50/70"
                    : isWarningZone
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-emerald-200 bg-emerald-50/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isOverloaded
                        ? "text-red-800"
                        : isWarningZone
                        ? "text-amber-900"
                        : "text-emerald-800"
                    }`}
                  >
                    Status Daya Rumah
                  </span>
                  <span
                    data-testid="feasibility-badge"
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      isOverloaded
                        ? "bg-red-100 text-red-800"
                        : isWarningZone
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                      {isOverloaded
                        ? "OVERLOAD · MCB TRIP"
                        : isWarningZone
                        ? "WASPADA · > 80%"
                        : "AMAN · ≤ 80% NEC"}
                  </span>
                </div>

                <p
                  className={`mt-2 font-heading text-xl font-extrabold ${
                    isOverloaded
                      ? "text-red-700"
                      : isWarningZone
                      ? "text-amber-800"
                      : "text-[#059669]"
                  }`}
                >
                  {isOverloaded
                    ? "Overload / MCB Trip"
                    : isWarningZone
                    ? "Waspada (> 80% NEC)"
                    : "Aman untuk Cas"}
                </p>

                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    isOverloaded
                      ? "text-red-700"
                      : isWarningZone
                      ? "text-amber-800"
                      : "text-emerald-700"
                  }`}
                >
                  {isOverloaded
                    ? `Defisit ${deficitWatt.toLocaleString("id-ID")} W dari kapasitas efektif ${maxCapacityWatt.toLocaleString("id-ID")} W.`
                    : isWarningZone
                    ? `Terpakai ${formatNumberId(utilizationPct, 1)}% (> batas aman 80% NEC: ${safeLimitWatt.toLocaleString("id-ID")} W).`
                    : `Terpakai ${formatNumberId(utilizationPct, 1)}% dari ${maxCapacityWatt.toLocaleString("id-ID")} W (≤ batas aman 80% NEC).`}
                </p>
              </div>

              {/* Kartu 2: Estimasi Waktu Charging (KEL2-170) */}
              <div
                data-testid="charging-time-result"
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <span className="text-xs font-medium text-slate-500">
                  Estimasi Waktu Charging
                </span>
                <p className="mt-2 num font-heading text-2xl font-extrabold text-slate-900">
                  {durationFormatted}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  <strong className="num text-slate-700">
                    {formatNumberId(rawHours, 2)} jam
                  </strong>{" "}
                  untuk mengisi {formatNumberId(energyNeededKwh, 2)} kWh pada charger{" "}
                  {formatNumberId(chargerPowerKw, 2)} kW.
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Sudah memperhitungkan efisiensi charging ~90% (kehilangan daya konversi AC-DC).
                </p>
                {isFullChargeTarget && (
                  <p className="mt-1 rounded-lg bg-blue-50/70 px-2 py-1 text-[11px] text-slate-600">
                    Target 100%: fase 80%–100% biasanya melambat (<em>trickle charging</em>) sekitar 15–20 menit untuk menjaga kesehatan baterai.
                  </p>
                )}
              </div>

              {/* Kartu 3: Evaluasi Beban & Sisa Daya (KEL2-171) */}
              <div
                data-testid="power-evaluation-result"
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <span className="text-xs font-medium text-slate-500">
                  Total Beban vs Kapasitas Efektif
                </span>
                <p className="mt-2 num font-heading text-2xl font-extrabold text-[#2563EB]">
                  {totalLoadWatt.toLocaleString("id-ID")} W
                  <span className="ml-1.5 text-xs font-semibold text-slate-500">
                    / {maxCapacityWatt.toLocaleString("id-ID")} W
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  {remainingPowerWatt >= 0 ? (
                    <>
                      Sisa kapasitas efektif:{" "}
                      <strong className="num text-slate-800">
                        {remainingPowerWatt.toLocaleString("id-ID")} W
                      </strong>
                    </>
                  ) : (
                    <>
                      Kekurangan daya:{" "}
                      <strong className="num text-red-600">
                        -{deficitWatt.toLocaleString("id-ID")} W
                      </strong>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Panel Peringatan Potensi Overload (KEL2-173) */}
            {hasOverloadRisk ? (
              <div
                data-testid="overload-warning"
                role="alert"
                className={`rounded-2xl border p-5 shadow-xs ${
                  isOverloaded
                    ? "border-red-300 bg-red-50 text-red-900"
                    : "border-amber-300 bg-amber-50 text-amber-950"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl font-bold ${
                      isOverloaded
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    !
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <h3 className="font-heading text-sm font-extrabold">
                      {isOverloaded
                        ? "OVERLOAD / MCB TRIP: Total Beban Melebihi Kapasitas Maksimal Meteran PLN"
                        : "WASPADA: Beban Melewati Batas Aman Kontinu 80% (NEC)"}
                    </h3>
                    <p className="leading-relaxed">
                      {isOverloaded ? (
                        <>
                          Total beban melebihi kapasitas maksimal meteran PLN. MCB dipastikan akan langsung trip (jeglek) saat pengisian dimulai. (Total beban{" "}
                          <strong className="num">{totalLoadWatt.toLocaleString("id-ID")} W</strong> vs kapasitas efektif{" "}
                          <strong className="num">{maxCapacityWatt.toLocaleString("id-ID")} W</strong>, defisit{" "}
                          <strong className="num">{deficitWatt.toLocaleString("id-ID")} W</strong>.)
                        </>
                      ) : (
                        <>
                          MCB tidak langsung trip, tetapi beban (<strong className="num">{totalLoadWatt.toLocaleString("id-ID")} W</strong>,{" "}
                          <strong className="num">{formatNumberId(utilizationPct, 1)}%</strong>) melewati batas aman kontinu 80% (
                          <strong className="num">{safeLimitWatt.toLocaleString("id-ID")} W</strong>). Berisiko membuat MCB panas/trip jika mengecas dalam waktu lama. Disarankan menurunkan ampere charger atau mengurangi beban rumah.
                        </>
                      )}
                    </p>
                    <div className="pt-1 font-semibold">
                      Rekomendasi daya PLN aman (≤ 80%):{" "}
                      <span className="num underline">
                        {recommendedPlnVa.toLocaleString("id-ID")} VA
                      </span>
                      , gunakan charger berdaya lebih rendah, atau lakukan pengisian di{" "}
                      <Link href="/fasilitas/peta" className="underline hover:opacity-80">
                        SPKLU terdekat
                      </Link>
                      .
                    </div>
                    {isCharger7kw && (
                      <div className="mt-2 rounded-xl border border-blue-200 bg-white/80 p-3 text-slate-700">
                        <strong className="text-[#1E40AF]">Catatan Cerdas Charger 7 kW:</strong> Anda dapat memilih daya{" "}
                        <strong>7.700 VA (1 Fasa)</strong> (lewat tambah daya atau pasang meteran baru khusus EV untuk mendapat diskon tarif Home Charging PLN), lalu atur arus charger ke{" "}
                        <strong>24A (~5,3 – 5,5 kW)</strong> agar tetap masuk batas aman 80% tanpa harus naik ke 10.600 / 11.000 VA.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                data-testid="safe-status-notice"
                className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900"
              >
                <div className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-emerald-100 font-bold text-emerald-700">
                    ✓
                  </span>
                  <div className="space-y-1.5">
                    <p>
                      <strong>AMAN:</strong> Daya listrik rumah memadai dan berada di dalam batas aman beban kontinu 80% (NEC). Aman untuk pengisian daya berjam-jam (total beban{" "}
                      <span className="num font-bold">{totalLoadWatt.toLocaleString("id-ID")} W</span> ≤ batas aman{" "}
                      <span className="num font-bold">{safeLimitWatt.toLocaleString("id-ID")} W</span>, margin{" "}
                      <span className="num font-bold">{(safeLimitWatt - totalLoadWatt).toLocaleString("id-ID")} W</span>).
                    </p>
                    {isCharger7kw && (
                      <p className="rounded-lg border border-emerald-200 bg-white/80 px-2.5 py-1.5 text-slate-700">
                        <strong>Catatan Charger 7 kW:</strong> Jika memakai daya <strong>7.700 VA (1 Fasa)</strong> atau meteran khusus EV (tarif diskon Home Charging PLN), atur arus charger ke <strong>24A (~5,3 – 5,5 kW)</strong> untuk menjaga margin aman 80%.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Visualisasi Load Bar Kapasitas Meteran Rumah */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Simulasi Beban Meteran Listrik Rumah ({homePowerVa.toLocaleString("id-ID")} VA)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Aturan kelayakan: beban pengisian kontinu idealnya ≤ 80% kapasitas meteran ({safeLimitWatt.toLocaleString("id-ID")} W).
                  </p>
                </div>
                <span className="num rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                  Utilisasi: {formatNumberId(utilizationPct, 1)}%
                </span>
              </div>

              {/* Progress Bar dengan Garis Penanda 80% */}
              <div className="relative mt-6">
                <div className="flex h-6 w-full overflow-hidden rounded-xl bg-slate-100">
                  <div
                    style={{ width: `${Math.min(100, chargerSharePct)}%` }}
                    className={`h-full transition-all duration-200 ${
                      isOverloaded
                        ? "bg-red-600"
                        : isWarningZone
                        ? "bg-amber-500"
                        : "bg-[#2563EB]"
                    }`}
                    title={`Daya Charger: ${chargerPowerWatt} W`}
                  />
                  {householdLoadWatt > 0 && (
                    <div
                      style={{ width: `${Math.min(100 - Math.min(100, chargerSharePct), householdSharePct)}%` }}
                      className="h-full bg-slate-500 transition-all duration-200"
                      title={`Beban Rumah: ${householdLoadWatt} W`}
                    />
                  )}
                </div>

                {/* Garis Indikator 80% Batas Aman */}
                <div
                  style={{ left: "80%" }}
                  className="pointer-events-none absolute -top-2 bottom-0 border-l-2 border-dashed border-amber-600"
                >
                  <span className="-ml-10 -mt-4 block w-20 text-center text-[10px] font-bold text-amber-700">
                    Batas Aman 80%
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-3 w-3 rounded-sm ${
                        isOverloaded
                          ? "bg-red-600"
                          : isWarningZone
                          ? "bg-amber-500"
                          : "bg-[#2563EB]"
                      }`}
                    />
                    Charger EV: <strong className="num">{chargerPowerWatt.toLocaleString("id-ID")} W</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm bg-slate-500" />
                    Beban Rumah: <strong className="num">{householdLoadWatt.toLocaleString("id-ID")} W</strong>
                  </span>
                </div>
                <span className="num text-slate-500">
                  Kapasitas Efektif (PF 0,95): <strong className="text-slate-800">{maxCapacityWatt.toLocaleString("id-ID")} W</strong>
                </span>
              </div>
            </div>

            {/* Rincian Parameter & Estimasi Biaya Sekali Pengisian */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-base font-bold text-slate-900">
                  Rincian Evaluasi Kelayakan &amp; Biaya Sekali Cas
                </h3>
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  🔒 Tarif PLN Superadmin: {formatRupiah(Math.round(activePlnTariff))}/kWh
                </span>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Kapasitas meteran &amp; kapasitas efektif (PF 0,95)</span>
                  <span className="num font-bold text-slate-900">
                    {homePowerVa.toLocaleString("id-ID")} VA → {maxCapacityWatt.toLocaleString("id-ID")} W
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Batas aman beban kontinu 80% (NEC)</span>
                  <span className="num font-bold text-slate-900">
                    {safeLimitWatt.toLocaleString("id-ID")} W
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Total beban (charger + beban rumah)</span>
                  <span className="num font-bold text-slate-900">
                    {totalLoadWatt.toLocaleString("id-ID")} W ({chargerPowerWatt.toLocaleString("id-ID")} W + {householdLoadWatt.toLocaleString("id-ID")} W)
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Energi masuk baterai / terpakai dari PLN (efisiensi 90%)</span>
                  <span className="num font-bold text-slate-900">
                    {formatNumberId(energyNeededKwh, 2)} kWh / {formatNumberId(plnEnergyConsumedKwh, 2)} kWh PLN
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Estimasi waktu pengisian</span>
                  <span className="num font-bold text-[#2563EB]">
                    {durationFormatted} ({formatNumberId(rawHours, 2)} jam)
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Estimasi biaya listrik sekali cas (berdasarkan kWh PLN)</span>
                  <span
                    data-testid="charging-cost-result"
                    className="num font-bold text-emerald-700"
                  >
                    {formatRupiah(estimatedSessionCostIdr)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Rekomendasi minimal golongan daya PLN (aman ≤ 80%)</span>
                  <span className="num font-bold text-slate-900">
                    {recommendedPlnVa.toLocaleString("id-ID")} VA
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
