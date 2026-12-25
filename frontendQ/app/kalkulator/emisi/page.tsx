"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import {
  calculateEmissionEstimate,
  DEFAULT_EMISSION_SAMPLE,
  DEFAULT_EV_EMISSION_UNITS,
  type EmissionCalculationResult,
  type EvEmissionUnit,
  formatDecimalId,
  formatKgCo2e,
  FUEL_EMISSION_FACTORS,
  getFuelEmissionFactor,
} from "@/lib/emission-calculator";

interface BootstrapEvModel {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  consumptionKwh100km: number;
}

const EFFICIENCY_PRESETS = [
  {
    id: "motor",
    testId: "efficiency-preset-motor",
    label: "Motor (45 km/L)",
    value: "45",
  },
  {
    id: "mobil-standar",
    testId: "efficiency-preset-mobil-standar",
    label: "Mobil Standar (12 km/L)",
    value: "12",
  },
  {
    id: "suv",
    testId: "efficiency-preset-suv",
    label: "SUV / MPV (9 km/L)",
    value: "9",
  },
] as const;

const DISTANCE_CHIPS = [
  { value: "30", label: "30 km", testId: "distance-chip-30" },
  { value: "60", label: "60 km", testId: "distance-chip-60" },
  { value: "100", label: "100 km", testId: "distance-chip-100" },
] as const;

export default function EmissionCalculatorPage() {
  const [evUnits, setEvUnits] = useState<EvEmissionUnit[]>(DEFAULT_EV_EMISSION_UNITS);
  const [selectedEvId, setSelectedEvId] = useState<string>(DEFAULT_EMISSION_SAMPLE.evUnitId);
  const [fuelTypeId, setFuelTypeId] = useState<string>(DEFAULT_EMISSION_SAMPLE.fuelTypeId);
  const [distanceInput, setDistanceInput] = useState<string>(
    DEFAULT_EMISSION_SAMPLE.distanceKmPerDay
  );
  const [efficiencyInput, setEfficiencyInput] = useState<string>(
    DEFAULT_EMISSION_SAMPLE.efficiencyKmPerLiter
  );
  const [useSolarRooftop, setUseSolarRooftop] = useState<boolean>(
    DEFAULT_EMISSION_SAMPLE.useSolarRooftop
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    distance?: string;
    efficiency?: string;
    fuelType?: string;
  }>({});

  const [result, setResult] = useState<EmissionCalculationResult | null>(() => {
    const initial = calculateEmissionEstimate({
      fuelTypeId: DEFAULT_EMISSION_SAMPLE.fuelTypeId,
      distanceKmPerDayRaw: DEFAULT_EMISSION_SAMPLE.distanceKmPerDay,
      efficiencyKmPerLiterRaw: DEFAULT_EMISSION_SAMPLE.efficiencyKmPerLiter,
      evUnit: DEFAULT_EV_EMISSION_UNITS[0],
      useSolarRooftop: DEFAULT_EMISSION_SAMPLE.useSolarRooftop,
    });
    return initial.ok && initial.data ? initial.data : null;
  });

  // Muat katalog EV aktif dari backend bila tersedia, tetap pakai fallback bila offline
  useEffect(() => {
    let active = true;
    apiFetch<{ data: { evModels?: BootstrapEvModel[] } }>("/reference/bootstrap")
      .then((res) => {
        if (!active) return;
        const models = res.data?.evModels;
        if (Array.isArray(models) && models.length > 0) {
          const mapped: EvEmissionUnit[] = models
            .filter((m) => m.id && m.brand && m.modelName && m.consumptionKwh100km > 0)
            .map((m) => ({
              id: m.id,
              brand: m.brand,
              modelName: m.modelName,
              category: m.category === "Mobil" ? "Mobil" : "Motor",
              consumptionKwh100km: Number(m.consumptionKwh100km),
            }));
          if (mapped.length > 0) {
            setEvUnits(mapped);
            const existing = mapped.find((m) => m.id === selectedEvId) || mapped[0];
            setSelectedEvId(existing.id);
          }
        }
      })
      .catch(() => {
        // Gunakan fallback katalog lokal tanpa mengganggu perhitungan
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedEvUnit = useMemo(() => {
    return evUnits.find((u) => u.id === selectedEvId) || evUnits[0] || DEFAULT_EV_EMISSION_UNITS[0];
  }, [evUnits, selectedEvId]);

  const selectedFuel = useMemo(() => {
    return getFuelEmissionFactor(fuelTypeId) || FUEL_EMISSION_FACTORS[0];
  }, [fuelTypeId]);

  const runCalculation = (overrides?: {
    fuelTypeId?: string;
    distanceKmPerDayRaw?: string;
    efficiencyKmPerLiterRaw?: string;
    evUnit?: EvEmissionUnit;
    useSolarRooftop?: boolean;
  }) => {
    const response = calculateEmissionEstimate({
      fuelTypeId: overrides?.fuelTypeId ?? fuelTypeId,
      distanceKmPerDayRaw: overrides?.distanceKmPerDayRaw ?? distanceInput,
      efficiencyKmPerLiterRaw: overrides?.efficiencyKmPerLiterRaw ?? efficiencyInput,
      evUnit: overrides?.evUnit ?? selectedEvUnit,
      useSolarRooftop: overrides?.useSolarRooftop ?? useSolarRooftop,
    });

    if (!response.ok || !response.data) {
      setResult(null);
      setErrorMsg(response.error || "Parameter estimasi emisi tidak valid.");
      setFieldErrors(response.fieldErrors || {});
      return;
    }

    setErrorMsg(null);
    setFieldErrors({});
    setResult(response.data);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runCalculation();
  };

  const handleEvUnitChange = (nextId: string) => {
    setSelectedEvId(nextId);
    const nextUnit = evUnits.find((u) => u.id === nextId) || selectedEvUnit;
    if (distanceInput.trim() !== "" && efficiencyInput.trim() !== "") {
      runCalculation({ evUnit: nextUnit });
    }
  };

  const handleFuelTypeChange = (nextFuelId: string) => {
    setFuelTypeId(nextFuelId);
    if (distanceInput.trim() !== "" && efficiencyInput.trim() !== "") {
      runCalculation({ fuelTypeId: nextFuelId });
    }
  };

  const handleDistanceChange = (nextVal: string) => {
    setDistanceInput(nextVal);
    if (efficiencyInput.trim() !== "") {
      runCalculation({ distanceKmPerDayRaw: nextVal });
    } else {
      setResult(null);
    }
  };

  const handleEfficiencyChange = (nextVal: string) => {
    setEfficiencyInput(nextVal);
    if (distanceInput.trim() !== "") {
      runCalculation({ efficiencyKmPerLiterRaw: nextVal });
    } else {
      setResult(null);
    }
  };

  const handleToggleSolar = () => {
    const nextVal = !useSolarRooftop;
    setUseSolarRooftop(nextVal);
    if (distanceInput.trim() !== "" && efficiencyInput.trim() !== "") {
      runCalculation({ useSolarRooftop: nextVal });
    }
  };

  const handleReset = () => {
    setDistanceInput("");
    setEfficiencyInput("");
    setErrorMsg(null);
    setFieldErrors({});
    setResult(null);
  };

  const handleLoadSample = () => {
    const sampleEv =
      evUnits.find((u) => u.id === DEFAULT_EMISSION_SAMPLE.evUnitId) ||
      evUnits[0] ||
      DEFAULT_EV_EMISSION_UNITS[0];
    setSelectedEvId(sampleEv.id);
    setFuelTypeId(DEFAULT_EMISSION_SAMPLE.fuelTypeId);
    setDistanceInput(DEFAULT_EMISSION_SAMPLE.distanceKmPerDay);
    setEfficiencyInput(DEFAULT_EMISSION_SAMPLE.efficiencyKmPerLiter);
    setUseSolarRooftop(DEFAULT_EMISSION_SAMPLE.useSolarRooftop);
    runCalculation({
      fuelTypeId: DEFAULT_EMISSION_SAMPLE.fuelTypeId,
      distanceKmPerDayRaw: DEFAULT_EMISSION_SAMPLE.distanceKmPerDay,
      efficiencyKmPerLiterRaw: DEFAULT_EMISSION_SAMPLE.efficiencyKmPerLiter,
      evUnit: sampleEv,
      useSolarRooftop: DEFAULT_EMISSION_SAMPLE.useSolarRooftop,
    });
  };

  const sliderDistanceValue = useMemo(() => {
    const n = Number(distanceInput);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(200, n);
  }, [distanceInput]);

  // Tinggi bar proporsional dalam piksel agar visual konsisten dan bebas NaN/Infinity
  const barHeights = useMemo(() => {
    if (!result) return { bbmPx: 12, evPx: 12 };
    const maxVal = Math.max(result.bbmYearlyKg, result.evYearlyKg);
    if (!Number.isFinite(maxVal) || maxVal <= 0) {
      return { bbmPx: 12, evPx: 12 };
    }
    const maxHeight = 148;
    const minHeight = 14;
    return {
      bbmPx: Math.max(minHeight, Math.round((result.bbmYearlyKg / maxVal) * maxHeight)),
      evPx: Math.max(minHeight, Math.round((result.evYearlyKg / maxVal) * maxHeight)),
    };
  }, [result]);

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        {/* Header (Figma 18 Kalkulator Emisi) */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Kalkulator Emisi
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Seberapa besar CO₂e yang dihasilkan kendaraan BBM Anda dan pengurangannya setelah
            beralih ke listrik.
          </p>
        </div>

        {/* Error Alert Validasi */}
        {errorMsg && (
          <div
            data-testid="emission-error"
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-xs font-semibold text-red-700"
          >
            <svg
              className="mt-0.5 shrink-0"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Layout 2 Kolom (Figma 18) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
          {/* Kolom Kiri: Form Parameter Penggunaan (KEL2-139, KEL2-140) */}
          <form
            data-testid="emission-form"
            onSubmit={handleSubmit}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* Unit EV */}
            <div>
              <label
                htmlFor="ev-unit-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Unit EV Pembanding
              </label>
              <select
                id="ev-unit-select"
                data-testid="ev-unit-select"
                value={selectedEvUnit.id}
                onChange={(e) => handleEvUnitChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {evUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.brand} {unit.modelName} · {unit.category}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Konsumsi energi: {formatDecimalId(selectedEvUnit.consumptionKwh100km, 1)} kWh / 100
                km
              </p>
            </div>

            {/* Jenis BBM saat ini */}
            <div className="mt-4">
              <label
                htmlFor="fuel-type-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Jenis BBM saat ini
              </label>
              <select
                id="fuel-type-select"
                data-testid="fuel-type-select"
                value={fuelTypeId}
                onChange={(e) => handleFuelTypeChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
              >
                {FUEL_EMISSION_FACTORS.map((fuel) => (
                  <option key={fuel.id} value={fuel.id}>
                    {fuel.name}
                  </option>
                ))}
              </select>
              <p
                data-testid="fuel-factor-inline"
                className="mt-1.5 text-[11px] font-semibold text-slate-600"
              >
                {formatDecimalId(selectedFuel.kgCo2ePerLiter, 2)} kg CO₂e per liter
              </p>
              <p
                data-testid="fuel-source-inline"
                className="mt-0.5 text-[11px] text-slate-400"
              >
                Sumber: {selectedFuel.source}
              </p>
            </div>

            {/* Efisiensi Konsumsi BBM (km/liter) */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="efficiency-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Konsumsi BBM (km/liter)
                </label>
                {efficiencyInput.trim() !== "" && Number(efficiencyInput) > 0 && (
                  <span className="num text-xs font-bold text-[#2563EB]">
                    {efficiencyInput} km/L
                  </span>
                )}
              </div>
              <input
                id="efficiency-input"
                data-testid="efficiency-input"
                type="number"
                step="0.5"
                min="0.1"
                placeholder="Contoh: 45"
                value={efficiencyInput}
                onChange={(e) => handleEfficiencyChange(e.target.value)}
                className={`h-10 w-full rounded-xl border px-3 text-xs font-medium text-slate-900 focus:outline-none ${
                  fieldErrors.efficiency
                    ? "border-red-400 bg-red-50/40 focus:border-red-500"
                    : "border-slate-200 bg-white focus:border-[#2563EB]"
                }`}
              />
              {fieldErrors.efficiency && (
                <p className="mt-1 text-[11px] font-medium text-red-600">
                  {fieldErrors.efficiency}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EFFICIENCY_PRESETS.map((preset) => {
                  const isSelected = efficiencyInput === preset.value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={preset.testId}
                      onClick={() => handleEfficiencyChange(preset.value)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        isSelected
                          ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Jarak per hari */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="distance-input"
                  className="text-xs font-bold text-slate-800"
                >
                  Jarak per hari
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {distanceInput.trim() === "" ? "— km" : `${distanceInput} km`}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="200"
                step="5"
                aria-label="Slider jarak tempuh per hari"
                value={sliderDistanceValue}
                onChange={(e) => handleDistanceChange(e.target.value)}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />
              <div className="mt-2 flex items-center gap-2">
                <input
                  id="distance-input"
                  data-testid="distance-input"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Contoh: 60"
                  value={distanceInput}
                  onChange={(e) => handleDistanceChange(e.target.value)}
                  className={`h-10 w-full rounded-xl border px-3 text-xs font-medium text-slate-900 focus:outline-none ${
                    fieldErrors.distance
                      ? "border-red-400 bg-red-50/40 focus:border-red-500"
                      : "border-slate-200 bg-white focus:border-[#2563EB]"
                  }`}
                />
                <span className="shrink-0 text-xs font-semibold text-slate-500">km/hari</span>
              </div>
              {fieldErrors.distance && (
                <p className="mt-1 text-[11px] font-medium text-red-600">
                  {fieldErrors.distance}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DISTANCE_CHIPS.map((chip) => {
                  const isSelected = distanceInput === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      data-testid={chip.testId}
                      onClick={() => handleDistanceChange(chip.value)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isSelected
                          ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggle Charging dari PLTS atap (Figma 18) */}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Charging dari PLTS atap</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Faktor emisi 0,05 kg CO₂e/kWh
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useSolarRooftop}
                aria-label="Charging dari PLTS atap"
                data-testid="solar-rooftop-toggle"
                onClick={handleToggleSolar}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  useSolarRooftop ? "bg-emerald-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                    useSolarRooftop ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {/* Tombol Aksi */}
            <div className="mt-5 space-y-2">
              <button
                type="submit"
                data-testid="calculate-emission-button"
                className="h-10 w-full rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                Hitung Estimasi Emisi
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="load-sample-button"
                  onClick={handleLoadSample}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Muat Contoh
                </button>
                <button
                  type="button"
                  data-testid="reset-button"
                  onClick={handleReset}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  Reset
                </button>
              </div>
            </div>
          </form>

          {/* Kolom Kanan: Hasil Perhitungan atau Empty State */}
          {result ? (
            <div data-testid="emission-result-section" className="space-y-5">
              {/* Hero Card: Emisi Berkurang per Tahun (Figma 18) */}
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-7 text-center shadow-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  EMISI BERKURANG PER TAHUN
                </p>
                <p className="num mt-2 font-heading text-5xl font-extrabold tracking-tight text-emerald-600 sm:text-[54px]">
                  {formatDecimalId(result.annualReductionKg, 0)}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">kg CO₂e</p>
                <div className="mt-4 inline-flex flex-col items-center rounded-xl bg-emerald-50 px-5 py-2.5 text-emerald-700">
                  <span className="text-xs font-bold">
                    ≈ {formatDecimalId(result.equivalentTreesPerYear, 0)} pohon
                  </span>
                  <span className="text-[11px] text-emerald-600">
                    setara serapan CO₂e per tahun
                  </span>
                </div>
              </div>

              {/* Breakdown Periode Baseline Emisi BBM (KEL2-142) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-sm font-bold text-slate-900">
                      Baseline Emisi Kendaraan BBM per Periode
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Periode jelas: Harian (1 hari), Bulanan (30 hari), dan Tahunan (365 hari)
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {formatDecimalId(result.distanceKmPerDay, 0)} km/hari ·{" "}
                    {formatDecimalId(result.efficiencyKmPerLiter, 1)} km/L
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Harian (1 hari)</p>
                    <p
                      data-testid="bbm-daily-emission"
                      className="num mt-1 font-heading text-base font-extrabold text-slate-900"
                    >
                      {formatKgCo2e(result.bbmDailyKg)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDecimalId(result.dailyFuelLiters, 2)} liter/hari
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Bulanan (30 hari)</p>
                    <p
                      data-testid="bbm-monthly-emission"
                      className="num mt-1 font-heading text-base font-extrabold text-slate-900"
                    >
                      {formatKgCo2e(result.bbmMonthlyKg)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDecimalId(result.monthlyFuelLiters, 1)} liter/bulan
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Tahunan (365 hari)</p>
                    <p
                      data-testid="bbm-yearly-emission"
                      className="num mt-1 font-heading text-base font-extrabold text-slate-900"
                    >
                      {formatKgCo2e(result.bbmYearlyKg)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDecimalId(result.yearlyFuelLiters, 0)} liter/tahun
                    </p>
                  </div>
                </div>
              </div>

              {/* 3 KPI Cards (Figma 18) */}
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Emisi BBM / tahun */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <p className="text-xs font-semibold text-slate-500">Emisi BBM / tahun</p>
                  <p
                    data-testid="bbm-annual-emission"
                    className="num mt-2 font-heading text-xl font-extrabold text-slate-900"
                  >
                    {formatKgCo2e(result.bbmYearlyKg)}
                  </p>
                  <p
                    data-testid="bbm-annual-ton"
                    className="mt-1.5 text-[11px] text-slate-500"
                  >
                    {formatDecimalId(result.bbmYearlyTon, 2)} ton CO₂e/tahun ·{" "}
                    {formatDecimalId(result.yearlyFuelLiters, 0)} liter
                  </p>
                </div>

                {/* Emisi Listrik / tahun */}
                <div
                  data-testid="ev-emission-card"
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <p className="text-xs font-semibold text-slate-500">Emisi listrik / tahun</p>
                  <p className="num mt-2 font-heading text-xl font-extrabold text-slate-900">
                    {formatKgCo2e(result.evYearlyKg)}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {formatDecimalId(result.evYearlyKwh, 0)} kWh ·{" "}
                    {result.useSolarRooftop ? "PLTS atap" : "Jaringan PLN"}
                  </p>
                </div>

                {/* Pengurangan */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">Pengurangan</p>
                    <span className="text-emerald-600" aria-hidden="true">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
                        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
                      </svg>
                    </span>
                  </div>
                  <p className="num mt-2 font-heading text-2xl font-extrabold text-emerald-600">
                    {result.reductionPercentage}%
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                    {formatDecimalId(result.fiveYearReductionKg, 0)} kg CO₂e dalam 5 tahun
                  </p>
                </div>
              </div>

              {/* Bar Chart Perbandingan (Figma 18) */}
              <div
                data-testid="emission-chart-card"
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <h2 className="font-heading text-sm font-bold text-slate-900">
                  BBM vs listrik · kg CO₂e per tahun
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  BBM ({result.fuel.shortLabel}) vs {result.evUnit.brand} {result.evUnit.modelName}{" "}
                  · setelah beralih
                </p>

                <div className="mt-6 grid grid-cols-2 items-end gap-8 px-4 pt-4 sm:px-10">
                  {/* Bar BBM */}
                  <div className="flex flex-col items-center">
                    <span className="num mb-2 text-xs font-extrabold text-slate-800">
                      {formatKgCo2e(result.bbmYearlyKg)}
                    </span>
                    <div
                      className="w-full max-w-[200px] rounded-t-xl bg-slate-400 transition-all duration-300"
                      style={{ height: `${barHeights.bbmPx}px` }}
                    />
                    <span className="mt-2.5 text-xs font-semibold text-slate-600">BBM</span>
                  </div>

                  {/* Bar Listrik */}
                  <div className="flex flex-col items-center">
                    <span className="num mb-2 text-xs font-extrabold text-[#2563EB]">
                      {formatKgCo2e(result.evYearlyKg)}
                    </span>
                    <div
                      className="w-full max-w-[200px] rounded-t-xl bg-[#2563EB] transition-all duration-300"
                      style={{ height: `${barHeights.evPx}px` }}
                    />
                    <span className="mt-2.5 text-center text-xs font-semibold text-slate-600">
                      {result.useSolarRooftop
                        ? "Listrik (PLTS atap)"
                        : "Listrik (jaringan PLN)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Panel Transparansi Faktor Emisi & Sumber (KEL2-140, KEL2-142) */}
              <div
                data-testid="emission-source-info"
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EEF5FF] text-[#2563EB]">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </span>
                  <h2 className="font-heading text-sm font-bold text-slate-900">
                    Parameter &amp; Sumber Faktor Emisi
                  </h2>
                </div>

                <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-400">Jenis Bahan Bakar</p>
                    <p
                      data-testid="source-fuel-name"
                      className="mt-1 font-bold text-slate-900"
                    >
                      {result.fuel.name}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-400">Faktor Emisi BBM</p>
                    <p
                      data-testid="source-fuel-factor"
                      className="num mt-1 font-bold text-slate-900"
                    >
                      {formatDecimalId(result.fuel.kgCo2ePerLiter, 2)} kg CO₂e / liter
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <p className="text-[11px] text-slate-400">Sumber Referensi</p>
                    <p
                      data-testid="source-fuel-reference"
                      className="mt-1 font-bold text-slate-900"
                    >
                      {result.fuel.source}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
                  <p>
                    <strong className="text-slate-700">Rumus Emisi BBM:</strong> (Jarak tempuh ÷
                    Efisiensi km/liter) × Faktor emisi BBM ({result.fuel.kgCo2ePerLiter.toLocaleString("id-ID")}{" "}
                    kg CO₂e/liter). Periode bulanan = 30 hari, tahunan = 365 hari.
                  </p>
                  <p className="mt-1">
                    <strong className="text-slate-700">Faktor Emisi Listrik:</strong>{" "}
                    {result.evEmissionSource}.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Empty State saat Reset atau Input Tidak Valid */
            <div
              data-testid="emission-empty-state"
              className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EEF5FF] text-[#2563EB]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
                  <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
                </svg>
              </div>
              <h2 className="mt-4 font-heading text-base font-bold text-slate-900">
                Belum Ada Hasil Estimasi Emisi
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                Lengkapi parameter jarak tempuh harian dan efisiensi BBM yang valid di sebelah kiri,
                atau klik <strong className="text-slate-700">Muat Contoh</strong> untuk melihat
                simulasi baseline emisi CO₂e.
              </p>
              <button
                type="button"
                onClick={handleLoadSample}
                className="mt-5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                Muat Contoh Simulasi
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
