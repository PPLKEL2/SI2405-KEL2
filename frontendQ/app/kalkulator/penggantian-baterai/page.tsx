"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatRupiah as formatIdr, formatNumberId } from "@/lib/api";

interface EvModelOption {
  id: string;
  brand: string;
  modelName: string;
  category: string;
  batteryKwh: number;
  wltpRangeKm: number;
}

interface BatteryReplacementPricePreset {
  id: string;
  name: string;
  chemistry: string;
  vehicleCategory: string;
  pricePerKwhIdr: number;
  installationFeeIdr: number;
  unitLabel: string;
  referencePeriod: string;
  warrantyYears: number;
  estimatedLifespanYears: number;
  description: string;
}

interface BatteryReplacementCostResult {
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
  currencyUnit: string;
  priceUnitLabel: string;
  referencePeriod: string;
  horizonPeriodLabel: string;
  warrantyYears: number;
  estimatedLifespanYears: number;
  isEstimate: boolean;
  estimationBadgeLabel: string;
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

const FALLBACK_REPLACEMENT_PRESETS: BatteryReplacementPricePreset[] = [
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

const QUICK_HORIZON_OPTIONS = [3, 5, 8, 10, 12];

const DEFAULT_REPLACEMENT_DISCLAIMER =
  "Hasil perhitungan ini merupakan estimasi (perkiraan) biaya penggantian baterai EV berdasarkan parameter harga pasar rata-rata per kWh. Biaya penggantian aktual di bengkel resmi dapat bervariasi tergantung kebijakan garansi pabrikan, ketersediaan suku cadang, fluktuasi nilai tukar komponen sel baterai, serta kompleksitas sistem pendingin baterai kendaraan.";

function buildLocalReplacementFallback(
  batteryCapacityKwh: number,
  preset: BatteryReplacementPricePreset,
  pricePerKwhIdr: number,
  installationFeeIdr: number,
  horizonYears: number,
  evModelId?: string,
  evModelName?: string
): BatteryReplacementCostResult {
  const cleanCapacityKwh = Number(batteryCapacityKwh.toFixed(2));
  const cleanPricePerKwh = Math.round(pricePerKwhIdr);
  const cleanInstallation = Math.round(installationFeeIdr);
  const cleanHorizon = Math.max(1, Math.round(horizonYears));

  const packCostIdr = Math.round(cleanCapacityKwh * cleanPricePerKwh);
  const totalEstimatedCostIdr = packCostIdr + cleanInstallation;
  const annualReserveCostIdr = Math.round(totalEstimatedCostIdr / cleanHorizon);
  const monthlyReserveCostIdr = Math.round(
    totalEstimatedCostIdr / (cleanHorizon * 12)
  );

  return {
    evModelId,
    evModelName,
    batteryCapacityKwh: cleanCapacityKwh,
    pricePresetId: preset.id,
    pricePresetName: preset.name,
    chemistry: preset.chemistry,
    pricePerKwhIdr: cleanPricePerKwh,
    packCostIdr,
    installationFeeIdr: cleanInstallation,
    totalEstimatedCostIdr,
    horizonYears: cleanHorizon,
    annualReserveCostIdr,
    monthlyReserveCostIdr,
    currencyUnit: "IDR (Rupiah)",
    priceUnitLabel: preset.unitLabel,
    referencePeriod: preset.referencePeriod,
    horizonPeriodLabel: `Horizon Perencanaan ${cleanHorizon} Tahun (${
      cleanHorizon * 12
    } Bulan)`,
    warrantyYears: preset.warrantyYears,
    estimatedLifespanYears: preset.estimatedLifespanYears,
    isEstimate: true,
    estimationBadgeLabel: "Estimasi Biaya Jangka Panjang",
    estimationDisclaimer: DEFAULT_REPLACEMENT_DISCLAIMER,
  };
}

export default function BatteryReplacementCostCalculatorPage() {
  const [evModels, setEvModels] = useState<EvModelOption[]>(FALLBACK_EV_MODELS);
  const [pricePresets, setPricePresets] = useState<
    BatteryReplacementPricePreset[]
  >(FALLBACK_REPLACEMENT_PRESETS);

  const [selectedEvId, setSelectedEvId] = useState<string>("custom");
  const [batteryCapacityKwh, setBatteryCapacityKwh] = useState<string>("40");
  const [pricePresetId, setPricePresetId] =
    useState<string>("lfp_car_standard");
  const [customPricePerKwhIdr, setCustomPricePerKwhIdr] =
    useState<string>("2200000");
  const [customInstallationFeeIdr, setCustomInstallationFeeIdr] =
    useState<string>("3500000");
  const [horizonYears, setHorizonYears] = useState<string>("8");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<BatteryReplacementCostResult | null>(
    null
  );

  useEffect(() => {
    apiFetch<{
      data: {
        evModels?: EvModelOption[];
        batteryReplacementPresets?: BatteryReplacementPricePreset[];
      };
    }>("/reference/bootstrap")
      .then((res) => {
        const list = (res.data.evModels || []).filter(
          (m) =>
            Number.isFinite(Number(m.batteryKwh)) && Number(m.batteryKwh) > 0
        );
        if (list.length > 0) {
          setEvModels(list);
        }
        if (
          res.data.batteryReplacementPresets &&
          res.data.batteryReplacementPresets.length > 0
        ) {
          setPricePresets(res.data.batteryReplacementPresets);
        }
      })
      .catch(() => {});
  }, []);

  const runCalc = async (override?: {
    batteryCapacityKwh?: string | number;
    pricePresetId?: string;
    customPricePerKwhIdr?: string | number;
    customInstallationFeeIdr?: string | number;
    horizonYears?: string | number;
    evModelId?: string;
  }) => {
    setErrorMsg(null);

    const capEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="battery-capacity-input"]'
          ) as HTMLInputElement | null)
        : null;
    const priceEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="price-per-kwh-input"]'
          ) as HTMLInputElement | null)
        : null;
    const installEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="installation-fee-input"]'
          ) as HTMLInputElement | null)
        : null;
    const horizonEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="horizon-years-input"]'
          ) as HTMLInputElement | null)
        : null;

    const rawCap =
      override?.batteryCapacityKwh !== undefined
        ? String(override.batteryCapacityKwh)
        : capEl !== null
        ? capEl.value
        : batteryCapacityKwh;

    const activePresetId = override?.pricePresetId ?? pricePresetId;

    const rawPricePerKwh =
      override?.customPricePerKwhIdr !== undefined
        ? String(override.customPricePerKwhIdr)
        : priceEl !== null
        ? priceEl.value
        : customPricePerKwhIdr;

    const rawInstallFee =
      override?.customInstallationFeeIdr !== undefined
        ? String(override.customInstallationFeeIdr)
        : installEl !== null
        ? installEl.value
        : customInstallationFeeIdr;

    const rawHorizon =
      override?.horizonYears !== undefined
        ? String(override.horizonYears)
        : horizonEl !== null
        ? horizonEl.value
        : horizonYears;

    // KEL2-164 & KEL2-168: Validasi kapasitas baterai
    if (
      rawCap === "" ||
      rawCap === null ||
      rawCap === undefined ||
      rawCap.trim() === ""
    ) {
      setErrorMsg("Kapasitas baterai wajib diisi.");
      return;
    }

    const normalizedCap = rawCap.trim().replace(",", ".");
    const capNum = Number(normalizedCap);
    if (!/^\d+(\.\d+)?$/.test(normalizedCap) || !Number.isFinite(capNum)) {
      setErrorMsg(
        "Format kapasitas baterai tidak valid: harap masukkan angka saja (1 s.d. 500 kWh), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (capNum < 1 || capNum > 500) {
      setErrorMsg(
        "Kapasitas baterai wajib berupa angka positif antara 1 s.d. 500 kWh."
      );
      return;
    }

    // Validasi harga per kWh
    if (
      rawPricePerKwh === "" ||
      rawPricePerKwh === null ||
      rawPricePerKwh === undefined ||
      rawPricePerKwh.trim() === ""
    ) {
      setErrorMsg("Parameter harga penggantian baterai per kWh wajib diisi.");
      return;
    }

    const cleanPriceStr = rawPricePerKwh.trim();
    const priceNum = Number(cleanPriceStr);
    if (!/^\d+$/.test(cleanPriceStr) || !Number.isFinite(priceNum)) {
      setErrorMsg(
        "Format harga baterai per kWh tidak valid: harap masukkan angka bulat saja (Rp 100.000 s.d. Rp 20.000.000/kWh), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (priceNum < 100000 || priceNum > 20000000) {
      setErrorMsg(
        "Harga penggantian baterai per kWh wajib berupa angka antara Rp 100.000 s.d. Rp 20.000.000/kWh."
      );
      return;
    }

    // Validasi biaya jasa instalasi
    if (
      rawInstallFee === "" ||
      rawInstallFee === null ||
      rawInstallFee === undefined ||
      String(rawInstallFee).trim() === ""
    ) {
      setErrorMsg(
        "Biaya jasa instalasi & kalibrasi BMS wajib diisi (minimal Rp 0)."
      );
      return;
    }

    const cleanInstallStr = String(rawInstallFee).trim();
    const installNum = Number(cleanInstallStr);
    if (!/^\d+$/.test(cleanInstallStr) || !Number.isFinite(installNum)) {
      setErrorMsg(
        "Format biaya jasa instalasi tidak valid: harap masukkan angka bulat saja (Rp 0 s.d. Rp 50.000.000), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (installNum < 0 || installNum > 50000000) {
      setErrorMsg(
        "Biaya jasa instalasi & kalibrasi BMS harus berupa angka antara Rp 0 s.d. Rp 50.000.000."
      );
      return;
    }

    // Validasi periode horizon perencanaan
    if (
      rawHorizon === "" ||
      rawHorizon === null ||
      rawHorizon === undefined ||
      rawHorizon.trim() === ""
    ) {
      setErrorMsg("Periode perencanaan (horizon waktu) wajib diisi.");
      return;
    }

    const cleanHorizonStr = rawHorizon.trim();
    const horizonNum = Number(cleanHorizonStr);
    if (!/^\d+$/.test(cleanHorizonStr) || !Number.isFinite(horizonNum)) {
      setErrorMsg(
        "Format periode perencanaan tidak valid: harap masukkan angka bulat saja (1 s.d. 20 tahun), tidak boleh berisi huruf atau karakter."
      );
      return;
    }
    if (!Number.isInteger(horizonNum) || horizonNum < 1 || horizonNum > 20) {
      setErrorMsg(
        "Periode perencanaan (horizon waktu) wajib berupa angka bulat antara 1 s.d. 20 tahun."
      );
      return;
    }

    setBatteryCapacityKwh(rawCap);
    setCustomPricePerKwhIdr(String(Math.round(priceNum)));
    setCustomInstallationFeeIdr(String(Math.round(installNum)));
    setHorizonYears(String(Math.round(horizonNum)));

    const selectedPresetObj =
      pricePresets.find((p) => p.id === activePresetId) ||
      FALLBACK_REPLACEMENT_PRESETS[0];

    const evIdToSend = override?.evModelId ?? selectedEvId;
    const matchedEv =
      evIdToSend && evIdToSend !== "custom"
        ? evModels.find((m) => m.id === evIdToSend)
        : undefined;

    setLoading(true);
    try {
      const payload: Record<string, any> = {
        batteryCapacityKwh: capNum,
        pricePresetId: activePresetId,
        customPricePerKwhIdr: Math.round(priceNum),
        customInstallationFeeIdr: Math.round(installNum),
        horizonYears: Math.round(horizonNum),
      };
      if (evIdToSend && evIdToSend !== "custom") {
        payload.evModelId = evIdToSend;
      }

      const res = await apiFetch<{ data: BatteryReplacementCostResult }>(
        "/calculations/battery-replacement",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      setResult(res.data);
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setErrorMsg(err.message);
      } else {
        setResult(
          buildLocalReplacementFallback(
            capNum,
            selectedPresetObj,
            priceNum,
            installNum,
            horizonNum,
            matchedEv?.id,
            matchedEv ? `${matchedEv.brand} ${matchedEv.modelName}` : undefined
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
      setBatteryCapacityKwh(nextCap);

      const capEl =
        typeof document !== "undefined"
          ? (document.querySelector(
              '[data-testid="battery-capacity-input"]'
            ) as HTMLInputElement | null)
          : null;
      if (capEl) capEl.value = nextCap;

      // Sesuaikan preset harga otomatis jika memilih Motor vs Mobil
      const autoPresetId =
        ev.category === "Motor"
          ? "lfp_motorcycle_pack"
          : pricePresetId === "lfp_motorcycle_pack"
          ? "lfp_car_standard"
          : pricePresetId;
      const presetObj =
        pricePresets.find((p) => p.id === autoPresetId) ||
        FALLBACK_REPLACEMENT_PRESETS[0];

      if (autoPresetId !== pricePresetId) {
        setPricePresetId(autoPresetId);
        setCustomPricePerKwhIdr(String(presetObj.pricePerKwhIdr));
        setCustomInstallationFeeIdr(String(presetObj.installationFeeIdr));
        setHorizonYears(String(presetObj.warrantyYears));

        const priceEl =
          typeof document !== "undefined"
            ? (document.querySelector(
                '[data-testid="price-per-kwh-input"]'
              ) as HTMLInputElement | null)
            : null;
        if (priceEl) priceEl.value = String(presetObj.pricePerKwhIdr);

        const installEl =
          typeof document !== "undefined"
            ? (document.querySelector(
                '[data-testid="installation-fee-input"]'
              ) as HTMLInputElement | null)
            : null;
        if (installEl) installEl.value = String(presetObj.installationFeeIdr);

        const horizonEl =
          typeof document !== "undefined"
            ? (document.querySelector(
                '[data-testid="horizon-years-input"]'
              ) as HTMLInputElement | null)
            : null;
        if (horizonEl) horizonEl.value = String(presetObj.warrantyYears);
      }

      runCalc({
        evModelId: id,
        batteryCapacityKwh: ev.batteryKwh,
        pricePresetId: autoPresetId,
        customPricePerKwhIdr:
          autoPresetId !== pricePresetId
            ? presetObj.pricePerKwhIdr
            : Number(customPricePerKwhIdr),
        customInstallationFeeIdr:
          autoPresetId !== pricePresetId
            ? presetObj.installationFeeIdr
            : Number(customInstallationFeeIdr),
        horizonYears:
          autoPresetId !== pricePresetId
            ? presetObj.warrantyYears
            : Number(horizonYears),
      });
    }
  };

  const handleSelectPricePreset = (nextPresetId: string) => {
    setPricePresetId(nextPresetId);
    const presetObj =
      pricePresets.find((p) => p.id === nextPresetId) ||
      FALLBACK_REPLACEMENT_PRESETS[0];

    const nextPriceStr = String(presetObj.pricePerKwhIdr);
    const nextInstallStr = String(presetObj.installationFeeIdr);
    const nextHorizonStr = String(presetObj.warrantyYears);

    setCustomPricePerKwhIdr(nextPriceStr);
    setCustomInstallationFeeIdr(nextInstallStr);
    setHorizonYears(nextHorizonStr);

    const priceEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="price-per-kwh-input"]'
          ) as HTMLInputElement | null)
        : null;
    if (priceEl) priceEl.value = nextPriceStr;

    const installEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="installation-fee-input"]'
          ) as HTMLInputElement | null)
        : null;
    if (installEl) installEl.value = nextInstallStr;

    const horizonEl =
      typeof document !== "undefined"
        ? (document.querySelector(
            '[data-testid="horizon-years-input"]'
          ) as HTMLInputElement | null)
        : null;
    if (horizonEl) horizonEl.value = nextHorizonStr;

    runCalc({
      pricePresetId: nextPresetId,
      customPricePerKwhIdr: presetObj.pricePerKwhIdr,
      customInstallationFeeIdr: presetObj.installationFeeIdr,
      horizonYears: presetObj.warrantyYears,
    });
  };

  const activePreset =
    pricePresets.find((p) => p.id === pricePresetId) ||
    FALLBACK_REPLACEMENT_PRESETS[0];

  const currentResult =
    result ||
    buildLocalReplacementFallback(
      Number(batteryCapacityKwh) > 0 ? Number(batteryCapacityKwh) : 40,
      activePreset,
      Number(customPricePerKwhIdr) >= 100000
        ? Number(customPricePerKwhIdr)
        : activePreset.pricePerKwhIdr,
      Number(customInstallationFeeIdr) >= 0
        ? Number(customInstallationFeeIdr)
        : activePreset.installationFeeIdr,
      Number(horizonYears) >= 1
        ? Number(horizonYears)
        : activePreset.warrantyYears
    );

  const packSharePct =
    currentResult.totalEstimatedCostIdr > 0
      ? Math.round(
          (currentResult.packCostIdr / currentResult.totalEstimatedCostIdr) *
            100
        )
      : 100;
  const installSharePct = Math.max(0, 100 - packSharePct);

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        {/* Header & Badge Estimasi (PBI 18 / KEL2-80) */}
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#EEF5FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                PBI 18 · KEL2-80
              </span>
              <span
                data-testid="estimation-badge"
                className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
              >
                {currentResult.estimationBadgeLabel}
              </span>
              <span
                data-testid="reference-period-badge"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
              >
                {currentResult.referencePeriod}
              </span>
            </div>
            <h1 className="mt-1.5 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Estimasi Biaya Penggantian Baterai EV
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Perkirakan total biaya penggantian baterai kendaraan listrik beserta cadangan biaya per tahun/bulan agar keputusan transisi jangka panjang lebih terukur.
            </p>
          </div>
        </div>

        {/* Pesan Validasi Error (KEL2-168) */}
        {errorMsg && (
          <div
            data-testid="validation-message"
            role="alert"
            className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-200 text-[11px] font-extrabold text-red-800">
                !
              </span>
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setBatteryCapacityKwh("40");
                setCustomPricePerKwhIdr(String(activePreset.pricePerKwhIdr));
                setCustomInstallationFeeIdr(
                  String(activePreset.installationFeeIdr)
                );
                setHorizonYears(String(activePreset.warrantyYears));
                runCalc({
                  batteryCapacityKwh: 40,
                  customPricePerKwhIdr: activePreset.pricePerKwhIdr,
                  customInstallationFeeIdr: activePreset.installationFeeIdr,
                  horizonYears: activePreset.warrantyYears,
                });
              }}
              className="shrink-0 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-100"
            >
              Reset ke Default
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Kolom Kiri: Form Pemilihan Kapasitas Baterai & Parameter Harga (KEL2-164 & KEL2-165) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCalc();
            }}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* KEL2-164: Pilihan Unit EV dari Katalog atau Manual */}
            <div>
              <label
                htmlFor="ev-preset-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Pilih Kendaraan EV atau Input Manual
              </label>
              <select
                id="ev-preset-select"
                data-testid="ev-preset-select"
                value={selectedEvId}
                onChange={(e) => handleSelectEvPreset(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                <option value="custom">Input Kapasitas Baterai Manual</option>
                {evModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.modelName} ({m.batteryKwh} kWh · {m.category})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Pilih unit EV dari katalog untuk memuat kapasitas baterai otomatis atau ketik manual.
              </p>
            </div>

            {/* KEL2-164: Input Kapasitas Baterai (kWh) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="battery-capacity-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Kapasitas Baterai EV (kWh)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {/^\d+([.,]\d+)?$/.test(batteryCapacityKwh.trim())
                    ? `${batteryCapacityKwh.trim()} kWh`
                    : "— kWh"}
                </span>
              </div>

              <input
                type="range"
                data-testid="battery-capacity-slider"
                min="1"
                max="120"
                step="0.5"
                value={
                  Number.isFinite(Number(batteryCapacityKwh)) &&
                  Number(batteryCapacityKwh) > 0
                    ? Math.min(120, Number(batteryCapacityKwh))
                    : 40
                }
                onChange={(e) => {
                  setSelectedEvId("custom");
                  setBatteryCapacityKwh(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="battery-capacity-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ batteryCapacityKwh: e.target.value });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-2 flex items-center gap-2">
                <input
                  id="battery-capacity-input"
                  type="text"
                  inputMode="decimal"
                  data-testid="battery-capacity-input"
                  value={batteryCapacityKwh}
                  onChange={(e) => {
                    setSelectedEvId("custom");
                    setBatteryCapacityKwh(e.target.value);
                  }}
                  placeholder="Contoh: 40"
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                <span className="whitespace-nowrap text-xs font-semibold text-slate-500">
                  kWh
                </span>
              </div>
            </div>

            {/* KEL2-165: Parameter Harga Penggantian Baterai */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label
                htmlFor="price-preset-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Kategori Parameter Harga Baterai
              </label>
              <select
                id="price-preset-select"
                data-testid="price-preset-select"
                value={pricePresetId}
                onChange={(e) => handleSelectPricePreset(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {pricePresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>

              {/* Ringkasan Parameter Harga & Periode Acuan (KEL2-165 & KEL2-167) */}
              <div
                data-testid="price-preset-info"
                className="mt-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-[11px] text-slate-600"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span>{activePreset.chemistry}</span>
                  <span className="num text-[#2563EB]">
                    {formatIdr(activePreset.pricePerKwhIdr)} / kWh
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-500">
                  {activePreset.description}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200/80 pt-1.5 text-[10px] font-semibold text-slate-500">
                  <span>Periode Harga: {activePreset.referencePeriod}</span>
                  <span>Garansi Umum: {activePreset.warrantyYears} Tahun</span>
                </div>
              </div>

              {/* Input Harga Penggantian per kWh (Rp/kWh) */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="price-per-kwh-input"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Harga Baterai per kWh (Rp/kWh)
                  </label>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Satuan: Rp/kWh
                  </span>
                </div>
                <input
                  id="price-per-kwh-input"
                  type="text"
                  inputMode="numeric"
                  data-testid="price-per-kwh-input"
                  value={customPricePerKwhIdr}
                  onChange={(e) => setCustomPricePerKwhIdr(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Input Biaya Jasa Instalasi & Kalibrasi BMS */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="installation-fee-input"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Biaya Jasa Instalasi &amp; Kalibrasi BMS (Rp)
                  </label>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Sekali penggantian
                  </span>
                </div>
                <input
                  id="installation-fee-input"
                  type="text"
                  inputMode="numeric"
                  data-testid="installation-fee-input"
                  value={customInstallationFeeIdr}
                  onChange={(e) => setCustomInstallationFeeIdr(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {/* KEL2-167: Periode Perencanaan Jangka Panjang (Horizon Tahun) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="horizon-years-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Periode Perencanaan Jangka Panjang
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {/^\d+$/.test(horizonYears.trim())
                    ? `${horizonYears.trim()} Tahun`
                    : "— Tahun"}
                </span>
              </div>

              <div
                data-testid="horizon-period-select"
                className="grid grid-cols-5 gap-1.5"
              >
                {QUICK_HORIZON_OPTIONS.map((yr) => {
                  const isSelected = Number(horizonYears) === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      data-testid={`horizon-option-${yr}`}
                      onClick={() => {
                        const val = String(yr);
                        setHorizonYears(val);
                        const el =
                          typeof document !== "undefined"
                            ? (document.querySelector(
                                '[data-testid="horizon-years-input"]'
                              ) as HTMLInputElement | null)
                            : null;
                        if (el) el.value = val;
                        runCalc({ horizonYears: yr });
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

              <div className="mt-2.5 flex items-center gap-2">
                <input
                  id="horizon-years-input"
                  type="text"
                  inputMode="numeric"
                  data-testid="horizon-years-input"
                  value={horizonYears}
                  onChange={(e) => setHorizonYears(e.target.value)}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold num text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] text-slate-500">
                  Tahun kepemilikan sebelum ganti (1 – 20 tahun)
                </span>
              </div>
            </div>

            <button
              type="submit"
              data-testid="calculate-replacement-button"
              className="mt-6 flex h-10 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              {loading
                ? "Menghitung Estimasi Biaya..."
                : "Hitung Estimasi Biaya Penggantian"}
            </button>
          </form>

          {/* Kolom Kanan: Hasil Estimasi Biaya, Satuan & Periode, dan Disclaimer (KEL2-166, KEL2-167, KEL2-168) */}
          <div className="space-y-6">
            {/* 3 Kartu Metrik Utama */}
            <div className="grid gap-4 sm:grid-cols-3">
              {/* Kartu 1: Total Estimasi Biaya Penggantian */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E40AF]">
                    Total Estimasi Penggantian
                  </span>
                  <span className="rounded-md bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white">
                    ESTIMASI
                  </span>
                </div>
                <p
                  data-testid="total-replacement-cost"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-[#2563EB]"
                >
                  {formatIdr(currentResult.totalEstimatedCostIdr)}
                </p>
                <span
                  data-testid="unit-and-period-summary"
                  className="mt-1 block text-[11px] text-slate-600"
                >
                  {formatNumberId(currentResult.batteryCapacityKwh, 2)} kWh ·{" "}
                  {currentResult.referencePeriod}
                </span>
              </div>

              {/* Kartu 2: Estimasi Cadangan Biaya per Tahun */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Cadangan Biaya per Tahun
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 num">
                    Rp/tahun
                  </span>
                </div>
                <p
                  data-testid="annual-reserve-cost"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900"
                >
                  {formatIdr(currentResult.annualReserveCostIdr)}
                </p>
                <span className="mt-1 block text-xs text-slate-400">
                  Selama periode {currentResult.horizonYears} tahun kepemilikan
                </span>
              </div>

              {/* Kartu 3: Estimasi Cadangan Biaya per Bulan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Cadangan Biaya per Bulan
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 num">
                    Rp/bulan
                  </span>
                </div>
                <p
                  data-testid="monthly-reserve-cost"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900"
                >
                  {formatIdr(currentResult.monthlyReserveCostIdr)}
                </p>
                <span className="mt-1 block text-xs text-slate-400">
                  Setara {currentResult.horizonYears * 12} bulan masa pakai
                </span>
              </div>
            </div>

            {/* Rincian Komponen Biaya & Satuan/Periode yang Jelas (KEL2-166 & KEL2-167) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Rincian Komponen Estimasi Biaya Penggantian Baterai
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Parameter: {currentResult.pricePresetName} ({currentResult.chemistry})
                  </p>
                </div>
                <span
                  data-testid="price-unit-label"
                  className="inline-flex items-center rounded-xl border border-blue-200 bg-[#EEF5FF] px-3 py-1 text-xs font-bold text-[#2563EB]"
                >
                  Satuan: { formatIdr(currentResult.pricePerKwhIdr) } / kWh
                </span>
              </div>

              {/* Proporsi Visual Biaya Pack Baterai vs Jasa Instalasi */}
              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    Proporsi Biaya Modul Pack Baterai ({packSharePct}%) vs Jasa Instalasi ({installSharePct}%)
                  </span>
                  <span className="num font-bold text-slate-900">
                    Total: {formatIdr(currentResult.totalEstimatedCostIdr)}
                  </span>
                </div>
                <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-[#2563EB] transition-all duration-300"
                    style={{ width: `${packSharePct}%` }}
                    title={`Biaya Pack Baterai: ${formatIdr(currentResult.packCostIdr)}`}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${installSharePct}%` }}
                    title={`Biaya Jasa Instalasi: ${formatIdr(currentResult.installationFeeIdr)}`}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                    Biaya Pack Baterai ({formatNumberId(currentResult.batteryCapacityKwh, 2)} kWh × {formatIdr(currentResult.pricePerKwhIdr)}/kWh)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    Jasa Instalasi, Pendingin &amp; Kalibrasi BMS
                  </span>
                </div>
              </div>

              {/* Tabel Rincian Biaya dengan Satuan & Periode yang Jelas (KEL2-167) */}
              <div className="mt-6 overflow-x-auto">
                <table
                  data-testid="replacement-breakdown-table"
                  className="w-full border-collapse text-left text-xs"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2.5">Komponen Biaya</th>
                      <th className="px-3 py-2.5">Parameter &amp; Satuan</th>
                      <th className="px-3 py-2.5">Periode Acuan</th>
                      <th className="px-3 py-2.5 text-right">Nilai Estimasi (IDR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        Modul / Pack Baterai Utama
                        {currentResult.evModelName && (
                          <span className="block text-[11px] font-normal text-slate-500">
                            Unit: {currentResult.evModelName}
                          </span>
                        )}
                      </td>
                      <td className="num px-3 py-3 text-slate-700">
                        {formatNumberId(currentResult.batteryCapacityKwh, 2)} kWh ×{" "}
                        {formatIdr(currentResult.pricePerKwhIdr)} ({currentResult.priceUnitLabel})
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {currentResult.referencePeriod}
                      </td>
                      <td
                        data-testid="pack-cost-result"
                        className="num px-3 py-3 text-right font-bold text-slate-900"
                      >
                        {formatIdr(currentResult.packCostIdr)}
                      </td>
                    </tr>

                    <tr>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        Jasa Instalasi, Soket HV &amp; Kalibrasi BMS
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        Tarif paket pengerjaan bengkel resmi (Rp / penggantian)
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {currentResult.referencePeriod}
                      </td>
                      <td
                        data-testid="installation-cost-result"
                        className="num px-3 py-3 text-right font-bold text-slate-900"
                      >
                        {formatIdr(currentResult.installationFeeIdr)}
                      </td>
                    </tr>

                    <tr className="bg-[#EEF5FF]/70">
                      <td className="px-3 py-3 font-bold text-[#1E40AF]">
                        Total Estimasi Biaya Penggantian Baterai
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#1E40AF]">
                        Mata Uang: {currentResult.currencyUnit} (Sekali Ganti)
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#1E40AF]">
                        {currentResult.referencePeriod}
                      </td>
                      <td className="num px-3 py-3 text-right text-sm font-extrabold text-[#2563EB]">
                        {formatIdr(currentResult.totalEstimatedCostIdr)}
                      </td>
                    </tr>

                    <tr>
                      <td className="px-3 py-3 font-semibold text-slate-700">
                        Alokasi Cadangan Biaya Jangka Panjang
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {formatIdr(currentResult.annualReserveCostIdr)} / tahun ·{" "}
                        {formatIdr(currentResult.monthlyReserveCostIdr)} / bulan
                      </td>
                      <td
                        data-testid="horizon-period-label"
                        className="px-3 py-3 text-slate-600"
                      >
                        {currentResult.horizonPeriodLabel}
                      </td>
                      <td className="num px-3 py-3 text-right font-bold text-emerald-700">
                        {formatIdr(currentResult.monthlyReserveCostIdr)} / bln
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Kartu Konteks Garansi & Usia Pakai Baterai EV */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  PERLINDUNGAN GARANSI PABRIKAN
                </span>
                <p className="mt-1 font-heading text-lg font-extrabold text-slate-900">
                  Garansi Umum ±{currentResult.warrantyYears} Tahun
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Mayoritas pabrikan EV menanggung penggantian baterai jika State of Health (SoH) turun di bawah 70% dalam masa garansi {currentResult.warrantyYears} tahun.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  ESTIMASI USIA PAKAI EFEKTIF
                </span>
                <p className="mt-1 font-heading text-lg font-extrabold text-slate-900">
                  Usia Pakai ±{currentResult.estimatedLifespanYears} Tahun
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Dengan manajemen pengisian daya yang baik, baterai {currentResult.chemistry} umumnya bertahan hingga {currentResult.estimatedLifespanYears} tahun sebelum memerlukan penggantian penuh.
                </p>
              </div>
            </div>

            {/* KEL2-168 / AC #5: Keterangan Bahwa Hasil Ditandai Sebagai Estimasi */}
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
                    Keterangan Penting: Hasil Ditandai Sebagai Estimasi
                  </h4>
                  <p className="mt-1 leading-relaxed text-amber-800">
                    {currentResult.estimationDisclaimer ||
                      DEFAULT_REPLACEMENT_DISCLAIMER}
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
