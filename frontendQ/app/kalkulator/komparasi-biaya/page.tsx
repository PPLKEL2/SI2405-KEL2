"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatNumberId, formatRupiah } from "@/lib/api";

const FALLBACK_BBM_TARIFFS = [
  { code: "BBM_PERTALITE_RON90", name: "Pertalite (RON 90)", category: "BBM", pricePerUnit: 10000 },
  { code: "BBM_PERTAMAX_RON92", name: "Pertamax (RON 92)", category: "BBM", pricePerUnit: 12950 },
  { code: "BBM_PERTAMAX_TURBO_RON98", name: "Pertamax Turbo (RON 98)", category: "BBM", pricePerUnit: 14400 },
  { code: "BBM_BIOSOLAR_CN48", name: "Bio Solar Subsidi (CN 48)", category: "BBM", pricePerUnit: 6800 },
];

export default function ComparisonCalculatorPage() {
  const [fuelTariffs, setFuelTariffs] = useState<any[]>(FALLBACK_BBM_TARIFFS);
  const [fuelTypeCode, setFuelTypeCode] = useState("BBM_PERTALITE_RON90");

  const [dailyDistanceKm, setDailyDistanceKm] = useState("60");
  const [iceKmPerLiter, setIceKmPerLiter] = useState("45");
  const [fuelPricePerLiter, setFuelPricePerLiter] = useState("10000");
  const [evConsumptionKwh100km, setEvConsumptionKwh100km] = useState("3.2");
  const [homeTariffPerKwh, setHomeTariffPerKwh] = useState("1444.7");
  const [spkluTariffPerKwh, setSpkluTariffPerKwh] = useState("2466");
  const [homeChargingPercentage, setHomeChargingPercentage] = useState("85");
  const [plnHomeTariffs, setPlnHomeTariffs] = useState<any[]>([]);
  const [spkluTariffs, setSpkluTariffs] = useState<any[]>([]);
  const [selectedPlnCode, setSelectedPlnCode] = useState<string>("PLN_R1_1300_2200VA");
  const [selectedSpkluCode, setSelectedSpkluCode] = useState<string>("");
  const [incentivePolicies, setIncentivePolicies] = useState<any[]>([]);
  const [selectedIncentiveId, setSelectedIncentiveId] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);

  useEffect(() => {
    apiFetch<{ data: { energyTariffs: any[]; evIncentives: any[] } }>("/reference/bootstrap")
      .then((res) => {
        const allTariffs = res.data.energyTariffs || [];
        const bbmList = allTariffs.filter((t: any) => t.category === "BBM");
        const plnList = allTariffs.filter((t: any) => t.category === "PLN_HOME");
        const spkluList = allTariffs.filter((t: any) => t.category === "SPKLU");
        setPlnHomeTariffs(plnList);
        setSpkluTariffs(spkluList);

        if (bbmList.length > 0) {
          setFuelTariffs(bbmList);
          const pertalite =
            bbmList.find((t: any) => t.code === "BBM_PERTALITE_RON90") || bbmList[0];
          setFuelTypeCode(pertalite.code);
          setFuelPricePerLiter(String(pertalite.pricePerUnit));
        }
        const pln =
          plnList.find((t: any) => t.code === "PLN_R1_1300_2200VA") ||
          plnList[0];
        const spklu = spkluList[0];
        if (pln) {
          setSelectedPlnCode(pln.code);
          setHomeTariffPerKwh(String(pln.pricePerUnit));
        }
        if (spklu) {
          setSelectedSpkluCode(spklu.code);
          setSpkluTariffPerKwh(String(spklu.pricePerUnit));
        }

        const incentives = res.data.evIncentives || [];
        setIncentivePolicies(incentives);
      })
      .catch(() => {});
  }, []);

  const runCalc = async (override?: Record<string, any>) => {
    setErrorMsg(null);

    const getVal = (testId: string, fallback: string) => {
      if (typeof document === "undefined") return fallback;
      const el = document.querySelector(`[data-testid="${testId}"]`) as HTMLInputElement | null;
      return el !== null ? el.value : fallback;
    };

    const rawDist = getVal(
      "distance-input",
      override?.dailyDistanceKm !== undefined ? String(override.dailyDistanceKm) : dailyDistanceKm
    );
    const rawBbmEff = getVal(
      "bbm-efficiency-input",
      override?.iceKmPerLiter !== undefined ? String(override.iceKmPerLiter) : iceKmPerLiter
    );
    const rawBbmPrice = getVal(
      "bbm-price-input",
      override?.fuelPricePerLiter !== undefined
        ? String(override.fuelPricePerLiter)
        : fuelPricePerLiter
    );
    const rawEvCons = getVal(
      "ev-consumption-input",
      override?.evConsumptionKwh100km !== undefined
        ? String(override.evConsumptionKwh100km)
        : evConsumptionKwh100km
    );
    const rawHomeTariff = getVal(
      "home-tariff-input",
      override?.homeTariffPerKwh !== undefined
        ? String(override.homeTariffPerKwh)
        : homeTariffPerKwh
    );
    const rawHomeShare = getVal(
      "home-charging-share-input",
      override?.homeChargingPercentage !== undefined
        ? String(override.homeChargingPercentage)
        : homeChargingPercentage
    );

    if (rawDist.trim() === "") {
      setErrorMsg("Jarak tempuh harian wajib diisi.");
      return;
    }
    const dist = Number(rawDist);
    if (!Number.isFinite(dist) || dist <= 0) {
      setErrorMsg("Jarak tempuh harus diisi angka lebih besar dari 0 km.");
      return;
    }

    if (rawBbmEff.trim() === "") {
      setErrorMsg("Efisiensi BBM wajib diisi.");
      return;
    }
    const bbmEff = Number(rawBbmEff);
    if (!Number.isFinite(bbmEff) || bbmEff <= 0) {
      setErrorMsg("Efisiensi BBM harus diisi angka lebih besar dari 0 km/liter.");
      return;
    }

    if (rawBbmPrice.trim() === "") {
      setErrorMsg("Harga BBM wajib diisi.");
      return;
    }
    const bbmPrice = Number(rawBbmPrice);
    if (!Number.isFinite(bbmPrice) || bbmPrice <= 0) {
      setErrorMsg("Harga BBM harus diisi angka lebih besar dari Rp 0.");
      return;
    }

    if (rawEvCons.trim() === "") {
      setErrorMsg("Konsumsi energi EV wajib diisi.");
      return;
    }
    const evCons = Number(rawEvCons);
    if (!Number.isFinite(evCons) || evCons <= 0) {
      setErrorMsg("Konsumsi energi EV harus diisi angka lebih besar dari 0 kWh/100 km.");
      return;
    }

    if (rawHomeTariff.trim() === "") {
      setErrorMsg("Tarif listrik PLN wajib diisi.");
      return;
    }
    const homeTariff = Number(rawHomeTariff);
    if (!Number.isFinite(homeTariff) || homeTariff <= 0) {
      setErrorMsg("Tarif listrik PLN harus diisi angka lebih besar dari Rp 0.");
      return;
    }

    setDailyDistanceKm(rawDist);
    setIceKmPerLiter(rawBbmEff);
    setFuelPricePerLiter(rawBbmPrice);
    setEvConsumptionKwh100km(rawEvCons);
    setHomeTariffPerKwh(rawHomeTariff);
    setHomeChargingPercentage(rawHomeShare);

    setLoading(true);
    try {
      const payload = {
        dailyDistanceKm: dist,
        iceKmPerLiter: bbmEff,
        fuelPricePerLiter: bbmPrice,
        evConsumptionKwh100km: evCons,
        homeTariffPerKwh: homeTariff,
        spkluTariffPerKwh: Number(spkluTariffPerKwh),
        homeChargingPercentage: Number(rawHomeShare || "100"),
        ...override,
      };
      const res = await apiFetch<{ data: any }>("/calculations/comparison", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResult(res.data);
    } catch (err) {
      // ponytail: only surface backend validation errors; offline backend falls back to real-time local calc
      if (err instanceof ApiHttpError) {
        setErrorMsg(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCalc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const DAYS_PER_MONTH = 30;
  const distNum = Number(dailyDistanceKm) > 0 ? Number(dailyDistanceKm) : 60;
  const bbmEffNum = Number(iceKmPerLiter) > 0 ? Number(iceKmPerLiter) : 12;
  const bbmPriceNum = Number(fuelPricePerLiter) > 0 ? Number(fuelPricePerLiter) : 10000;
  const evConsNum = Number(evConsumptionKwh100km) > 0 ? Number(evConsumptionKwh100km) : 15;
  const homeTariffNum = Number(homeTariffPerKwh) > 0 ? Number(homeTariffPerKwh) : 1444.7;
  const parsedShare = Number(homeChargingPercentage);
  const homeShareNum =
    Number.isFinite(parsedShare) && homeChargingPercentage.trim() !== ""
      ? Math.min(100, Math.max(0, parsedShare)) / 100
      : 1;
  const spkluTariffNum = Number(spkluTariffPerKwh || "2466");

  const blendedTariff =
    homeShareNum >= 1
      ? homeTariffNum
      : homeTariffNum * homeShareNum + spkluTariffNum * (1 - homeShareNum);

  const monthlyDistanceKm = distNum * DAYS_PER_MONTH;
  const annualDistanceKm = distNum * 365;
  const homeSharePct = Math.round(homeShareNum * 100);
  const spkluSharePct = 100 - homeSharePct;
  const bbmEffDecimals = bbmEffNum % 1 === 0 ? 0 : 1;
  const formattedBbmEff = formatNumberId(bbmEffNum, bbmEffDecimals);
  const formattedMonthlyDist = formatNumberId(monthlyDistanceKm, 0);

  const bbmDailyLiters = distNum / bbmEffNum;
  const bbmMonthlyLiters = monthlyDistanceKm / bbmEffNum;
  const bbmDailyCost = Math.round(bbmDailyLiters * bbmPriceNum);
  const bbmMonthly = Math.round(bbmMonthlyLiters * bbmPriceNum);
  const bbmAnnualCost = Math.round((annualDistanceKm / bbmEffNum) * bbmPriceNum);
  const bbmCostPerKm =
    monthlyDistanceKm > 0 ? Math.round(bbmMonthly / monthlyDistanceKm) : 0;

  const evDailyKwh = (distNum * evConsNum) / 100;
  const evMonthlyKwh = (monthlyDistanceKm * evConsNum) / 100;
  const evHomeMonthlyKwh = evMonthlyKwh * homeShareNum;
  const evSpkluMonthlyKwh = evMonthlyKwh * (1 - homeShareNum);
  const evDailyCost = Math.round(evDailyKwh * blendedTariff);
  const evMonthly = Math.round(evMonthlyKwh * blendedTariff);
  const evAnnualCost = Math.round(((annualDistanceKm * evConsNum) / 100) * blendedTariff);
  const evCostPerKm =
    monthlyDistanceKm > 0 ? Math.round(evMonthly / monthlyDistanceKm) : 0;

  const diffDaily = bbmDailyCost - evDailyCost;
  const diffMonthly = bbmMonthly - evMonthly;
  const diffAnnual = diffMonthly * 12;
  const diffCostPerKm = bbmCostPerKm - evCostPerKm;
  const pct = bbmMonthly > 0 ? Math.round((diffMonthly / bbmMonthly) * 100) : 0;

  const maxBarCost = Math.max(bbmMonthly, evMonthly, 1);
  const bbmBarHeightPx = Math.max(24, Math.round((bbmMonthly / maxBarCost) * 128));
  const evBarHeightPx = Math.max(24, Math.round((evMonthly / maxBarCost) * 128));

  const activeIncentiveObj = incentivePolicies.find((i) => i.id === selectedIncentiveId);
  const incentiveDiscountIdr = activeIncentiveObj
    ? activeIncentiveObj.valueType === "FIXED_AMOUNT"
      ? Number(activeIncentiveObj.value)
      : Math.round(25000000 * (Number(activeIncentiveObj.value) / 100))
    : 0;

  const netVehiclePriceGap = Math.max(1000000, 13700000 - incentiveDiscountIdr);
  const paybackMonths = diffMonthly > 0 ? Math.round(netVehiclePriceGap / diffMonthly) : 36;
  const paybackYears = Math.floor(paybackMonths / 12);
  const paybackRemMonths = paybackMonths % 12;

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Komparasi Biaya BBM vs Listrik
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Bandingkan langsung pengeluaran energi kendaraan konvensional dan listrik pada rute tempuh yang sama.
          </p>
        </div>

        {errorMsg && (
          <div
            data-testid="validation-message"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Panel Kiri: Form Parameter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCalc();
            }}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* Jarak per hari */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Jarak per hari
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {dailyDistanceKm} km
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="300"
                step="5"
                value={Number(dailyDistanceKm) || 60}
                onChange={(e) => {
                  setDailyDistanceKm(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="distance-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ dailyDistanceKm: Number(e.target.value) });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  data-testid="distance-input"
                  defaultValue="60"
                  onChange={(e) => {
                    setDailyDistanceKm(e.target.value);
                  }}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] text-slate-400">km / hari</span>
              </div>
            </div>

            {/* Efisiensi Kendaraan BBM */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800">
                  Efisiensi kendaraan BBM (km/liter)
                </label>
                <span className="num shrink-0 text-xs font-bold text-[#2563EB]">
                  {formattedBbmEff} km/l
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="75"
                step="1"
                value={Number(iceKmPerLiter) || 45}
                onChange={(e) => {
                  setIceKmPerLiter(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="bbm-efficiency-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ iceKmPerLiter: Number(e.target.value) });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  data-testid="bbm-efficiency-input"
                  defaultValue="45"
                  onChange={(e) => {
                    setIceKmPerLiter(e.target.value);
                  }}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] text-slate-400">km / liter</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                {formattedBbmEff} km/liter berarti kendaraan menempuh {formattedBbmEff} km dengan 1 liter BBM.
              </p>
            </div>

            {/* Jenis BBM & Tarif */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="comp-fuel-type" className="text-xs font-bold text-slate-800">
                  Jenis BBM &amp; Tarif
                </label>
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Tarif Superadmin
                </span>
              </div>
              <select
                id="comp-fuel-type"
                value={fuelTypeCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setFuelTypeCode(code);
                  const t = fuelTariffs.find((item) => item.code === code);
                  if (t) {
                    setFuelPricePerLiter(String(t.pricePerUnit));
                    runCalc({ fuelPricePerLiter: t.pricePerUnit });
                  }
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {fuelTariffs.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="mt-1.5 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                <span>Harga resmi per liter:</span>
                <span className="num font-bold text-slate-900">
                  {formatRupiah(Number(fuelPricePerLiter))} / liter
                </span>
              </div>
            </div>

            {/* Konsumsi EV */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Konsumsi Listrik EV
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {evConsumptionKwh100km} kWh/100km
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="25"
                step="0.1"
                value={Number(evConsumptionKwh100km) || 3.2}
                onChange={(e) => {
                  setEvConsumptionKwh100km(e.target.value);
                  const el =
                    typeof document !== "undefined"
                      ? (document.querySelector(
                          '[data-testid="ev-consumption-input"]'
                        ) as HTMLInputElement | null)
                      : null;
                  if (el) el.value = e.target.value;
                  runCalc({ evConsumptionKwh100km: Number(e.target.value) });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  data-testid="ev-consumption-input"
                  defaultValue="3.2"
                  onChange={(e) => {
                    setEvConsumptionKwh100km(e.target.value);
                  }}
                  className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-xs num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="text-[11px] text-slate-400">kWh / 100 km</span>
              </div>
            </div>

            {/* Porsi Home Charging */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Porsi Charging Rumah
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {homeSharePct}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={Number(homeChargingPercentage) || 85}
                onChange={(e) => {
                  setHomeChargingPercentage(e.target.value);
                  runCalc({ homeChargingPercentage: Number(e.target.value) });
                }}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Charging rumah ({homeSharePct}%):</span>
                  <span className="num font-semibold text-slate-800">
                    PLN {formatRupiah(Number(homeTariffPerKwh))}/kWh
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Charging SPKLU ({spkluSharePct}%):</span>
                  <span className="num font-semibold text-slate-800">
                    {formatRupiah(Number(spkluTariffPerKwh))}/kWh
                  </span>
                </div>
              </div>

              {/* Dropdown Golongan Listrik PLN Rumah (Superadmin PBI 69) */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="comp-pln-tariff" className="text-xs font-bold text-slate-800">
                    Golongan Listrik PLN Rumah
                  </label>
                  <span className="inline-flex items-center gap-1 rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563EB]">
                    Tarif Superadmin
                  </span>
                </div>
                <select
                  id="comp-pln-tariff"
                  data-testid="comp-pln-tariff"
                  value={selectedPlnCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSelectedPlnCode(code);
                    const t = plnHomeTariffs.find((item) => item.code === code);
                    if (t) {
                      setHomeTariffPerKwh(String(t.pricePerUnit));
                      runCalc({ homeTariffPerKwh: Number(t.pricePerUnit) });
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  {plnHomeTariffs.map((t) => (
                    <option key={t.id || t.code} value={t.code}>
                      {t.name} ({formatRupiah(Number(t.pricePerUnit))}/kWh)
                    </option>
                  ))}
                </select>
              </div>

              {/* Dropdown Tarif SPKLU (Superadmin PBI 69) */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="comp-spklu-tariff" className="text-xs font-bold text-slate-800">
                    Pilihan Tarif SPKLU
                  </label>
                  <span className="inline-flex items-center gap-1 rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563EB]">
                    Tarif Superadmin
                  </span>
                </div>
                <select
                  id="comp-spklu-tariff"
                  data-testid="comp-spklu-tariff"
                  value={selectedSpkluCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSelectedSpkluCode(code);
                    const t = spkluTariffs.find((item) => item.code === code);
                    if (t) {
                      setSpkluTariffPerKwh(String(t.pricePerUnit));
                      runCalc({ spkluTariffPerKwh: Number(t.pricePerUnit) });
                    }
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  {spkluTariffs.map((t) => (
                    <option key={t.id || t.code} value={t.code}>
                      {t.name} ({formatRupiah(Number(t.pricePerUnit))}/kWh)
                    </option>
                  ))}
                </select>
              </div>

              {/* Dropdown Kebijakan Insentif & Pajak EV (Superadmin PBI 68) */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="comp-incentive-select" className="text-xs font-bold text-slate-800">
                    Kebijakan Insentif &amp; Subsidi EV
                  </label>
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700">
                    PBI 68 Superadmin
                  </span>
                </div>
                <select
                  id="comp-incentive-select"
                  data-testid="comp-incentive-select"
                  value={selectedIncentiveId}
                  onChange={(e) => setSelectedIncentiveId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">Tanpa Insentif Tambahan</option>
                  {incentivePolicies.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.name} ({inc.valueType === "FIXED_AMOUNT" ? formatRupiah(Number(inc.value)) : `${inc.value}%`})
                    </option>
                  ))}
                </select>
                {activeIncentiveObj && (
                  <div className="mt-2 rounded-xl bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
                    <div className="font-semibold text-amber-800">
                      Potongan: {activeIncentiveObj.valueType === "FIXED_AMOUNT" ? formatRupiah(Number(activeIncentiveObj.value)) : `${activeIncentiveObj.value}%`}
                    </div>
                    <div className="text-[10px] text-amber-700">
                      {activeIncentiveObj.calculationBasis || activeIncentiveObj.description || "Kebijakan resmi subsidi / pajak KBLBB"}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => runCalc()}
              data-testid="calculate-button"
              className="mt-6 flex h-9 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
            >
              {loading ? "Menghitung..." : "Perbarui Perbandingan"}
            </button>
          </form>

          {/* Panel Kanan: Kartu Metrik + Grafik Vertikal + Tabel Rincian */}
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-slate-500">Biaya BBM / bulan</span>
                <p
                  data-testid="bbm-monthly-cost"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-slate-900"
                >
                  {formatRupiah(bbmMonthly)}
                </p>
                <span className="mt-1.5 block text-xs leading-relaxed text-slate-500">
                  {formatNumberId(bbmMonthlyLiters, 1)} liter untuk menempuh{" "}
                  {formattedMonthlyDist} km/bulan.
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-slate-500">Biaya Listrik / bulan</span>
                <p
                  data-testid="ev-monthly-cost"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-[#2563EB]"
                >
                  {formatRupiah(evMonthly)}
                </p>
                <span className="mt-1.5 block text-xs leading-relaxed text-slate-500">
                  {formatNumberId(evMonthlyKwh, 1)} kWh untuk menempuh jarak yang sama:{" "}
                  {formattedMonthlyDist} km/bulan.
                </span>
                <span className="mt-1 block text-[11px] text-slate-400">
                  Rumah {homeSharePct}% ({formatNumberId(evHomeMonthlyKwh, 1)} kWh) · SPKLU{" "}
                  {spkluSharePct}% ({formatNumberId(evSpkluMonthlyKwh, 1)} kWh)
                </span>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-800">
                    Hemat Bulanan
                  </span>
                  <span
                    data-testid="savings-percentage"
                    className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                  >
                    {pct}%
                  </span>
                </div>
                <p
                  data-testid="monthly-savings"
                  className="mt-1.5 num font-heading text-2xl font-extrabold text-[#059669]"
                >
                  {formatRupiah(diffMonthly)}
                </p>
                <span className="mt-1.5 block text-xs leading-relaxed text-emerald-800">
                  Dibandingkan pada jarak {formattedMonthlyDist} km/bulan.
                </span>
                <span className="mt-0.5 block text-[11px] text-emerald-700">
                  Hemat {formatRupiah(diffAnnual)} per tahun
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Total biaya bulanan untuk jarak {formattedMonthlyDist} km
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Berdasarkan jarak tempuh {formatNumberId(distNum, 0)} km/hari ×{" "}
                    {DAYS_PER_MONTH} hari/bulan
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-400">Estimasi Balik Modal</span>
                  <p className="font-heading text-sm font-extrabold text-slate-900">
                    {paybackYears > 0
                      ? `${paybackYears} th ${paybackRemMonths} bln`
                      : `${paybackMonths} bulan`}
                  </p>
                </div>
              </div>

              <div className="mt-8 flex items-end justify-center gap-14 pb-4">
                <div className="flex w-44 flex-col items-center">
                  <span className="num mb-2 text-xs font-bold text-slate-900">
                    {formatRupiah(bbmMonthly)}
                  </span>
                  <div className="flex h-32 w-full items-end">
                    <div
                      style={{ height: `${bbmBarHeightPx}px` }}
                      className="w-full rounded-2xl bg-[#94A3B8] transition-all duration-200"
                    />
                  </div>
                  <span className="mt-2 text-center text-xs font-semibold text-slate-500">
                    BBM (Konvensional)
                  </span>
                </div>

                <div className="flex w-44 flex-col items-center">
                  <span className="num mb-2 text-xs font-bold text-[#2563EB]">
                    {formatRupiah(evMonthly)}
                  </span>
                  <div className="flex h-32 w-full items-end">
                    <div
                      style={{ height: `${evBarHeightPx}px` }}
                      className="w-full rounded-2xl bg-[#2563EB] transition-all duration-200"
                    />
                  </div>
                  <span className="mt-2 text-center text-xs font-semibold text-[#2563EB]">
                    Listrik (EV)
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="font-heading text-base font-bold text-slate-900">
                Rincian Parameter &amp; Perbandingan
              </h3>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="pb-2 font-semibold">Periode / Metrik</th>
                      <th className="pb-2 font-semibold text-slate-700">
                        Kendaraan BBM
                      </th>
                      <th className="pb-2 font-semibold text-[#2563EB]">
                        Kendaraan Listrik (EV)
                      </th>
                      <th className="pb-2 font-semibold text-emerald-700">
                        Penghematan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2.5 font-medium">
                        Harian ({distNum} km)
                      </td>
                      <td className="num py-2.5">
                        {formatRupiah(bbmDailyCost)}
                      </td>
                      <td className="num py-2.5 text-[#2563EB]">
                        {formatRupiah(evDailyCost)}
                      </td>
                      <td className="num py-2.5 font-bold text-emerald-700">
                        {formatRupiah(diffDaily)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Bulanan (30 hari)</td>
                      <td className="num py-2.5">{formatRupiah(bbmMonthly)}</td>
                      <td className="num py-2.5 text-[#2563EB]">
                        {formatRupiah(evMonthly)}
                      </td>
                      <td className="num py-2.5 font-bold text-emerald-700">
                        {formatRupiah(diffMonthly)} ({pct}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Tahunan (365 hari)</td>
                      <td className="num py-2.5">
                        {formatRupiah(bbmAnnualCost)}
                      </td>
                      <td className="num py-2.5 text-[#2563EB]">
                        {formatRupiah(evAnnualCost)}
                      </td>
                      <td className="num py-2.5 font-bold text-emerald-700">
                        {formatRupiah(diffAnnual)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Biaya energi per km</td>
                      <td className="num py-2.5">
                        {formatRupiah(bbmCostPerKm)} / km
                      </td>
                      <td className="num py-2.5 text-[#2563EB]">
                        {formatRupiah(evCostPerKm)} / km
                      </td>
                      <td className="num py-2.5 font-bold text-emerald-700">
                        {formatRupiah(diffCostPerKm)} / km
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
