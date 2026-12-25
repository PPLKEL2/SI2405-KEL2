"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatNumberId } from "@/lib/api";
import { saveSimulationSnapshot } from "@/lib/simulation-store";

interface EvCatalogItem {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  batteryKwh: number | null | undefined;
  consumptionKwh100km: number | null | undefined;
  wltpRangeKm?: number;
  isActive: boolean;
}

interface BatteryFeasibilityResult {
  evModelId: string;
  evModelName: string;
  evCategory?: "Motor" | "Mobil";
  tripDistanceKm: number;
  batteryKwh: number;
  consumptionKwh100km: number;
  assumptionLabel: string;
  energyNeededKwh: number;
  batteryUsedPercentage: number;
  estimatedMaxRangeKm: number;
  estimatedRemainingBatteryKwh: number;
  estimatedRemainingPercentage: number;
  estimatedRemainingRangeKm: number;
  energyDeficitKwh: number;
  distanceDeficitKm: number;
  isSufficient: boolean;
  status: "CUKUP" | "TIDAK_CUKUP";
  statusLabel: "Cukup" | "Tidak cukup";
  explanation: string;
}

function formatKwh(val: number): string {
  const abs = Math.abs(val);
  if (abs > 0 && abs < 0.01) return formatNumberId(val, 3);
  return formatNumberId(val, 2);
}

export default function BatteryFeasibilityPage() {
  const [evModels, setEvModels] = useState<EvCatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedEvId, setSelectedEvId] = useState<string>("");
  const [tripDistanceInput, setTripDistanceInput] = useState<string>("50");

  const [calculating, setCalculating] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<BatteryFeasibilityResult | null>(null);

  const distanceInputRef = useRef<HTMLInputElement | null>(null);
  const lastDistanceRef = useRef<string>("50");
  const requestSeqRef = useRef<number>(0);

  // KEL2-175: Muat daftar kendaraan EV aktif langsung dari katalog API tanpa data hardcode
  const loadActiveCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await apiFetch<{ data: EvCatalogItem[] }>("/ev-models?activeOnly=true");
      const activeList = (res.data || []).filter((item) => item && item.isActive !== false);
      setEvModels(activeList);
      if (activeList.length > 0) {
        setSelectedEvId((prev) =>
          prev && activeList.some((m) => m.id === prev) ? prev : activeList[0].id
        );
      } else {
        setSelectedEvId("");
        setCatalogError("Belum ada kendaraan EV aktif yang tersedia di katalog saat ini.");
      }
    } catch (err) {
      setEvModels([]);
      setSelectedEvId("");
      setCatalogError(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal memuat data katalog kendaraan EV. Pastikan server backend aktif."
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActiveCatalog();
  }, [loadActiveCatalog]);

  // ponytail: sync WebDriver element.clear() / send_keys() DOM mutations
  useEffect(() => {
    const timer = setInterval(() => {
      if (distanceInputRef.current && distanceInputRef.current.value !== lastDistanceRef.current) {
        const nextVal = distanceInputRef.current.value;
        lastDistanceRef.current = nextVal;
        setTripDistanceInput(nextVal);
        setServerError(null);
      }
    }, 80);
    return () => clearInterval(timer);
  }, []);

  const selectedEv = evModels.find((m) => m.id === selectedEvId) || null;

  const hasValidBattery =
    selectedEv !== null &&
    selectedEv.batteryKwh !== null &&
    selectedEv.batteryKwh !== undefined &&
    Number.isFinite(Number(selectedEv.batteryKwh)) &&
    Number(selectedEv.batteryKwh) > 0;

  const hasValidConsumption =
    selectedEv !== null &&
    selectedEv.consumptionKwh100km !== null &&
    selectedEv.consumptionKwh100km !== undefined &&
    Number.isFinite(Number(selectedEv.consumptionKwh100km)) &&
    Number(selectedEv.consumptionKwh100km) > 0;

  const rawDist = tripDistanceInput.trim();
  const parsedDist = rawDist === "" ? NaN : Number(rawDist);

  // Validasi klien ketat sebelum memanggil server / menampilkan hasil
  const clientValidationError: string | null = catalogLoading
    ? null
    : catalogError
    ? catalogError
    : !selectedEv
    ? "Silakan pilih kendaraan EV aktif dari katalog terlebih dahulu."
    : !hasValidBattery && !hasValidConsumption
    ? `Data kapasitas baterai dan konsumsi energi untuk ${selectedEv.brand} ${selectedEv.modelName} tidak tersedia di katalog.`
    : !hasValidBattery
    ? `Data kapasitas baterai (kWh) untuk ${selectedEv.brand} ${selectedEv.modelName} tidak tersedia atau tidak valid di katalog.`
    : !hasValidConsumption
    ? `Data konsumsi energi (kWh/100 km) untuk ${selectedEv.brand} ${selectedEv.modelName} tidak tersedia atau tidak valid di katalog.`
    : rawDist === ""
    ? "Jarak perjalanan wajib diisi."
    : !Number.isFinite(parsedDist) || parsedDist <= 0
    ? "Jarak perjalanan harus berupa angka lebih besar dari 0 km."
    : parsedDist > 5000
    ? "Jarak perjalanan maksimal yang didukung adalah 5.000 km."
    : null;

  const runServerCalculation = useCallback(
    async (evId: string, distanceKm: number) => {
      const seq = ++requestSeqRef.current;
      setCalculating(true);
      setServerError(null);
      try {
        const res = await apiFetch<{ data: BatteryFeasibilityResult }>(
          "/calculations/battery-feasibility",
          {
            method: "POST",
            body: JSON.stringify({
              evModelId: evId,
              tripDistanceKm: distanceKm,
            }),
          }
        );
        if (seq === requestSeqRef.current) {
          setResult(res.data);
          saveSimulationSnapshot({
            module: "battery_feasibility",
            scenarioName: `Jarak Tempuh ${res.data.evModelName} (${res.data.tripDistanceKm} km)`,
            vehicleSummary: {
              evName: res.data.evModelName,
              category: res.data.evCategory,
            },
            inputs: { evModelId: evId, tripDistanceKm: distanceKm },
            result: res.data as unknown as Record<string, unknown>,
          });
        }
      } catch (err) {
        if (seq === requestSeqRef.current) {
          setResult(null);
          setServerError(
            err instanceof ApiHttpError
              ? err.message
              : "Gagal menghitung kecukupan baterai dari server. Periksa koneksi backend."
          );
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setCalculating(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (catalogLoading || clientValidationError || !selectedEv) {
      requestSeqRef.current += 1;
      setResult(null);
      setCalculating(false);
      return;
    }
    runServerCalculation(selectedEv.id, parsedDist);
  }, [catalogLoading, clientValidationError, selectedEv, parsedDist, runServerCalculation]);

  const syncDistance = (val: string) => {
    lastDistanceRef.current = val;
    setTripDistanceInput(val);
    setServerError(null);
    if (distanceInputRef.current && distanceInputRef.current.value !== val) {
      distanceInputRef.current.value = val;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const domVal = distanceInputRef.current ? distanceInputRef.current.value : tripDistanceInput;
    if (domVal !== tripDistanceInput) {
      syncDistance(domVal);
      return;
    }
    if (!clientValidationError && selectedEv && Number.isFinite(parsedDist) && parsedDist > 0) {
      runServerCalculation(selectedEv.id, parsedDist);
    }
  };

  const activeError = clientValidationError || serverError;
  const showResults = !catalogLoading && !activeError && result !== null;
  const sliderVal =
    Number.isFinite(parsedDist) && parsedDist > 0 ? Math.min(500, Math.max(5, parsedDist)) : 5;

  const usedBarPct = result ? Math.min(100, Math.max(0, result.batteryUsedPercentage)) : 0;

  return (
    <AppShell>
      <div className="mx-auto w-full">
        {/* Header Halaman */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Cek Kecukupan Kapasitas Baterai EV
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Evaluasi apakah kapasitas baterai kendaraan listrik dari katalog cukup untuk menempuh jarak perjalanan Anda.
          </p>
        </div>

        {/* Banner Asumsi Dasar (Baterai Penuh 100% & Nilai Bersifat Estimasi) */}
        <div
          data-testid="assumption-banner"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-[#EEF5FF] px-4 py-3 text-xs text-slate-700"
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
            i
          </span>
          <p className="leading-relaxed">
            <strong className="text-slate-900">Asumsi Dasar:</strong> Perhitungan menggunakan kondisi{" "}
            <strong className="text-slate-900">baterai penuh (100%)</strong> saat berangkat. Seluruh nilai{" "}
            <strong className="text-slate-900">sisa kapasitas baterai</strong> dan{" "}
            <strong className="text-slate-900">jarak tempuh</strong> merupakan{" "}
            <strong className="text-slate-900">estimasi</strong> berdasarkan data konsumsi katalog EV.
          </p>
        </div>

        {/* Pesan Validasi / Error */}
        {activeError && (
          <div
            data-testid="validation-message"
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            <span>{activeError}</span>
            {catalogError && (
              <button
                type="button"
                onClick={loadActiveCatalog}
                className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-bold text-red-700 transition hover:bg-red-100"
              >
                Muat Ulang Katalog
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[330px_1fr]">
          {/* Kolom Kiri: Form Pemilihan EV & Jarak Perjalanan (KEL2-174 & KEL2-175) */}
          <form
            onSubmit={handleSubmit}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            {/* 1. Pemilihan Kendaraan EV Aktif dari Katalog */}
            <div>
              <label
                htmlFor="ev-model-select"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                1. Pilih kendaraan EV (katalog aktif)
              </label>

              {catalogLoading ? (
                <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
              ) : (
                <select
                  id="ev-model-select"
                  data-testid="ev-model-select"
                  value={selectedEvId}
                  disabled={evModels.length === 0}
                  onChange={(e) => {
                    setSelectedEvId(e.target.value);
                    setServerError(null);
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {evModels.length === 0 ? (
                    <option value="">Tidak ada unit EV aktif</option>
                  ) : (
                    evModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.brand} {m.modelName} · {m.category}
                      </option>
                    ))
                  )}
                </select>
              )}

              {/* Spesifikasi Read-Only dari Data Katalog EV Terpilih (KEL2-175) */}
              {selectedEv && (
                <div className="mt-3 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Kapasitas baterai:</span>
                    <span
                      data-testid="ev-battery-spec"
                      className={`num font-bold ${
                        hasValidBattery ? "text-slate-900" : "text-red-600"
                      }`}
                    >
                      {hasValidBattery
                        ? `${formatNumberId(Number(selectedEv.batteryKwh), 2)} kWh`
                        : "Data tidak tersedia"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Konsumsi energi:</span>
                    <span
                      data-testid="ev-consumption-spec"
                      className={`num font-bold ${
                        hasValidConsumption ? "text-slate-900" : "text-red-600"
                      }`}
                    >
                      {hasValidConsumption
                        ? `${formatNumberId(Number(selectedEv.consumptionKwh100km), 1)} kWh/100 km`
                        : "Data tidak tersedia"}
                    </span>
                  </div>
                  <p className="border-t border-slate-200/70 pt-1.5 text-[11px] text-slate-500">
                    Data diambil langsung dari katalog EV aktif MobilitiQ.
                  </p>
                </div>
              )}
            </div>

            {/* 2. Input Jarak Perjalanan (km) */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="trip-distance-input"
                  className="text-xs font-bold text-slate-800"
                >
                  2. Jarak perjalanan (km)
                </label>
                <span className="num text-xs font-bold text-[#2563EB]">
                  {Number.isFinite(parsedDist) && parsedDist > 0
                    ? `${formatNumberId(parsedDist, parsedDist % 1 === 0 ? 0 : 1)} km`
                    : "— km"}
                </span>
              </div>

              <input
                type="range"
                data-testid="trip-distance-slider"
                min="5"
                max="500"
                step="5"
                value={sliderVal}
                onChange={(e) => syncDistance(e.target.value)}
                className="h-2 w-full cursor-pointer accent-[#2563EB]"
              />

              <div className="mt-2 flex items-center gap-2">
                <input
                  id="trip-distance-input"
                  ref={distanceInputRef}
                  type="number"
                  min="0.1"
                  max="5000"
                  step="any"
                  data-testid="trip-distance-input"
                  defaultValue="50"
                  onInput={(e) => syncDistance((e.target as HTMLInputElement).value)}
                  onChange={(e) => syncDistance(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold num focus:border-[#2563EB] focus:outline-none"
                />
                <span className="shrink-0 text-xs font-medium text-slate-500">km</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {[30, 60, 100, 150, 250, 400].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => syncDistance(String(km))}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      parsedDist === km
                        ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              data-testid="calculate-button"
              disabled={catalogLoading || calculating}
              className="mt-6 flex h-10 w-full items-center justify-center rounded-xl bg-[#2563EB] text-xs font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {calculating ? "Menghitung..." : "Hitung Kecukupan Baterai"}
            </button>
          </form>

          {/* Kolom Kanan: Kartu Hasil (Hanya tampil jika validasi lulus & hasil valid) */}
          <div className="space-y-6">
            {catalogLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 shadow-xs">
                Memuat data katalog kendaraan EV aktif...
              </div>
            ) : !showResults ? (
              <div
                data-testid="empty-result-state"
                className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs"
              >
                <p className="font-heading text-sm font-bold text-slate-800">
                  Hasil simulasi belum dapat ditampilkan
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  {activeError ||
                    "Pilih kendaraan EV aktif yang memiliki data baterai & konsumsi lengkap, lalu masukkan jarak perjalanan lebih dari 0 km."}
                </p>
              </div>
            ) : (
              <>
                {/* 1. Kartu Status Kecukupan Baterai Utama (KEL2-178) */}
                <div
                  data-testid="battery-sufficiency-status"
                  className={`rounded-2xl border p-5 shadow-xs ${
                    result.isSufficient
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-red-200 bg-red-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span
                        className={`text-xs font-semibold ${
                          result.isSufficient ? "text-emerald-800" : "text-red-800"
                        }`}
                      >
                        Status Kecukupan Baterai ({result.evModelName})
                      </span>
                      <p
                        className={`mt-1 font-heading text-2xl font-extrabold ${
                          result.isSufficient ? "text-[#059669]" : "text-red-700"
                        }`}
                      >
                        {result.statusLabel}
                      </p>
                    </div>
                    <span
                      data-testid="battery-status-badge"
                      className={`rounded-lg px-3 py-1 text-xs font-extrabold ${
                        result.isSufficient
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {result.statusLabel}
                    </span>
                  </div>

                  <p
                    className={`mt-2 text-xs leading-relaxed ${
                      result.isSufficient ? "text-emerald-800" : "text-red-800"
                    }`}
                  >
                    {result.explanation}
                  </p>

                  {!result.isSufficient && (
                    <div className="mt-3 border-t border-red-200/80 pt-2.5 text-xs font-semibold text-red-800">
                      Kekurangan energi estimasi:{" "}
                      <span className="num font-extrabold">
                        {formatKwh(result.energyDeficitKwh)} kWh
                      </span>{" "}
                      (kurang estimasi jarak{" "}
                      <span className="num font-extrabold">
                        {formatNumberId(result.distanceDeficitKm, 1)} km
                      </span>
                      ).{" "}
                      <Link href="/fasilitas/peta" className="underline hover:opacity-80">
                        Cari SPKLU / SPBKLU terdekat →
                      </Link>
                    </div>
                  )}

                  {result.isSufficient && result.estimatedRemainingPercentage < 20 && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                      Catatan: Status baterai tetap <strong>Cukup</strong>, namun estimasi sisa baterai tipis (
                      <span className="num font-bold">
                        {formatNumberId(result.estimatedRemainingPercentage, 1)}%
                      </span>
                      ). Pertimbangkan cadangan pengisian di rute perjalanan.
                    </div>
                  )}
                </div>

                {/* 2. Empat Kartu Metrik Inti (KEL2-175, KEL2-176, KEL2-177) */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* Kapasitas Baterai */}
                  <div
                    data-testid="battery-capacity-result"
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Kapasitas Baterai
                    </span>
                    <p className="mt-1.5 num font-heading text-xl font-extrabold text-slate-900">
                      {formatNumberId(result.batteryKwh, 2)} kWh
                    </p>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      Asumsi awal penuh (100%)
                    </span>
                  </div>

                  {/* Kebutuhan Energi Perjalanan (KEL2-176) */}
                  <div
                    data-testid="energy-needed-result"
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Kebutuhan Energi
                    </span>
                    <p className="mt-1.5 num font-heading text-xl font-extrabold text-[#2563EB]">
                      {formatKwh(result.energyNeededKwh)} kWh
                    </p>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      Untuk jarak {formatNumberId(result.tripDistanceKm, result.tripDistanceKm % 1 === 0 ? 0 : 1)} km
                    </span>
                  </div>

                  {/* Estimasi Sisa Kapasitas (KEL2-177) */}
                  <div
                    data-testid="remaining-capacity-result"
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Estimasi Sisa Kapasitas
                    </span>
                    <p
                      className={`mt-1.5 num font-heading text-xl font-extrabold ${
                        result.isSufficient ? "text-[#059669]" : "text-red-600"
                      }`}
                    >
                      {formatKwh(result.estimatedRemainingBatteryKwh)} kWh
                    </p>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {result.isSufficient
                        ? `Estimasi tersisa ${formatNumberId(result.estimatedRemainingPercentage, 1)}%`
                        : `Kurang ${formatKwh(result.energyDeficitKwh)} kWh`}
                    </span>
                  </div>

                  {/* Estimasi Jarak Tempuh (KEL2-177) */}
                  <div
                    data-testid="estimated-range-result"
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Estimasi Jarak Tempuh
                    </span>
                    <p className="mt-1.5 num font-heading text-xl font-extrabold text-slate-900">
                      {formatNumberId(result.estimatedMaxRangeKm, 1)} km
                    </p>
                    <span className="mt-1 block text-[11px] text-slate-500">
                      {result.isSufficient
                        ? `Estimasi sisa: ${formatNumberId(result.estimatedRemainingRangeKm, 1)} km`
                        : `Kurang estimasi ${formatNumberId(result.distanceDeficitKm, 1)} km`}
                    </span>
                  </div>
                </div>

                {/* 3. Visualisasi Penggunaan Baterai */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-bold text-slate-900">
                        Estimasi Penggunaan Kapasitas Baterai
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Perbandingan kebutuhan energi perjalanan terhadap kapasitas baterai penuh (100%).
                      </p>
                    </div>
                    <span
                      className={`num rounded-lg px-2.5 py-1 text-xs font-bold ${
                        result.isSufficient
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      Terpakai: {formatNumberId(result.batteryUsedPercentage, 1)}%
                    </span>
                  </div>

                  <div className="mt-5 h-6 w-full overflow-hidden rounded-xl bg-slate-100">
                    <div
                      style={{ width: `${usedBarPct}%` }}
                      className={`h-full transition-all duration-200 ${
                        result.isSufficient ? "bg-[#2563EB]" : "bg-red-600"
                      }`}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                      Energi dibutuhkan:{" "}
                      <strong className="num text-slate-900">
                        {formatKwh(result.energyNeededKwh)} kWh
                      </strong>
                    </span>
                    <span>
                      Kapasitas penuh:{" "}
                      <strong className="num text-slate-900">
                        {formatNumberId(result.batteryKwh, 2)} kWh
                      </strong>
                    </span>
                  </div>
                </div>

                {/* 4. Rincian Rumus & Parameter Perhitungan */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Rincian Perhitungan Estimasi
                  </h2>

                  <div className="mt-4 divide-y divide-slate-100 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Kendaraan EV terpilih</span>
                      <span className="font-bold text-slate-900">
                        {result.evModelName}
                        {result.evCategory ? ` (${result.evCategory})` : ""}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Kapasitas baterai penuh (asumsi 100%)</span>
                      <span className="num font-bold text-slate-900">
                        {formatNumberId(result.batteryKwh, 2)} kWh
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Konsumsi energi katalog</span>
                      <span className="num font-bold text-slate-900">
                        {formatNumberId(result.consumptionKwh100km, 1)} kWh/100 km
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">
                        Kebutuhan energi ({formatNumberId(result.tripDistanceKm, result.tripDistanceKm % 1 === 0 ? 0 : 1)} km ×{" "}
                        {formatNumberId(result.consumptionKwh100km, 1)} ÷ 100)
                      </span>
                      <span className="num font-bold text-[#2563EB]">
                        {formatKwh(result.energyNeededKwh)} kWh
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Estimasi jarak tempuh maksimal (baterai penuh)</span>
                      <span className="num font-bold text-slate-900">
                        {formatNumberId(result.estimatedMaxRangeKm, 1)} km
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Estimasi sisa kapasitas baterai</span>
                      <span className="num font-bold text-slate-900">
                        {formatKwh(result.estimatedRemainingBatteryKwh)} kWh (
                        {formatNumberId(result.estimatedRemainingPercentage, 1)}%)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-slate-600">Estimasi sisa jarak tempuh</span>
                      <span className="num font-bold text-slate-900">
                        {formatNumberId(result.estimatedRemainingRangeKm, 1)} km
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
