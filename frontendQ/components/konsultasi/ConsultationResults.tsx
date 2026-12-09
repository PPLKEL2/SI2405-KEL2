"use client";

import React from "react";
import Link from "next/link";
import { formatNumberId, formatRupiah } from "@/lib/api";
import { formatCompactOtr } from "./consultationData";
import type { ConsultationSimulationResult } from "./types";

interface ConsultationResultsProps {
  simulation: ConsultationSimulationResult;
  isAuthenticated: boolean;
  userName?: string | null;
  onRestart: () => void;
}

export function ConsultationResults({
  simulation,
  isAuthenticated,
  userName,
  onRestart,
}: ConsultationResultsProps) {
  const { recommendedEv, alternativeEvs } = simulation;

  return (
    <div data-testid="konsultasi-teaser-section" className="space-y-6">
      {/* Banner Kesimpulan Konsultasi */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-[#EEF5FF]/70 px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Hasil Simulasi
            </span>
            <span
              data-testid="konsultasi-suitability-badge"
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                simulation.suitabilityLabel === "Sangat Cocok"
                  ? "bg-emerald-100 text-emerald-800"
                  : simulation.suitabilityLabel === "Cocok"
                  ? "bg-blue-100 text-blue-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {simulation.suitabilityLabel}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
            {simulation.suitabilityReason}
          </p>
        </div>

        <button
          type="button"
          data-testid="konsultasi-restart-from-result"
          onClick={onRestart}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-[#2563EB] hover:text-[#2563EB]"
        >
          Konsultasi Ulang
        </button>
      </div>

      {/* Grid Utama: Kartu EV Rekomendasi (Figma 04 Hasil Teaser) + Ringkasan Teaser */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Kartu EV Rekomendasi Utama */}
        <div
          data-testid="konsultasi-recommended-ev-card"
          className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              EV REKOMENDASI
            </span>
            <p className="mt-3 text-xs font-semibold text-slate-500">
              {recommendedEv.brand}
            </p>
            <h2
              data-testid="konsultasi-recommended-ev-name"
              className="mt-0.5 font-heading text-2xl font-extrabold text-slate-900"
            >
              {recommendedEv.modelName}
            </h2>

            <p
              data-testid="konsultasi-recommended-ev-price"
              className="mt-3 num font-heading text-3xl font-extrabold text-[#2563EB]"
            >
              {formatCompactOtr(recommendedEv.otrPriceIdr)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Harga OTR Jakarta (estimasi) · {formatRupiah(recommendedEv.otrPriceIdr)}
            </p>

            {/* Spesifikasi Utama */}
            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
              <div>
                <p className="num text-sm font-extrabold text-slate-900">
                  {recommendedEv.wltpRangeKm} km
                </p>
                <p className="text-[11px] text-slate-400">Jarak tempuh</p>
              </div>
              <div>
                <p className="num text-sm font-extrabold text-slate-900">
                  {formatNumberId(recommendedEv.batteryKwh, 1)} kWh
                </p>
                <p className="text-[11px] text-slate-400">Baterai</p>
              </div>
              <div>
                <p className="num text-sm font-extrabold text-slate-900">
                  {formatNumberId(recommendedEv.motorPowerKw, 1)} kW
                </p>
                <p className="text-[11px] text-slate-400">Motor</p>
              </div>
            </div>
          </div>

          {/* Pill Status Kecocokan Anggaran */}
          <div
            data-testid="konsultasi-budget-badge"
            className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-xs font-bold ${
              simulation.isWithinBudget
                ? "bg-[#EEF5FF] text-[#2563EB]"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {simulation.isWithinBudget && (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
                aria-hidden="true"
              >
                <path d="M12 2v2" />
                <path d="M8.5 3.5l1 1.5" />
                <path d="M15.5 3.5l-1 1.5" />
                <path d="M4 11h3v9H4z" />
                <path d="M7 12l3.4-5.2a1.7 1.7 0 0 1 2.9 1.2V11h4.2a2 2 0 0 1 1.9 2.5l-1.3 5a2 2 0 0 1-1.9 1.5H7" />
              </svg>
            )}
            <span>
              {simulation.isWithinBudget
                ? "Sudah sesuai dengan anggaran Anda"
                : simulation.budgetFitLabel}
            </span>
          </div>
        </div>

        {/* Ringkasan Teaser Simulasi Penghematan */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              RINGKASAN SIMULASI KEBUTUHAN ANDA
            </span>
            <h3 className="mt-1 font-heading text-lg font-extrabold text-slate-900">
              Estimasi Perbandingan Biaya vs {simulation.comparableIceLabel}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Berdasarkan rata-rata rute {simulation.dailyDistanceKm} km/hari (
              {(simulation.dailyDistanceKm * 30).toLocaleString("id-ID")} km/bulan).
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <span className="text-[11px] font-semibold text-emerald-800">
                  Potensi Hemat / Bulan
                </span>
                <p
                  data-testid="konsultasi-teaser-savings"
                  className="mt-1 num font-heading text-xl font-extrabold text-emerald-700"
                >
                  {formatRupiah(simulation.monthlySavingsIdr)}
                </p>
                <span className="mt-1 inline-flex rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  Hemat ~{simulation.savingsPercentage}%
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-[11px] font-semibold text-slate-500">
                  Operasional EV / Bulan
                </span>
                <p className="mt-1 num font-heading text-xl font-extrabold text-[#2563EB]">
                  {formatRupiah(simulation.evMonthlyTotalCostIdr)}
                </p>
                <span className="mt-1 block text-[11px] text-slate-500">
                  Listrik + servis + STNK
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-[11px] font-semibold text-slate-500">
                  Operasional BBM / Bulan
                </span>
                <p className="mt-1 num font-heading text-xl font-extrabold text-slate-900">
                  {formatRupiah(simulation.iceMonthlyTotalCostIdr)}
                </p>
                <span className="mt-1 block text-[11px] text-slate-500">
                  BBM + perawatan rutin
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>
              Siklus pengisian daya:{" "}
              <strong className="text-slate-900">
                1× charge tiap ~{simulation.chargeCycleDays} hari
              </strong>
            </span>
            <Link
              href="/katalog"
              className="font-bold text-[#2563EB] hover:underline"
            >
              Lihat di Katalog EV →
            </Link>
          </div>
        </div>
      </div>

      {/* Bagian Analisis Mendalam: Terkunci (Teaser Blur) vs Terbuka (Logged In) */}
      {!isAuthenticated ? (
        <div
          data-testid="konsultasi-locked-overlay"
          className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
        >
          {/* Konten Blur Preview di Latar Belakang */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 select-none space-y-4 p-6 opacity-45 blur-sm sm:p-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-slate-900">
                Proyeksi Penghematan Jangka Panjang &amp; Alternatif EV
              </h3>
              <span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB]">
                Analisis 5 Tahun
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Hemat Tahun Ke-1</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatRupiah(simulation.annualSavingsIdr)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Hemat 3 Tahun</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700">
                  {formatRupiah(simulation.threeYearSavingsIdr)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Hemat 5 Tahun</p>
                <p className="mt-1 text-xl font-extrabold text-[#2563EB]">
                  {formatRupiah(simulation.fiveYearSavingsIdr)}
                </p>
              </div>
            </div>
          </div>

          {/* Overlay CTA Masuk (Normal Flow agar selalu muat rapi di dalam kotak) */}
          <div className="relative z-10 flex flex-col items-center justify-center bg-white/75 px-6 py-8 text-center backdrop-blur-[2px] sm:px-8 sm:py-10">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EEF5FF] text-[#2563EB] shadow-xs">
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
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h3 className="mt-3 font-heading text-lg font-extrabold text-slate-900">
              Analisis Mendalam Tersedia Setelah Masuk
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
              Buka rincian simulasi penghematan 1–5 tahun, rincian komponen listrik vs BBM, estimasi reduksi emisi CO₂, dan daftar alternatif EV terbaik untuk Anda. Jawaban konsultasi Anda tersimpan otomatis.
            </p>
            <Link
              href="/login?redirect=%2Fkonsultasi"
              data-testid="konsultasi-login-cta"
              className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#1D4ED8]"
            >
              Masuk untuk Lihat Analisis Lengkap
            </Link>
          </div>
        </div>
      ) : (
        <div data-testid="konsultasi-full-analysis" className="space-y-6">
          {/* Proyeksi Penghematan Jangka Panjang & Emisi */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Analisis Lengkap Terbuka{userName ? ` · ${userName}` : ""}
                </span>
                <h3 className="mt-0.5 font-heading text-lg font-extrabold text-slate-900">
                  Simulasi Penghematan Jangka Panjang &amp; Rincian Operasional
                </h3>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                Reduksi ~{simulation.annualCo2SavedKg.toLocaleString("id-ID")} kg CO₂ / thn
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                <span className="text-xs font-semibold text-slate-500">
                  Penghematan 1 Tahun
                </span>
                <p className="mt-1 num font-heading text-xl font-extrabold text-slate-900">
                  {formatRupiah(simulation.annualSavingsIdr)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <span className="text-xs font-semibold text-emerald-800">
                  Penghematan 3 Tahun
                </span>
                <p className="mt-1 num font-heading text-xl font-extrabold text-emerald-700">
                  {formatRupiah(simulation.threeYearSavingsIdr)}
                </p>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-[#EEF5FF]/60 p-4">
                <span className="text-xs font-semibold text-[#2563EB]">
                  Penghematan 5 Tahun
                </span>
                <p className="mt-1 num font-heading text-xl font-extrabold text-[#2563EB]">
                  {formatRupiah(simulation.fiveYearSavingsIdr)}
                </p>
              </div>
            </div>

            {/* Rincian Energi vs Perawatan */}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4 text-xs">
                <p className="font-bold text-slate-900">
                  Rincian Biaya Bulanan ({simulation.comparableIceLabel})
                </p>
                <div className="mt-3 space-y-2">
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya BBM</span>
                    <span className="num font-bold text-slate-900">
                      {formatRupiah(simulation.iceMonthlyEnergyCostIdr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Perawatan rutin &amp; pajak STNK</span>
                    <span className="num font-bold text-slate-900">
                      {formatRupiah(simulation.iceMonthlyMaintenanceCostIdr)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/30 p-4 text-xs">
                <p className="font-bold text-[#2563EB]">
                  Rincian Biaya Bulanan ({recommendedEv.brand} {recommendedEv.modelName})
                </p>
                <div className="mt-3 space-y-2">
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya listrik charging</span>
                    <span className="num font-bold text-[#2563EB]">
                      {formatRupiah(simulation.evMonthlyEnergyCostIdr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Servis EV &amp; pajak ringan</span>
                    <span className="num font-bold text-[#2563EB]">
                      {formatRupiah(simulation.evMonthlyMaintenanceCostIdr)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Opsi Alternatif EV Lainnya */}
          {alternativeEvs.length > 0 && (
            <div
              data-testid="konsultasi-alternatives-list"
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-extrabold text-slate-900">
                    Opsi Kendaraan Listrik Alternatif
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilihan unit lain di kategori {simulation.category} untuk perbandingan anggaran &amp; jarak tempuh.
                  </p>
                </div>
                <Link
                  href="/kalkulator/komparasi-biaya"
                  className="text-xs font-bold text-[#2563EB] hover:underline"
                >
                  Simulasi Detail BBM vs EV →
                </Link>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {alternativeEvs.map((alt) => (
                  <div
                    key={alt.id}
                    className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 transition hover:border-[#2563EB]"
                  >
                    <p className="text-[11px] font-semibold text-slate-500">
                      {alt.brand}
                    </p>
                    <p className="font-heading text-sm font-extrabold text-slate-900">
                      {alt.modelName}
                    </p>
                    <p className="mt-1.5 num text-base font-extrabold text-[#2563EB]">
                      {formatCompactOtr(alt.otrPriceIdr)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{alt.wltpRangeKm} km</span>
                      <span>{formatNumberId(alt.batteryKwh, 1)} kWh</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
