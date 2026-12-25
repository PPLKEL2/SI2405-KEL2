"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatNumberId } from "@/lib/api";
import { saveSimulationSnapshot } from "@/lib/simulation-store";

interface EvModelOption {
  id: string;
  brand: string;
  modelName: string;
  category: string;
  batteryKwh: number;
  wltpRangeKm: number;
}

interface BatteryDegradationModelPreset {
  id: string;
  name: string;
  chemistry: string;
  annualDegradationRatePct: number;
  warrantyThresholdSohPct: number;
  description: string;
  usageProfile: string;
}

interface BatteryYearlyProjectionPoint {
  year: number;
  projectedCapacityKwh: number;
  capacityLossKwh: number;
  sohPercentage: number;
  cumulativeDegradationPercentage: number;
  projectedRangeKm?: number;
}

interface BatteryDegradationResult {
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
  isEstimate: boolean;
  estimationDisclaimer: string;
}

const FALLBACK_EV_MODELS: EvModelOption[] = [
  {
    id: "ev-wuling-binguo",
    brand: "Wuling",
    modelName: "BinguoEV Long Range",
    category: "Mobil",
    batteryKwh: 37.9,
    wltpRangeKm: 410,
  },
  {
    id: "ev-wuling-air-ev",
    brand: "Wuling",
    modelName: "Air ev Long Range",
    category: "Mobil",
    batteryKwh: 26.7,
    wltpRangeKm: 300,
  },
  {
    id: "ev-byd-atto-3",
    brand: "BYD",
    modelName: "Atto 3 Extended Range",
    category: "Mobil",
    batteryKwh: 60.48,
    wltpRangeKm: 480,
  },
  {
    id: "ev-hyundai-ioniq-5",
    brand: "Hyundai",
    modelName: "Ioniq 5 Long Range",
    category: "Mobil",
    batteryKwh: 72.6,
    wltpRangeKm: 481,
  },
  {
    id: "ev-polytron-fox-r",
    brand: "Polytron",
    modelName: "Fox-R",
    category: "Motor",
    batteryKwh: 3.75,
    wltpRangeKm: 130,
  },
  {
    id: "ev-alva-one",
    brand: "Alva",
    modelName: "One XP",
    category: "Motor",
    batteryKwh: 2.7,
    wltpRangeKm: 70,
  },
];

const FALLBACK_DEGRADATION_MODELS: BatteryDegradationModelPreset[] = [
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

const QUICK_PERIOD_OPTIONS = [1, 3, 5, 8, 10];

const DEFAULT_DISCLAIMER =
  "Hasil perhitungan ini merupakan estimasi (perkiraan) berdasarkan model parameter degradasi rata-rata. Penurunan kapasitas baterai aktual dapat berbeda tergantung suhu lingkungan, frekuensi DC Fast Charging, kebiasaan kedalaman pengosongan (Depth of Discharge), serta sistem manajemen baterai (BMS) kendaraan.";

function buildLocalFallbackResult(
  initialCapacityKwh: number,
  projectionYears: number,
  model: BatteryDegradationModelPreset,
  initialRangeKm?: number
): BatteryDegradationResult {
  const cleanInitialCap = Number(initialCapacityKwh.toFixed(2));
  const cleanYears = Math.round(projectionYears);
  const annualRate = model.annualDegradationRatePct;
  const yearlyProjections: BatteryYearlyProjectionPoint[] = [];

  for (let yr = 0; yr <= cleanYears; yr++) {
    const cumDegPct = Number(Math.min(80, yr * annualRate).toFixed(2));
    const sohPct = Number(Math.max(20, 100 - cumDegPct).toFixed(2));
    const projCap = Number(((cleanInitialCap * sohPct) / 100).toFixed(2));
    const lossCap = Number(Math.max(0, cleanInitialCap - projCap).toFixed(2));

    const point: BatteryYearlyProjectionPoint = {
      year: yr,
      projectedCapacityKwh: projCap,
      capacityLossKwh: lossCap,
      sohPercentage: sohPct,
      cumulativeDegradationPercentage: cumDegPct,
    };

    if (initialRangeKm !== undefined && initialRangeKm > 0) {
      point.projectedRangeKm = Math.round((initialRangeKm * sohPct) / 100);
    }
    yearlyProjections.push(point);
  }

  const finalPoint = yearlyProjections[yearlyProjections.length - 1];
  const projectedSohPercentage = finalPoint.sohPercentage;
  const healthStatus: BatteryDegradationResult["healthStatus"] =
    projectedSohPercentage >= 85
      ? "OPTIMAL"
      : projectedSohPercentage >= model.warrantyThresholdSohPct
      ? "MODERATE"
      : "BELOW_WARRANTY";

  const healthStatusLabel =
    healthStatus === "OPTIMAL"
      ? "Kondisi Optimal (SoH ≥ 85%)"
      : healthStatus === "MODERATE"
      ? `Penurunan Wajar (Masih di Atas Ambang Garansi ${model.warrantyThresholdSohPct}%)`
      : `Di Bawah Ambang Garansi (< ${model.warrantyThresholdSohPct}% SoH)`;

  return {
    initialCapacityKwh: cleanInitialCap,
    projectedCapacityKwh: finalPoint.projectedCapacityKwh,
    capacityLossKwh: finalPoint.capacityLossKwh,
    initialSohPercentage: 100,
    projectedSohPercentage,
    totalDegradationPercentage: finalPoint.cumulativeDegradationPercentage,
    annualDegradationRatePct: annualRate,
    projectionYears: cleanYears,
    degradationModelId: model.id,
    degradationModelName: model.name,
    chemistry: model.chemistry,
    warrantyThresholdSohPct: model.warrantyThresholdSohPct,
    healthStatus,
    healthStatusLabel,
    initialRangeKm,
    projectedRangeKm: finalPoint.projectedRangeKm,
    rangeLossKm:
      initialRangeKm !== undefined && finalPoint.projectedRangeKm !== undefined
        ? Math.max(0, Math.round(initialRangeKm - finalPoint.projectedRangeKm))
        : undefined,
    yearlyProjections,
    isEstimate: true,
    estimationDisclaimer: DEFAULT_DISCLAIMER,
  };
}

export default function BatteryDegradationCalculatorPage() {
  const [evModels, setEvModels] = useState<EvModelOption[]>(FALLBACK_EV_MODELS);
  const [degradationModels, setDegradationModels] = useState<
    BatteryDegradationModelPreset[]
  >(FALLBACK_DEGRADATION_MODELS);

  const [selectedEvId, setSelectedEvId] = useState<string>("custom");
  const [initialCapacityKwh, setInitialCapacityKwh] = useState<string>("40");
  const [initialRangeKm, setInitialRangeKm] = useState<string>("400");
  const [degradationModelId, setDegradationModelId] =
    useState<string>("lfp_standard");
  const [projectionYears, setProjectionYears] = useState<string>("5");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<BatteryDegradationResult | null>(null);

  useEffect(() => {
    apiFetch<{
      data: {
        evModels?: EvModelOption[];
        batteryDegradationModels?: BatteryDegradationModelPreset[];
      };
    }>("/reference/bootstrap")
      .then((res) => {
        const list = (res.data.evModels || []).filter(
          (m) => Number.isFinite(Number(m.batteryKwh)) && Number(m.batteryKwh) > 0
        );
        if (list.length > 0) {
          setEvModels(list);
        }
        if (
          res.data.batteryDegradationModels &&
          res.data.batteryDegradationModels.length > 0
        ) {
          setDegradationModels(res.data.batteryDegradationModels);
        }
      })
      .catch(() => {});
  }, []);

  const runCalc = async (override?: {
    initialCapacityKwh?: string | number;
    degradationModelId?: string;
    projectionYears?: string | number;
    initialRangeKm?: string | number;
    evModelId?: string;
  }) => {
    setErrorMsg(null);

    const capEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="initial-capacity-input"]'
          ) as HTMLInputElement | null)
        : null;
    const yearsEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="projection-years-input"]'
          ) as HTMLInputElement | null)
        : null;
    const rangeEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="initial-range-input"]'
          ) as HTMLInputElement | null)
        : null;

    const rawCap =
      override?.initialCapacityKwh !== undefined
        ? String(override.initialCapacityKwh)
        : capEl !== null
        ? capEl.value
        : initialCapacityKwh;

    const rawYears =
      override?.projectionYears !== undefined
        ? String(override.projectionYears)
        : yearsEl !== null
        ? yearsEl.value
        : projectionYears;

    const activeModelId = override?.degradationModelId ?? degradationModelId;
    const rawRange =
      override?.initialRangeKm !== undefined
        ? String(override.initialRangeKm)
        : rangeEl !== null
        ? rangeEl.value
        : initialRangeKm;

    if (rawCap === "" || rawCap === null || rawCap === undefined || rawCap.trim() === "") {
      setErrorMsg("Kapasitas awal baterai wajib diisi.");
      return;
    }

    const capNum = Number(rawCap.replace(",", "."));
    if (!Number.isFinite(capNum)) {
      setErrorMsg(
        "Format kapasitas awal baterai tidak valid: harap masukkan angka saja (1 s.d. 500 kWh), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (capNum < 1 || capNum > 500) {
      setErrorMsg(
        "Kapasitas awal baterai wajib berupa angka positif antara 1 s.d. 500 kWh."
      );
      return;
    }

    if (
      rawYears === "" ||
      rawYears === null ||
      rawYears === undefined ||
      rawYears.trim() === ""
    ) {
      setErrorMsg("Periode proyeksi wajib dipilih.");
      return;
    }

    const yearsNum = Number(rawYears.replace(",", "."));
    if (!Number.isFinite(yearsNum)) {
      setErrorMsg(
        "Format periode proyeksi tidak valid: harap masukkan angka bulat saja (1 s.d. 20 tahun), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (!Number.isInteger(yearsNum) || yearsNum < 1 || yearsNum > 20) {
      setErrorMsg(
        "Periode proyeksi wajib berupa angka bulat antara 1 s.d. 20 tahun."
      );
      return;
    }

    let parsedRange: number | undefined;
    if (rawRange !== undefined && rawRange !== null && String(rawRange).trim() !== "") {
      const rangeNum = Number(String(rawRange).replace(",", "."));
      if (!Number.isFinite(rangeNum)) {
        setErrorMsg(
          "Format jarak tempuh awal tidak valid: harap masukkan angka saja (1 s.d. 2.000 km), tidak boleh berisi huruf atau karakter."
        );
        return;
      }
      if (rangeNum <= 0 || rangeNum > 2000) {
        setErrorMsg(
          "Jarak tempuh awal opsional harus berupa angka positif antara 1 s.d. 2.000 km (atau kosongkan)."
        );
        return;
      }
      parsedRange = Number(rangeNum.toFixed(1));
    }

    setInitialCapacityKwh(rawCap);
    setProjectionYears(String(yearsNum));
    setInitialRangeKm(rawRange ?? "");

    const selectedModelObj =
      degradationModels.find((m) => m.id === activeModelId) ||
      FALLBACK_DEGRADATION_MODELS[0];

    setLoading(true);
    try {
      const payload: Record<string, any> = {
        initialCapacityKwh: capNum,
        degradationModelId: activeModelId,
        projectionYears: Math.round(yearsNum),
      };
      if (parsedRange !== undefined) {
        payload.initialRangeKm = parsedRange;
      }
      const evIdToSend = override?.evModelId ?? selectedEvId;
      if (evIdToSend && evIdToSend !== "custom") {
        payload.evModelId = evIdToSend;
      }

      const res = await apiFetch<{ data: BatteryDegradationResult }>(
        "/calculations/battery-degradation",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      setResult(res.data);
      saveSimulationSnapshot({
        module: "battery_degradation",
        scenarioName: `Degradasi Baterai ${res.data.evModelName || `${res.data.initialCapacityKwh} kWh`} (${res.data.projectionYears} tahun)`,
        vehicleSummary: res.data.evModelName ? { evName: res.data.evModelName } : undefined,
        inputs: payload,
        result: res.data as unknown as Record<string, unknown>,
      });
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setErrorMsg(err.message);
      } else {
        // Fallback perhitungan lokal jika server backend belum dinyalakan
        setResult(
          buildLocalFallbackResult(
            capNum,
            Math.round(yearsNum),
            selectedModelObj,
            parsedRange
          )
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCalc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectEvPreset = (id: string) => {
    setSelectedEvId(id);
    if (id === "custom") {
      return;
    }
    const ev = evModels.find((m) => m.id === id);
    if (ev) {
      const nextCap = String(ev.batteryKwh);
      const nextRange = String(ev.wltpRangeKm || "");
      setInitialCapacityKwh(nextCap);
      setInitialRangeKm(nextRange);

      const capEl =
        typeof document !== "undefined"
          ? (document.querySelector(
              '[data-testid="initial-capacity-input"]'
            ) as HTMLInputElement | null)
          : null;
      if (capEl) capEl.value = nextCap;

      runCalc({
        evModelId: id,
        initialCapacityKwh: ev.batteryKwh,
        initialRangeKm: ev.wltpRangeKm,
      });
    }
  };

  const activeModel =
    degradationModels.find((m) => m.id === degradationModelId) ||
    FALLBACK_DEGRADATION_MODELS[0];

  const currentResult =
    result ||
    buildLocalFallbackResult(
      Number(initialCapacityKwh) > 0 ? Number(initialCapacityKwh) : 40,
      Number(projectionYears) >= 1 ? Number(projectionYears) : 5,
      activeModel,
      Number(initialRangeKm) > 0 ? Number(initialRangeKm) : 400
    );

  const statusColorClasses =
    currentResult.healthStatus === "OPTIMAL"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : currentResult.healthStatus === "MODERATE"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <AppShell>
      <div className="mx-auto w-full">
        {/* Header & Badge Estimasi (PBI 17 / KEL2-81) */}
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Estimasi Penurunan Kapasitas Baterai EV
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Perkirakan perubahan kapasitas baterai (kWh), State of Health (SoH), dan jarak tempuh kendaraan listrik selama masa penggunaan.
            </p>
          </div>
        </div>

        {/* Pesan Validasi Error */}
        {errorMsg && (
          <div
            data-testid="validation-message"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          {/* Kolom Kiri: Form Parameter Input (KEL2-159, KEL2-160, KEL2-161) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCalc();
            }}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* Referensi Unit EV Opsional */}
            <div>
              <label
                htmlFor="ev-preset-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Referensi Unit EV (Opsional)
              </label>
              <select
                id="ev-preset-select"
                data-testid="ev-preset-select"
                value={selectedEvId}
                onChange={(e) => handleSelectEvPreset(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                <option value="custom">Input Kapasitas Manual (Bebas)</option>
                {evModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.modelName} ({m.batteryKwh} kWh · {m.category})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Pilih model EV untuk mengisi kapasitas awal otomatis atau masukkan angka manual di bawah.
              </p>
            </div>

            {/* KEL2-159: Input Kapasitas Awal Baterai (kWh) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="initial-capacity-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Kapasitas Awal Baterai (kWh)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {initialCapacityKwh || "0"} kWh
                </span>
              </div>

              <input
                type="range"
                data-testid="initial-capacity-slider"
                min="1"
                max="120"
                step="0.5"
                value={
                  Number.isFinite(Number(initialCapacityKwh)) &&
                  Number(initialCapacityKwh) > 0
                    ? Math.min(120, Number(initialCapacityKwh))
                    : 40
                }
                onChange={(e) => {
                  setSelectedEvId("custom");
                  setInitialCapacityKwh(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="initial-capacity-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ initialCapacityKwh: e.target.value });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-2 flex items-center gap-2">
                <input
                  id="initial-capacity-input"
                  type="text"
                  inputMode="decimal"
                  data-testid="initial-capacity-input"
                  value={initialCapacityKwh}
                  onChange={(e) => {
                    setSelectedEvId("custom");
                    setInitialCapacityKwh(e.target.value.replace(/[^0-9.,]/g, ""));
                  }}
                  placeholder="Contoh: 40"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                <span className="whitespace-nowrap text-xs font-semibold text-slate-500">
                  kWh
                </span>
              </div>
            </div>

            {/* KEL2-160: Pilihan Model Parameter Degradasi Baterai */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor="degradation-model-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Model Degradasi Baterai
              </label>
              <select
                id="degradation-model-select"
                data-testid="degradation-model-select"
                value={degradationModelId}
                onChange={(e) => {
                  const nextModel = e.target.value;
                  setDegradationModelId(nextModel);
                  runCalc({ degradationModelId: nextModel });
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {degradationModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>

              {/* Ringkasan Parameter Model Degradasi */}
              <div
                data-testid="degradation-model-info"
                className="mt-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-[11px] text-slate-600"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span>{activeModel.chemistry}</span>
                  <span className="num text-[#2563EB]">
                    -{formatNumberId(activeModel.annualDegradationRatePct, 1)}% / tahun
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-500">
                  {activeModel.description}
                </p>
              </div>
            </div>

            {/* KEL2-161: Pilihan Periode Proyeksi (Tahun) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="projection-years-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Periode Proyeksi Penggunaan
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {projectionYears} Tahun
                </span>
              </div>

              {/* Tombol Cepat Pilihan Periode */}
              <div
                data-testid="projection-period-select"
                className="grid grid-cols-5 gap-1.5"
              >
                {QUICK_PERIOD_OPTIONS.map((yr) => {
                  const isSelected = Number(projectionYears) === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      data-testid={`period-option-${yr}`}
                      onClick={() => {
                        const val = String(yr);
                        setProjectionYears(val);
                        const el =
                          typeof document !== "undefined"
                            ? (document.querySelector(
                                '[data-testid="projection-years-input"]'
                              ) as HTMLInputElement | null)
                            : null;
                        if (el) el.value = val;
                        runCalc({ projectionYears: yr });
                      }}
                      className={`h-8 rounded-lg border text-xs font-bold transition ${
                        isSelected
                          ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {yr} Thn
                    </button>
                  );
                })}
              </div>

              {/* Slider & Input Angka Tahun Proyeksi */}
              <input
                type="range"
                data-testid="projection-years-slider"
                min="1"
                max="20"
                step="1"
                value={
                  Number.isFinite(Number(projectionYears)) &&
                  Number(projectionYears) >= 1
                    ? Math.min(20, Number(projectionYears))
                    : 5
                }
                onChange={(e) => {
                  setProjectionYears(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="projection-years-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ projectionYears: Number(e.target.value) });
                }}
                className="mt-3 h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="projection-years-input"
                  type="text"
                  inputMode="numeric"
                  data-testid="projection-years-input"
                  value={projectionYears}
                  onChange={(e) => {
                    setProjectionYears(e.target.value.replace(/[^0-9]/g, ""));
                  }}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] text-slate-500">
                  Tahun masa pakai (1 – 20 tahun)
                </span>
              </div>
            </div>

            {/* Jarak Tempuh Awal Penuh (Opsional) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor="initial-range-input"
                className="mb-1 block text-[11px] font-semibold text-slate-700"
              >
                Jarak Tempuh Awal Baterai Penuh (km · Opsional)
              </label>
              <input
                id="initial-range-input"
                type="text"
                inputMode="numeric"
                data-testid="initial-range-input"
                value={initialRangeKm}
                onChange={(e) => setInitialRangeKm(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="Contoh: 400"
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs num text-slate-900 focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <button
              type="button"
              data-testid="calculate-button"
              onClick={() => runCalc()}
              className="mt-6 flex h-10 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              {loading ? "Menghitung Proyeksi..." : "Hitung Proyeksi Baterai"}
            </button>
          </form>

          {/* Kolom Kanan: Hasil Proyeksi & Keterangan Estimasi (KEL2-162 & KEL2-163) */}
          <div className="space-y-6">
            {/* 3 Kartu Metrik Utama: Kapasitas Awal, Proyeksi Kapasitas, dan Estimasi Penurunan */}
            <div className="grid gap-4 sm:grid-cols-3">
              {/* Kartu 1: Kapasitas Awal */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-slate-500">
                  Kapasitas Awal (Tahun 0)
                </span>
                <p
                  data-testid="initial-capacity-result"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900"
                >
                  {formatNumberId(currentResult.initialCapacityKwh, 2)} kWh
                </p>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                  <span>SoH Awal: 100%</span>
                  {currentResult.initialRangeKm && (
                    <span className="num">~{currentResult.initialRangeKm} km</span>
                  )}
                </div>
              </div>

              {/* Kartu 2: Proyeksi Kapasitas Akhir */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E40AF]">
                    Proyeksi Tahun ke-{currentResult.projectionYears}
                  </span>
                  <span
                    data-testid="soh-result"
                    className="rounded-md bg-[#2563EB] px-2 py-0.5 text-[11px] font-bold text-white num"
                  >
                    SoH {formatNumberId(currentResult.projectedSohPercentage, 1)}%
                  </span>
                </div>
                <p
                  data-testid="projected-capacity-result"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-[#2563EB]"
                >
                  {formatNumberId(currentResult.projectedCapacityKwh, 2)} kWh
                </p>
                <span
                  data-testid="projected-range-result"
                  className="mt-1 block text-xs text-slate-600"
                >
                  {currentResult.projectedRangeKm
                    ? `Estimasi jarak tempuh: ~${currentResult.projectedRangeKm} km`
                    : `Kapasitas efektif setelah ${currentResult.projectionYears} tahun`}
                </span>
              </div>

              {/* Kartu 3: Estimasi Penurunan Kapasitas */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Estimasi Penurunan
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 num">
                    -{formatNumberId(currentResult.totalDegradationPercentage, 1)}%
                  </span>
                </div>
                <p
                  data-testid="degradation-loss-result"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900"
                >
                  -{formatNumberId(currentResult.capacityLossKwh, 2)} kWh
                </p>
                <span className="mt-1 block text-xs text-slate-400">
                  Laju rata-rata -{formatNumberId(currentResult.annualDegradationRatePct, 1)}%/tahun
                </span>
              </div>
            </div>

            {/* Banner Status Kesehatan Baterai & Perbandingan Visual Kapasitas Awal vs Proyeksi */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Perbandingan Kapasitas Awal vs Proyeksi ({currentResult.projectionYears} Tahun)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Model: {currentResult.degradationModelName}
                  </p>
                </div>
                <span
                  data-testid="soh-status-badge"
                  className={`inline-flex items-center rounded-xl border px-3 py-1 text-xs font-bold ${statusColorClasses}`}
                >
                  {currentResult.healthStatusLabel}
                </span>
              </div>

              {/* Bar Horizontal Kapasitas Awal vs Proyeksi */}
              <div className="mt-5 space-y-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Kapasitas Baterai Awal (Kondisi Baru)
                    </span>
                    <span className="num font-bold text-slate-900">
                      {formatNumberId(currentResult.initialCapacityKwh, 2)} kWh (100%)
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-slate-800 transition-all duration-300"
                      style={{ width: "100%" }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2563EB]">
                      Proyeksi Kapasitas Setelah {currentResult.projectionYears} Tahun (Estimasi)
                    </span>
                    <span className="num font-bold text-[#2563EB]">
                      {formatNumberId(currentResult.projectedCapacityKwh, 2)} kWh (
                      {formatNumberId(currentResult.projectedSohPercentage, 1)}%)
                    </span>
                  </div>
                  <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                      style={{
                        width: `${Math.max(
                          10,
                          Math.min(100, currentResult.projectedSohPercentage)
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>0%</span>
                    <span>
                      Ambang Garansi Umum: {currentResult.warrantyThresholdSohPct}% SoH
                    </span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Grafik & Tabel Proyeksi Pertahun */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Rincian Proyeksi Kapasitas Baterai per Tahun
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Simulasi bertahap dari Tahun ke-0 hingga Tahun ke-{currentResult.projectionYears}
                  </p>
                </div>
              </div>

              {/* Grafik Batang Tahunan */}
              <div
                data-testid="yearly-projection-chart"
                className="mt-6 flex items-end gap-2 overflow-x-auto pb-2 pt-4"
              >
                {currentResult.yearlyProjections.map((pt) => {
                  const heightPx = Math.max(
                    24,
                    Math.round((pt.sohPercentage / 100) * 120)
                  );
                  const isLast = pt.year === currentResult.projectionYears;
                  return (
                    <div
                      key={pt.year}
                      className="flex min-w-[48px] flex-1 flex-col items-center"
                    >
                      <span className="num mb-1 text-[10px] font-bold text-slate-700">
                        {formatNumberId(
                          pt.projectedCapacityKwh,
                          currentResult.initialCapacityKwh < 15 ? 2 : 1
                        )}
                      </span>
                      <div
                        className={`w-full max-w-[38px] rounded-t-xl transition-all ${
                          pt.year === 0
                            ? "bg-slate-800"
                            : isLast
                            ? "bg-[#2563EB]"
                            : "bg-blue-400/80"
                        }`}
                        style={{ height: `${heightPx}px` }}
                        title={`Tahun ke-${pt.year}: ${pt.projectedCapacityKwh} kWh (SoH ${pt.sohPercentage}%)`}
                      />
                      <span className="mt-1.5 text-[10px] font-semibold text-slate-500">
                        Thn {pt.year}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Tabel Rincian Proyeksi Tahunan */}
              <div className="mt-6 overflow-x-auto">
                <table
                  data-testid="yearly-projection-table"
                  className="w-full border-collapse text-left text-xs"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2.5">Periode</th>
                      <th className="px-3 py-2.5">Proyeksi Kapasitas</th>
                      <th className="px-3 py-2.5">Akumulasi Penurunan</th>
                      <th className="px-3 py-2.5">State of Health (SoH)</th>
                      {currentResult.initialRangeKm && (
                        <th className="px-3 py-2.5">Estimasi Jarak Tempuh</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentResult.yearlyProjections.map((pt) => (
                      <tr
                        key={pt.year}
                        className={
                          pt.year === currentResult.projectionYears
                            ? "bg-[#EEF5FF]/60 font-semibold text-slate-900"
                            : "text-slate-700"
                        }
                      >
                        <td className="px-3 py-2.5">
                          {pt.year === 0
                            ? "Tahun ke-0 (Awal)"
                            : `Tahun ke-${pt.year}`}
                        </td>
                        <td className="num px-3 py-2.5 font-bold text-slate-900">
                          {formatNumberId(pt.projectedCapacityKwh, 2)} kWh
                        </td>
                        <td className="num px-3 py-2.5 text-slate-600">
                          {pt.year === 0
                            ? "0 kWh (0%)"
                            : `-${formatNumberId(pt.capacityLossKwh, 2)} kWh (-${formatNumberId(
                                pt.cumulativeDegradationPercentage,
                                1
                              )}%)`}
                        </td>
                        <td className="num px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              pt.sohPercentage >= 85
                                ? "bg-emerald-50 text-emerald-700"
                                : pt.sohPercentage >= 70
                                ? "bg-amber-50 text-amber-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {formatNumberId(pt.sohPercentage, 1)}%
                          </span>
                        </td>
                        {currentResult.initialRangeKm && (
                          <td className="num px-3 py-2.5 text-slate-700">
                            ~{pt.projectedRangeKm} km
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* KEL2-163 / AC #5: Keterangan Bahwa Hasil Merupakan Estimasi */}
            <div
              data-testid="estimation-disclaimer"
              className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 text-xs text-amber-900 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 grid h-6 w-6 flex-shrink-0 place-items-center rounded-full bg-amber-200/80 font-bold text-amber-900">
                  !
                </div>
                <div>
                  <h4 className="font-heading text-xs font-extrabold uppercase tracking-wide text-amber-900">
                    Keterangan Penting: Hasil Merupakan Estimasi Simulasi
                  </h4>
                  <p className="mt-1 leading-relaxed text-amber-800">
                    {currentResult.estimationDisclaimer || DEFAULT_DISCLAIMER}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
