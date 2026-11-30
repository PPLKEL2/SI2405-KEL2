"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { apiFetch, formatNumberId, formatRupiah } from "@/lib/api";

interface EvModel {
  id: string;
  brand: string;
  modelName: string;
  category: string;
  consumptionKwh100km: number;
}

const FALLBACK_EV_MODELS: EvModel[] = [
  {
    id: "ev-alva-one",
    brand: "Alva",
    modelName: "One XP",
    category: "Motor",
    consumptionKwh100km: 3.1,
  },
  {
    id: "ev-gesits-g1",
    brand: "Gesits",
    modelName: "G1 DLX",
    category: "Motor",
    consumptionKwh100km: 3.0,
  },
  {
    id: "ev-polytron-fox-r",
    brand: "Polytron",
    modelName: "Fox-R",
    category: "Motor",
    consumptionKwh100km: 2.9,
  },
  {
    id: "ev-united-t1800",
    brand: "United",
    modelName: "T1800",
    category: "Motor",
    consumptionKwh100km: 2.6,
  },
  {
    id: "ev-wuling-air-ev",
    brand: "Wuling",
    modelName: "Air ev Long Range",
    category: "Mobil",
    consumptionKwh100km: 9.2,
  },
  {
    id: "ev-wuling-binguo",
    brand: "Wuling",
    modelName: "BinguoEV 410 km",
    category: "Mobil",
    consumptionKwh100km: 11.4,
  },
  {
    id: "ev-byd-atto-3",
    brand: "BYD",
    modelName: "Atto 3 Extended Range",
    category: "Mobil",
    consumptionKwh100km: 14.9,
  },
  {
    id: "ev-hyundai-ioniq-5",
    brand: "Hyundai",
    modelName: "Ioniq 5 Long Range",
    category: "Mobil",
    consumptionKwh100km: 15.8,
  },
];

const DAYS_PER_MONTH = 30;
const BBM_COMPARATOR_NAME = "Honda Vario 125";
const BBM_EFFICIENCY_KM_PER_LITER = 45;
const BBM_PRICE_PER_LITER = 10000;
const BBM_SERVICE_MONTHLY_IDR = 84600;
const EV_SERVICE_MONTHLY_IDR = 25200;

export default function EvEnergySimulatorPage() {
  const [evModels, setEvModels] = useState<EvModel[]>(FALLBACK_EV_MODELS);
  const [selectedEvId, setSelectedEvId] = useState("ev-alva-one");
  const [dailyDistanceKm, setDailyDistanceKm] = useState("160");
  const [consumptionKwh100km, setConsumptionKwh100km] = useState("3.1");
  const [homeChargingPercentage, setHomeChargingPercentage] = useState("50");
  const [homeTariffPerKwh, setHomeTariffPerKwh] = useState("1444.7");
  const [spkluTariffPerKwh, setSpkluTariffPerKwh] = useState("2466");
  const [plnHomeTariffs, setPlnHomeTariffs] = useState<any[]>([]);
  const [spkluTariffs, setSpkluTariffs] = useState<any[]>([]);
  const [selectedPlnCode, setSelectedPlnCode] = useState<string>("PLN_R1_1300_2200VA");
  const [selectedSpkluCode, setSelectedSpkluCode] = useState<string>("");
  const [manualError, setManualError] = useState<string | null>(null);

  const distInputRef = useRef<HTMLInputElement | null>(null);
  const consInputRef = useRef<HTMLInputElement | null>(null);
  const lastDistValRef = useRef<string>("160");
  const lastConsValRef = useRef<string>("3.1");

  useEffect(() => {
    apiFetch<{ data: { evModels: EvModel[]; energyTariffs: any[] } }>("/reference/bootstrap")
      .then((res) => {
        const apiList = (res.data.evModels || []).filter(
          (m) => Number.isFinite(Number(m.consumptionKwh100km)) && Number(m.consumptionKwh100km) >= 1
        );
        if (apiList.length > 0) {
          setEvModels(apiList);
          const hasAlva = apiList.some((m) => m.id === "ev-alva-one");
          if (!hasAlva) {
            setSelectedEvId(apiList[0].id);
            setConsumptionKwh100km(String(apiList[0].consumptionKwh100km));
          }
        }
        const allTariffs = res.data.energyTariffs || [];
        const plnList = allTariffs.filter((t: any) => t.category === "PLN_HOME");
        const spkluList = allTariffs.filter((t: any) => t.category === "SPKLU");
        setPlnHomeTariffs(plnList);
        setSpkluTariffs(spkluList);

        const pln = plnList.find((t: any) => t.code === "PLN_R1_1300_2200VA") || plnList[0];
        const spklu = spkluList[0];
        if (pln) {
          setSelectedPlnCode(pln.code);
          setHomeTariffPerKwh(String(pln.pricePerUnit));
        }
        if (spklu) {
          setSelectedSpkluCode(spklu.code);
          setSpkluTariffPerKwh(String(spklu.pricePerUnit));
        }
      })
      .catch(() => {});
  }, []);

  // ponytail: sync WebDriver element.clear() / send_keys() DOM mutations
  useEffect(() => {
    const timer = setInterval(() => {
      if (distInputRef.current) {
        const domVal = distInputRef.current.value;
        if (domVal !== lastDistValRef.current) {
          lastDistValRef.current = domVal;
          setDailyDistanceKm(domVal);
          setManualError(null);
        }
      }
      if (consInputRef.current) {
        const domCons = consInputRef.current.value;
        if (domCons !== lastConsValRef.current) {
          lastConsValRef.current = domCons;
          setConsumptionKwh100km(domCons);
          setManualError(null);
        }
      }
    }, 80);
    return () => clearInterval(timer);
  }, []);

  const selectedModel =
    evModels.find((m) => m.id === selectedEvId) ||
    FALLBACK_EV_MODELS.find((m) => m.id === selectedEvId) ||
    evModels[0] ||
    FALLBACK_EV_MODELS[0];

  const handleSelectModel = (nextId: string) => {
    setSelectedEvId(nextId);
    const found =
      evModels.find((m) => m.id === nextId) ||
      FALLBACK_EV_MODELS.find((m) => m.id === nextId);
    if (found) {
      const nextCons = String(found.consumptionKwh100km);
      lastConsValRef.current = nextCons;
      setConsumptionKwh100km(nextCons);
      if (consInputRef.current) {
        consInputRef.current.value = nextCons;
      }
    }
    setManualError(null);
  };

  const handleCalculateClick = () => {
    const rawDist = distInputRef.current ? distInputRef.current.value : dailyDistanceKm;
    const rawCons = consInputRef.current ? consInputRef.current.value : consumptionKwh100km;
    lastDistValRef.current = rawDist;
    lastConsValRef.current = rawCons;
    setDailyDistanceKm(rawDist);
    setConsumptionKwh100km(rawCons);

    if (rawDist.trim() === "" || Number(rawDist) <= 0 || !Number.isFinite(Number(rawDist))) {
      setManualError("Jarak tempuh per hari harus diisi angka lebih besar dari 0 km.");
      return;
    }
    if (rawCons.trim() === "" || Number(rawCons) <= 0 || !Number.isFinite(Number(rawCons))) {
      setManualError("Konsumsi energi harus diisi angka lebih besar dari 0 kWh/100 km.");
      return;
    }
    setManualError(null);
  };

  const rawDist = dailyDistanceKm.trim();
  const parsedDist = Number(rawDist);
  const rawCons = consumptionKwh100km.trim();
  const parsedCons = Number(rawCons);

  const validationError =
    manualError ||
    (rawDist === ""
      ? "Jarak tempuh per hari wajib diisi."
      : !Number.isFinite(parsedDist) || parsedDist <= 0
      ? "Jarak tempuh per hari harus diisi angka lebih besar dari 0 km."
      : rawCons === ""
      ? "Konsumsi energi wajib diisi."
      : !Number.isFinite(parsedCons) || parsedCons <= 0
      ? "Konsumsi energi harus diisi angka lebih besar dari 0 kWh/100 km."
      : null);

  const safeDist = !validationError ? parsedDist : 0;
  const evEfficiencyKwh100km = !validationError
    ? parsedCons
    : Number(selectedModel?.consumptionKwh100km) || 3.1;

  const parsedHomePct = Number(homeChargingPercentage);
  const homePct = Number.isFinite(parsedHomePct)
    ? Math.min(100, Math.max(0, parsedHomePct))
    : 50;
  const spkluPct = 100 - homePct;

  const homeTariffIdr = Math.round(Number(homeTariffPerKwh) || 1445);
  const spkluTariffIdr = Math.round(Number(spkluTariffPerKwh) || 2466);

  const monthlyDistanceKm = safeDist * DAYS_PER_MONTH;
  const dailyKwh = (safeDist * evEfficiencyKwh100km) / 100;
  const monthlyKwh = (monthlyDistanceKm * evEfficiencyKwh100km) / 100;

  const homeShare = homePct / 100;
  const spkluShare = spkluPct / 100;

  const homeMonthlyKwh = monthlyKwh * homeShare;
  const spkluMonthlyKwh = monthlyKwh * spkluShare;

  const homeCostMonthly = Math.round(homeMonthlyKwh * homeTariffIdr);
  const spkluCostMonthly = Math.round(spkluMonthlyKwh * spkluTariffIdr);
  const totalElectricityCostMonthly = homeCostMonthly + spkluCostMonthly;
  const electricityCostPerKm =
    monthlyDistanceKm > 0 ? Math.round(totalElectricityCostMonthly / monthlyDistanceKm) : 0;

  const bbmMonthlyLiters =
    monthlyDistanceKm > 0 ? monthlyDistanceKm / BBM_EFFICIENCY_KM_PER_LITER : 0;
  const bbmFuelCostMonthly = Math.round(bbmMonthlyLiters * BBM_PRICE_PER_LITER);
  const bbmTotalWithServiceMonthly =
    monthlyDistanceKm > 0 ? bbmFuelCostMonthly + BBM_SERVICE_MONTHLY_IDR : 0;

  const evTotalWithServiceMonthly =
    monthlyDistanceKm > 0 ? totalElectricityCostMonthly + EV_SERVICE_MONTHLY_IDR : 0;

  const costDifferenceMonthly = bbmTotalWithServiceMonthly - evTotalWithServiceMonthly;
  const isEvCheaper = costDifferenceMonthly > 0;
  const isEvMoreExpensive = costDifferenceMonthly < 0;
  const absDifferenceMonthly = Math.abs(costDifferenceMonthly);
  const differencePercentage =
    bbmTotalWithServiceMonthly > 0
      ? Math.round((absDifferenceMonthly / bbmTotalWithServiceMonthly) * 100)
      : 0;

  const maxBarCost = Math.max(bbmTotalWithServiceMonthly, evTotalWithServiceMonthly, 1);
  const bbmBarHeightPx =
    bbmTotalWithServiceMonthly > 0
      ? Math.max(28, Math.round((bbmTotalWithServiceMonthly / maxBarCost) * 120))
      : 28;
  const evBarHeightPx =
    evTotalWithServiceMonthly > 0
      ? Math.max(28, Math.round((evTotalWithServiceMonthly / maxBarCost) * 120))
      : 28;

  const dailyKwhDecimals =
    dailyKwh % 1 === 0 ? 0 : Math.round(dailyKwh * 10) === dailyKwh * 10 ? 1 : 2;

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Simulator Konsumsi Energi EV
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Simulasi kebutuhan kWh dan biaya listrik bulanan ({DAYS_PER_MONTH} hari) dibandingkan dengan kendaraan BBM.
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

        <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
          {/* Kolom Kiri: Form Parameter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCalculateClick();
            }}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* 1. Pilihan Kendaraan EV */}
            <div>
              <label
                htmlFor="ev-model-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Pilihan kendaraan EV
              </label>
              <select
                id="ev-model-select"
                data-testid="ev-model-select"
                value={selectedModel?.id || selectedEvId}
                onChange={(e) => handleSelectModel(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {evModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.modelName} · {m.category}
                  </option>
                ))}
              </select>

              <div
                data-testid="ev-efficiency-info"
                className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600"
              >
                <span>Efisiensi kendaraan:</span>
                <span className="num font-bold text-slate-900">
                  Efisiensi: {formatNumberId(evEfficiencyKwh100km, 1)} kWh/100 km
                </span>
              </div>
            </div>

            {/* 2. Jarak Tempuh per Hari */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="distance-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Jarak tempuh per hari
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {safeDist} km/hari
                </span>
              </div>
              <input
                type="range"
                data-testid="distance-slider"
                min="5"
                max="300"
                step="5"
                value={safeDist > 0 ? Math.min(300, safeDist) : 5}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  lastDistValRef.current = nextVal;
                  setDailyDistanceKm(nextVal);
                  setManualError(null);
                  if (distInputRef.current) {
                    distInputRef.current.value = nextVal;
                  }
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    id="distance-input"
                    ref={distInputRef}
                    type="number"
                    min="1"
                    data-testid="distance-input"
                    defaultValue="160"
                    onInput={(e) => {
                      const val = (e.target as HTMLInputElement).value;
                      lastDistValRef.current = val;
                      setDailyDistanceKm(val);
                      setManualError(null);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      lastDistValRef.current = val;
                      setDailyDistanceKm(val);
                      setManualError(null);
                    }}
                    className="h-8 w-24 rounded-lg border border-slate-200 px-2.5 text-xs num focus:border-[#2563EB] focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500">km/hari</span>
                </div>
                <span className="num text-[11px] font-medium text-slate-400">
                  {monthlyDistanceKm.toLocaleString("id-ID")} km/bulan
                </span>
              </div>
            </div>

            {/* 3. Porsi Charging di Rumah */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="home-charging-slider"
                  className="text-xs font-bold text-slate-800"
                >
                  Porsi charging di rumah
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {homePct}%
                </span>
              </div>
              <input
                id="home-charging-slider"
                type="range"
                data-testid="home-charging-slider"
                min="0"
                max="100"
                step="5"
                value={homePct}
                onChange={(e) => setHomeChargingPercentage(e.target.value)}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              {/* Dropdown Golongan Listrik PLN Rumah (Superadmin PBI 69) */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="pln-tariff-select" className="text-[11px] font-bold text-slate-700">
                    Golongan Listrik PLN Rumah
                  </label>
                  <span className="inline-flex items-center gap-1 rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563EB]">
                    Tarif Superadmin
                  </span>
                </div>
                <select
                  id="pln-tariff-select"
                  data-testid="pln-tariff-select"
                  value={selectedPlnCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSelectedPlnCode(code);
                    const found = plnHomeTariffs.find((t) => t.code === code);
                    if (found) setHomeTariffPerKwh(String(found.pricePerUnit));
                  }}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  {plnHomeTariffs.map((t) => (
                    <option key={t.id || t.code} value={t.code}>
                      {t.name} ({formatRupiah(Number(t.pricePerUnit))}/kWh)
                    </option>
                  ))}
                </select>
              </div>

              {/* Dropdown Tarif SPKLU (Superadmin PBI 69) */}
              <div className="mt-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="spklu-tariff-select" className="text-[11px] font-bold text-slate-700">
                    Pilihan Tarif SPKLU
                  </label>
                  <span className="inline-flex items-center gap-1 rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563EB]">
                    Tarif Superadmin
                  </span>
                </div>
                <select
                  id="spklu-tariff-select"
                  data-testid="spklu-tariff-select"
                  value={selectedSpkluCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSelectedSpkluCode(code);
                    const found = spkluTariffs.find((t) => t.code === code);
                    if (found) setSpkluTariffPerKwh(String(found.pricePerUnit));
                  }}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  {spkluTariffs.map((t) => (
                    <option key={t.id || t.code} value={t.code}>
                      {t.name} ({formatRupiah(Number(t.pricePerUnit))}/kWh)
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2.5 space-y-1 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Charging rumah ({homePct}%):</span>
                  <span className="num font-semibold text-slate-800">
                    PLN {formatRupiah(homeTariffIdr)}/kWh
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Charging SPKLU ({spkluPct}%):</span>
                  <span className="num font-semibold text-slate-800">
                    {formatRupiah(spkluTariffIdr)}/kWh
                  </span>
                </div>
              </div>
              <Link
                href="/kalkulator/charging-rumah"
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                Cek kelayakan daya meteran &amp; waktu charging di rumah →
              </Link>
            </div>

            {/* 4. Konsumsi Energi Input Manual */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Efisiensi konsumsi (kWh/100 km)
              </label>
              <input
                ref={consInputRef}
                type="number"
                step="0.1"
                data-testid="consumption-input"
                defaultValue="3.1"
                onInput={(e) => {
                  const val = (e.target as HTMLInputElement).value;
                  lastConsValRef.current = val;
                  setConsumptionKwh100km(val);
                  setManualError(null);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  lastConsValRef.current = val;
                  setConsumptionKwh100km(val);
                  setManualError(null);
                }}
                className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs num focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              data-testid="calculate-button"
              onClick={handleCalculateClick}
              className="mt-6 flex h-9 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
            >
              Perbarui Simulasi
            </button>
          </form>

          {/* Kolom Kanan: 3 Metrik Atas + Komparasi Bulanan + Donut Sumber Charging */}
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {/* Kartu 1: Konsumsi Energi Bulanan & Harian */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-xs font-medium text-slate-500">
                  Konsumsi energi
                </span>
                <div data-testid="energy-result">
                  <p className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900">
                    {formatNumberId(monthlyKwh, 1)} kWh
                    <span className="ml-1 text-xs font-semibold text-slate-500">
                      /bulan
                    </span>
                  </p>
                  <span className="mt-1.5 block text-xs text-slate-500">
                    {formatNumberId(dailyKwh, dailyKwhDecimals)} kWh/hari ({DAYS_PER_MONTH} hari)
                  </span>
                </div>
              </div>

              {/* Kartu 2: Biaya Listrik Bulanan */}
              <div
                data-testid="electricity-cost-result"
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <span className="text-xs font-medium text-slate-500">
                  Biaya listrik
                </span>
                <p className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900">
                  {formatRupiah(totalElectricityCostMonthly)}
                  <span className="ml-1 text-xs font-semibold text-slate-500">
                    /bulan
                  </span>
                </p>
                <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-500">
                  <div className="num">
                    Rumah ({homePct}%):{" "}
                    <strong className="text-slate-700">
                      {formatRupiah(homeCostMonthly)}
                    </strong>
                  </div>
                  <div className="num">
                    SPKLU ({spkluPct}%):{" "}
                    <strong className="text-slate-700">
                      {formatRupiah(spkluCostMonthly)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Kartu 3: Status Hemat / Lebih Mahal vs BBM */}
              <div
                data-testid="comparison-savings-result"
                className={`rounded-2xl border p-5 shadow-xs ${
                  isEvMoreExpensive
                    ? "border-amber-200 bg-amber-50/60"
                    : "border-emerald-200 bg-emerald-50/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      isEvMoreExpensive ? "text-amber-900" : "text-emerald-800"
                    }`}
                  >
                    {isEvMoreExpensive ? "Selisih vs BBM" : "Hemat vs BBM"}
                  </span>
                  {monthlyDistanceKm > 0 && costDifferenceMonthly !== 0 && (
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        isEvMoreExpensive
                          ? "bg-amber-100 text-amber-900"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {isEvCheaper
                        ? `Hemat ${differencePercentage}%`
                        : `+${differencePercentage}%`}
                    </span>
                  )}
                </div>

                {isEvCheaper ? (
                  <>
                    <p className="mt-1.5 num font-heading text-2xl font-extrabold text-[#059669]">
                      {formatRupiah(absDifferenceMonthly)}
                      <span className="ml-1 text-xs font-semibold text-emerald-700">
                        /bulan
                      </span>
                    </p>
                    <span className="mt-1.5 block text-xs text-emerald-700">
                      Lebih hemat sekitar {differencePercentage}% dibanding BBM + servis
                    </span>
                  </>
                ) : isEvMoreExpensive ? (
                  <>
                    <p className="mt-1.5 num font-heading text-xl font-extrabold text-amber-800">
                      EV lebih mahal {formatRupiah(absDifferenceMonthly)}/bulan
                    </p>
                    <span className="mt-1.5 block text-xs text-amber-800">
                      +{differencePercentage}% dibanding pembanding {BBM_COMPARATOR_NAME}
                    </span>
                  </>
                ) : (
                  <>
                    <p className="mt-1.5 num font-heading text-xl font-extrabold text-slate-800">
                      Biaya setara dengan BBM
                    </p>
                    <span className="mt-1.5 block text-xs text-slate-600">
                      Tidak ada selisih biaya bulanan
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Grafik Komparasi Biaya Bulanan */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Komparasi biaya bulanan (BBM + servis vs listrik + servis)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Berdasarkan jarak {safeDist} km/hari ({monthlyDistanceKm.toLocaleString("id-ID")} km/bulan)
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  Pembanding: {BBM_COMPARATOR_NAME} ({BBM_EFFICIENCY_KM_PER_LITER} km/L · BBM{" "}
                  {formatRupiah(BBM_PRICE_PER_LITER)}/L)
                </span>
              </div>

              <div className="mt-7 grid gap-6 sm:grid-cols-2">
                <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <span className="num text-sm font-extrabold text-slate-900">
                    {formatRupiah(bbmTotalWithServiceMonthly)}/bulan
                  </span>
                  <div className="mt-3 flex h-32 w-full max-w-[180px] items-end justify-center">
                    <div
                      style={{ height: `${bbmBarHeightPx}px` }}
                      className="w-full rounded-2xl bg-[#94A3B8] transition-all duration-200"
                    />
                  </div>
                  <span className="mt-3 text-center text-xs font-bold text-slate-800">
                    BBM + Servis ({BBM_COMPARATOR_NAME})
                  </span>
                  <div className="mt-2 w-full space-y-1 border-t border-slate-200/80 pt-2 text-[11px] text-slate-600">
                    <div className="flex justify-between">
                      <span>Biaya BBM ({formatNumberId(bbmMonthlyLiters, 1)} L):</span>
                      <span className="num font-semibold text-slate-800">
                        {formatRupiah(bbmFuelCostMonthly)}/bulan
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Biaya servis BBM:</span>
                      <span className="num font-semibold text-slate-800">
                        {formatRupiah(BBM_SERVICE_MONTHLY_IDR)}/bulan
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center rounded-2xl border border-blue-100 bg-blue-50/30 p-4">
                  <span className="num text-sm font-extrabold text-[#2563EB]">
                    {formatRupiah(evTotalWithServiceMonthly)}/bulan
                  </span>
                  <div className="mt-3 flex h-32 w-full max-w-[180px] items-end justify-center">
                    <div
                      style={{ height: `${evBarHeightPx}px` }}
                      className="w-full rounded-2xl bg-[#2563EB] transition-all duration-200"
                    />
                  </div>
                  <span className="mt-3 text-center text-xs font-bold text-[#2563EB]">
                    Listrik + Servis ({selectedModel?.brand} {selectedModel?.modelName})
                  </span>
                  <div className="mt-2 w-full space-y-1 border-t border-blue-200/60 pt-2 text-[11px] text-slate-600">
                    <div className="flex justify-between">
                      <span>Total listrik ({formatNumberId(monthlyKwh, 1)} kWh):</span>
                      <span className="num font-semibold text-slate-800">
                        {formatRupiah(totalElectricityCostMonthly)}/bulan
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Biaya servis EV:</span>
                      <span className="num font-semibold text-slate-800">
                        {formatRupiah(EV_SERVICE_MONTHLY_IDR)}/bulan
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Rincian Sumber Charging & Biaya Sekunder */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="font-heading text-base font-bold text-slate-900">
                Rincian sumber charging bulanan
              </h3>

              <div className="mt-5 flex flex-col items-center justify-around gap-6 sm:flex-row">
                <div className="relative grid h-36 w-36 place-items-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#1E40AF"
                      strokeWidth="14"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#2563EB"
                      strokeWidth="14"
                      strokeDasharray={`${homePct * 2.38} 238`}
                      strokeDashoffset="0"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="num font-heading text-xl font-extrabold text-slate-900">
                      {homePct}%
                    </p>
                    <p className="text-[10px] text-slate-500">rumah</p>
                  </div>
                </div>

                <div className="w-full max-w-md space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-[#2563EB]" />
                      <span className="text-slate-700">
                        Charging rumah ({homePct}% · {formatNumberId(homeMonthlyKwh, 1)} kWh)
                      </span>
                    </div>
                    <span className="num font-bold text-slate-900">
                      {formatRupiah(homeCostMonthly)}/bulan
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-[#1E40AF]" />
                      <span className="text-slate-700">
                        SPKLU publik ({spkluPct}% · {formatNumberId(spkluMonthlyKwh, 1)} kWh)
                      </span>
                    </div>
                    <span className="num font-bold text-slate-900">
                      {formatRupiah(spkluCostMonthly)}/bulan
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span>Rincian sekunder — Rata-rata biaya energi listrik per km:</span>
                    <span className="num font-semibold text-slate-700">
                      {formatRupiah(electricityCostPerKm)}/km
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
