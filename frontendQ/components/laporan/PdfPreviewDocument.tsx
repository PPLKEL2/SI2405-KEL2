"use client";

import React from "react";
import { formatNumberId, formatRupiah } from "@/lib/api";
import type { CompiledPdfReport } from "./types";

interface PdfPreviewDocumentProps {
  report: CompiledPdfReport;
}

function SectionHeading({
  number,
  title,
  sourceLabel,
}: {
  number: number;
  title: string;
  sourceLabel?: string;
}) {
  return (
    <div className="mb-4 border-b border-slate-200 pb-2.5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#2563EB] px-1.5 text-[11px] font-extrabold text-white num">
          {String(number).padStart(2, "0")}
        </span>
        <h2 className="font-heading text-[15px] font-extrabold tracking-tight text-slate-900">
          {title}
        </h2>
      </div>
      {sourceLabel && (
        <p className="mt-1 pl-8 text-[10.5px] font-medium text-slate-500">
          Sumber data: {sourceLabel}
        </p>
      )}
    </div>
  );
}

function formatSignedRupiah(val: number): string {
  if (val < 0) return `-${formatRupiah(Math.abs(val))}`;
  return formatRupiah(val);
}

export function PdfPreviewDocument({ report }: PdfPreviewDocumentProps) {
  const { meta, sections } = report;
  let sectionCounter = 0;
  const nextNum = () => {
    sectionCounter += 1;
    return sectionCounter;
  };

  return (
    <article
      data-testid="pdf-preview-document"
      className="pdf-print-sheet mx-auto w-full max-w-[794px] overflow-hidden rounded-sm bg-white text-slate-900 shadow-[0_14px_45px_rgba(15,23,42,0.12)] ring-1 ring-slate-200/90"
    >
      {/* Top MobilitiQ Electric Accent Bar */}
      <div className="h-2 w-full bg-gradient-to-r from-[#1E40AF] via-[#2563EB] to-[#3B82F6]" />

      {/* Document Body */}
      <div className="px-6 py-7 sm:px-10 sm:py-9">
        {/* Brand Header Row */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2563EB] text-white shadow-xs">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </span>
            <div>
              <div className="font-heading text-xl font-extrabold tracking-tight text-slate-900">
                Mobiliti<span className="text-[#2563EB]">Q</span>
              </div>
              <p className="text-[11px] font-medium text-slate-500">
                Platform Analisis &amp; Transisi Kendaraan Listrik
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="inline-flex items-center rounded-full bg-[#EEF5FF] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#2563EB]">
              Laporan Resmi Hasil Simulasi
            </span>
            <p className="mt-1.5 text-[11px] text-slate-500 num">
              Dokumen A4 · {report.selectedSections.length} Bagian Analisis
            </p>
          </div>
        </header>

        {/* Report Title */}
        <div className="mt-6">
          <h1 className="font-heading text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Laporan Ringkasan Hasil Simulasi EV
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
            {meta.scenarioName}
          </p>
        </div>

        {/* Metadata Identity Card (Waktu Pembuatan & Identitas Simulasi) */}
        <div
          data-testid="pdf-preview-metadata"
          className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-slate-50/90 p-4 sm:grid-cols-3"
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              ID Simulasi
            </p>
            <p
              data-testid="pdf-meta-simulation-id"
              className="mt-0.5 font-mono text-xs font-bold text-slate-900"
            >
              {meta.simulationId}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              ID Laporan
            </p>
            <p
              data-testid="pdf-meta-report-id"
              className="mt-0.5 font-mono text-xs font-bold text-slate-900"
            >
              {meta.reportId}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Tanggal &amp; Waktu Dibuat
            </p>
            <p
              data-testid="pdf-meta-generated-at"
              className="mt-0.5 text-xs font-bold text-[#2563EB] num"
            >
              {meta.generatedAtFormatted}
            </p>
          </div>

          <div className="border-t border-slate-200/80 pt-2.5 sm:col-span-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Kendaraan Dibandingkan
            </p>
            <p className="mt-0.5 text-xs font-bold text-slate-900">
              {meta.comparedVehicles.iceName} vs {meta.comparedVehicles.evName}
            </p>
          </div>

          <div className="border-t border-slate-200/80 pt-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Kategori / Acuan BBM
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-700">
              {meta.comparedVehicles.category} · {meta.comparedVehicles.fuelTypeLabel}
            </p>
          </div>

          <div className="border-t border-slate-200/80 pt-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Disusun Untuk
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-700">
              {meta.preparedFor.name}
              {meta.preparedFor.city ? ` (${meta.preparedFor.city})` : ""}
            </p>
          </div>
        </div>

        {/* Dynamic Selected Sections */}
        <div className="mt-8 space-y-8">
          {/* 1. RINGKASAN */}
          {sections.ringkasan && (
            <section data-testid="preview-section-ringkasan">
              <SectionHeading
                number={nextNum()}
                title="Ringkasan Hasil Simulasi"
                sourceLabel={sections.ringkasan.sourceLabel}
              />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div
                  className={`rounded-xl border p-3.5 ${
                    sections.ringkasan.monthlySavingsIdr >= 0
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-amber-200 bg-amber-50/70"
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Potensi Hemat / Bln
                  </p>
                  <p
                    className={`mt-1 num font-heading text-base font-extrabold ${
                      sections.ringkasan.monthlySavingsIdr >= 0
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }`}
                  >
                    {formatSignedRupiah(sections.ringkasan.monthlySavingsIdr)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-semibold text-slate-600">
                    {sections.ringkasan.savingsPercentage >= 0 ? "Hemat" : "Selisih"}{" "}
                    {Math.abs(sections.ringkasan.savingsPercentage)}% dari BBM
                  </p>
                </div>

                <div className="rounded-xl border border-blue-200 bg-[#EEF5FF]/80 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Potensi Hemat / Thn
                  </p>
                  <p className="mt-1 num font-heading text-base font-extrabold text-[#2563EB]">
                    {formatSignedRupiah(sections.ringkasan.annualSavingsIdr)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-600 num">
                    {formatNumberId(sections.ringkasan.annualDistanceKm)} km/tahun
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Operasional BBM
                  </p>
                  <p className="mt-1 num font-heading text-base font-extrabold text-slate-900">
                    {formatRupiah(sections.ringkasan.bbmMonthlyOperationalIdr)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-500 num">
                    {formatRupiah(sections.ringkasan.bbmCostPerKmIdr)} / km
                  </p>
                </div>

                <div className="rounded-xl border border-blue-200/80 bg-[#EEF5FF]/50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Operasional EV
                  </p>
                  <p className="mt-1 num font-heading text-base font-extrabold text-[#1E40AF]">
                    {formatRupiah(sections.ringkasan.evMonthlyOperationalIdr)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-500 num">
                    {formatRupiah(sections.ringkasan.evCostPerKmIdr)} / km
                  </p>
                </div>
              </div>

              <div className="mt-3.5 rounded-xl border-l-4 border-[#2563EB] bg-[#EEF5FF]/60 px-4 py-3 text-xs leading-relaxed text-slate-800">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Kesimpulan Utama Simulasi
                </p>
                <p className="mt-1">{sections.ringkasan.headlineConclusion}</p>
              </div>
            </section>
          )}

          {/* 2. ESTIMASI PENGHEMATAN BIAYA */}
          {sections.penghematan_biaya && (
            <section data-testid="preview-section-penghematan_biaya">
              <SectionHeading
                number={nextNum()}
                title="Estimasi Penghematan Biaya"
                sourceLabel={sections.penghematan_biaya.sourceLabel}
              />

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3.5 py-2.5 font-bold">Periode Proyeksi</th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Hemat Energi</th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Hemat Perawatan</th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Total Penghematan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 num">
                    <tr>
                      <td className="px-3.5 py-2 font-medium text-slate-700">Harian</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.energySavingsDailyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(
                          Math.round(sections.penghematan_biaya.maintenanceSavingsMonthlyIdr / 30)
                        )}
                      </td>
                      <td className="px-3.5 py-2 text-right font-bold text-slate-900">
                        {formatSignedRupiah(sections.penghematan_biaya.totalSavingsDailyIdr)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-3.5 py-2 font-medium text-slate-700">Bulanan (30 hari)</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.energySavingsMonthlyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.maintenanceSavingsMonthlyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-bold text-emerald-700">
                        {formatSignedRupiah(sections.penghematan_biaya.totalSavingsMonthlyIdr)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 font-medium text-slate-700">Tahunan (1 tahun)</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.energySavingsAnnualIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.maintenanceSavingsAnnualIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-bold text-emerald-700">
                        {formatSignedRupiah(sections.penghematan_biaya.totalSavingsAnnualIdr)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-3.5 py-2 font-medium text-slate-700">Jangka Menengah (3 tahun)</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.energySavingsAnnualIdr * 3)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.maintenanceSavingsAnnualIdr * 3)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-bold text-slate-900">
                        {formatSignedRupiah(sections.penghematan_biaya.threeYearSavingsIdr)}
                      </td>
                    </tr>
                    <tr className="bg-[#EEF5FF] font-bold text-[#1E40AF]">
                      <td className="px-3.5 py-2.5">Jangka Panjang (5 tahun)</td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.energySavingsAnnualIdr * 5)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.maintenanceSavingsAnnualIdr * 5)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatSignedRupiah(sections.penghematan_biaya.fiveYearSavingsIdr)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-3 rounded-xl border border-blue-200/80 bg-[#EEF5FF]/50 px-4 py-3 text-xs text-slate-700">
                <span className="font-bold text-[#1E40AF]">Estimasi Balik Modal (Payback): </span>
                <span className="font-semibold text-slate-900">
                  {sections.penghematan_biaya.paybackLabel}
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5 num">
                  Selisih OTR {formatSignedRupiah(sections.penghematan_biaya.otrPriceDifferenceIdr)} ·
                  Potensi insentif aktif {formatRupiah(sections.penghematan_biaya.activeIncentiveDiscountIdr)} ·
                  Selisih investasi bersih {formatSignedRupiah(sections.penghematan_biaya.netPriceDifferenceIdr)}
                </span>
              </div>
            </section>
          )}

          {/* 3. PERBANDINGAN BIAYA KENDARAAN */}
          {sections.perbandingan_biaya && (
            <section data-testid="preview-section-perbandingan_biaya">
              <SectionHeading
                number={nextNum()}
                title="Perbandingan Biaya Kendaraan (BBM vs Listrik)"
                sourceLabel={sections.perbandingan_biaya.sourceLabel}
              />

              {/* Visual Comparison Bars */}
              {(() => {
                const c = sections.perbandingan_biaya!;
                const maxVal = Math.max(c.bbmTotalMonthlyIdr, c.evTotalMonthlyIdr, 1);
                const bbmPct = Math.max(8, Math.round((c.bbmTotalMonthlyIdr / maxVal) * 100));
                const evPct = Math.max(8, Math.round((c.evTotalMonthlyIdr / maxVal) * 100));
                return (
                  <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Visualisasi Biaya Operasional Bulanan (Energi + Perawatan)
                    </p>
                    <div className="mt-3 space-y-2.5">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-700">BBM · {c.iceVehicleName}</span>
                          <span className="num font-bold text-slate-900">
                            {formatRupiah(c.bbmTotalMonthlyIdr)}/bln
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-slate-500"
                            style={{ width: `${bbmPct}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-bold text-[#1E40AF]">EV · {c.evVehicleName}</span>
                          <span className="num font-bold text-[#2563EB]">
                            {formatRupiah(c.evTotalMonthlyIdr)}/bln
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-100">
                          <div
                            className="h-full rounded-full bg-[#2563EB]"
                            style={{ width: `${evPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3.5 py-2.5 font-bold">Komponen Biaya</th>
                      <th className="px-3.5 py-2.5 text-right font-bold">
                        BBM ({sections.perbandingan_biaya.iceVehicleName})
                      </th>
                      <th className="px-3.5 py-2.5 text-right font-bold">
                        EV ({sections.perbandingan_biaya.evVehicleName})
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 num">
                    <tr>
                      <td className="px-3.5 py-2 text-slate-700">Konsumsi / Efisiensi</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatNumberId(sections.perbandingan_biaya.iceKmPerLiter, 1)} km/L (
                        {formatNumberId(sections.perbandingan_biaya.bbmMonthlyLiters, 1)} L/bln)
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatNumberId(sections.perbandingan_biaya.evConsumptionKwh100km, 1)} kWh/100 km
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-3.5 py-2 text-slate-700">Biaya Energi / Bulan</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.bbmEnergyMonthlyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.evEnergyMonthlyIdr)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-slate-700">Biaya Perawatan &amp; STNK / Bulan</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.bbmMaintenanceMonthlyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.evMaintenanceMonthlyIdr)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70 font-bold">
                      <td className="px-3.5 py-2 text-slate-900">Total Operasional / Bulan</td>
                      <td className="px-3.5 py-2 text-right text-slate-900">
                        {formatRupiah(sections.perbandingan_biaya.bbmTotalMonthlyIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right text-[#2563EB]">
                        {formatRupiah(sections.perbandingan_biaya.evTotalMonthlyIdr)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-slate-700">Total Operasional / Tahun</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.bbmTotalAnnualIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.perbandingan_biaya.evTotalAnnualIdr)}
                      </td>
                    </tr>
                    <tr className="bg-[#EEF5FF] font-bold text-[#1E40AF]">
                      <td className="px-3.5 py-2.5">Biaya Efektif per Kilometer</td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatRupiah(sections.perbandingan_biaya.bbmCostPerKmIdr)}/km
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatRupiah(sections.perbandingan_biaya.evCostPerKmIdr)}/km
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 4. KONSUMSI ENERGI & CHARGING */}
          {sections.konsumsi_energi && (
            <section data-testid="preview-section-konsumsi_energi">
              <SectionHeading
                number={nextNum()}
                title="Konsumsi Energi & Pengisian Daya EV"
                sourceLabel={sections.konsumsi_energi.sourceLabel}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-blue-200 bg-[#EEF5FF]/70 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Konsumsi Listrik Bulanan
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-[#2563EB]">
                    {formatNumberId(sections.konsumsi_energi.monthlyKwh, 1)} kWh
                  </p>
                  <p className="text-[10.5px] text-slate-600 num">
                    {formatNumberId(sections.konsumsi_energi.dailyKwh, 2)} kWh/hari ·{" "}
                    {formatNumberId(sections.konsumsi_energi.annualKwh, 0)} kWh/thn
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tarif Tertimbang
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-slate-900">
                    {formatRupiah(sections.konsumsi_energi.weightedTariffPerKwh)}/kWh
                  </p>
                  <p className="text-[10.5px] text-slate-600 num">
                    Rumah {sections.konsumsi_energi.homeChargingPercentage}% · SPKLU{" "}
                    {sections.konsumsi_energi.spkluChargingPercentage}%
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Total Biaya Listrik / Bln
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-emerald-700">
                    {formatRupiah(sections.konsumsi_energi.totalEnergyCostMonthlyIdr)}
                  </p>
                  <p className="text-[10.5px] text-slate-600 num">
                    {formatRupiah(sections.konsumsi_energi.totalEnergyCostAnnualIdr)} / tahun
                  </p>
                </div>
              </div>

              <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {sections.konsumsi_energi.homeChargingFeasibility && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">Kelayakan Charging Rumah</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sections.konsumsi_energi.homeChargingFeasibility.status === "CUKUP"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {sections.konsumsi_energi.homeChargingFeasibility.status === "CUKUP"
                          ? "Layak"
                          : "Perlu Perhatian"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 num">
                      Daya PLN {formatNumberId(sections.konsumsi_energi.homeChargingFeasibility.homePowerVa)} VA ·
                      Charger {formatNumberId(sections.konsumsi_energi.homeChargingFeasibility.chargerPowerKw, 2)} kW ·
                      Durasi est. {sections.konsumsi_energi.homeChargingFeasibility.durationFormatted} ·
                      Utilisasi {formatNumberId(sections.konsumsi_energi.homeChargingFeasibility.utilizationPercentage, 1)}%.
                    </p>
                  </div>
                )}

                {sections.konsumsi_energi.batteryRangeFeasibility && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">Kecukupan Kapasitas Baterai</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sections.konsumsi_energi.batteryRangeFeasibility.status === "CUKUP"
                            ? "bg-blue-100 text-[#1E40AF]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {sections.konsumsi_energi.batteryRangeFeasibility.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 num">
                      Kapasitas {formatNumberId(sections.konsumsi_energi.batteryRangeFeasibility.batteryKwh, 1)} kWh
                      (est. maks {formatNumberId(sections.konsumsi_energi.batteryRangeFeasibility.estimatedMaxRangeKm, 1)} km).
                      Rute {formatNumberId(sections.konsumsi_energi.batteryRangeFeasibility.tripDistanceKm, 1)} km
                      pakai {formatNumberId(sections.konsumsi_energi.batteryRangeFeasibility.batteryUsedPercentage, 1)}% baterai.
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 5. TOTAL COST OF OWNERSHIP (TCO) */}
          {sections.tco && (
            <section data-testid="preview-section-tco">
              <SectionHeading
                number={nextNum()}
                title={`Total Cost of Ownership (TCO ${sections.tco.ownershipYears} Tahun) & Baterai`}
                sourceLabel={sections.tco.sourceLabel}
              />

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3.5 py-2.5 font-bold">
                        Komponen TCO ({sections.tco.ownershipYears} Tahun)
                      </th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Kendaraan BBM (ICE)</th>
                      <th className="px-3.5 py-2.5 text-right font-bold">Kendaraan Listrik (EV)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 num">
                    <tr>
                      <td className="px-3.5 py-2 text-slate-700">Harga Pembelian Awal (OTR)</td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.icePurchasePriceIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.evOtrPriceIdr)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-3.5 py-2 text-slate-700">Insentif / Subsidi Aktif EV</td>
                      <td className="px-3.5 py-2 text-right">Rp 0</td>
                      <td className="px-3.5 py-2 text-right font-semibold text-emerald-700">
                        -{formatRupiah(sections.tco.evIncentiveDiscountIdr)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-slate-700">
                        Total Biaya Energi ({sections.tco.ownershipYears} Tahun)
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.iceTotalFuelIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.evTotalEnergyIdr)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70">
                      <td className="px-3.5 py-2 text-slate-700">
                        Total Perawatan &amp; STNK ({sections.tco.ownershipYears} Tahun)
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.iceTotalMaintenanceIdr)}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {formatRupiah(sections.tco.evTotalMaintenanceIdr)}
                      </td>
                    </tr>
                    <tr className="bg-[#EEF5FF] font-bold text-[#1E40AF]">
                      <td className="px-3.5 py-2.5">
                        Total Cost of Ownership ({sections.tco.ownershipYears} Tahun)
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-900">
                        {formatRupiah(sections.tco.iceTotalTcoIdr)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {formatRupiah(sections.tco.evTotalTcoIdr)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {(sections.tco.batteryDegradation || sections.tco.batteryReplacement) && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {sections.tco.batteryDegradation && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Proyeksi Degradasi Baterai ({sections.tco.batteryDegradation.projectionYears} Thn)
                      </p>
                      <p className="mt-1 font-bold text-slate-900 num">
                        SoH {formatNumberId(sections.tco.batteryDegradation.projectedSohPercentage, 1)}% ·{" "}
                        {formatNumberId(sections.tco.batteryDegradation.projectedCapacityKwh, 1)} kWh tersisa
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {sections.tco.batteryDegradation.healthStatusLabel}
                      </p>
                    </div>
                  )}

                  {sections.tco.batteryReplacement && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Estimasi Penggantian Baterai ({sections.tco.batteryReplacement.horizonYears} Thn)
                      </p>
                      <p className="mt-1 font-bold text-slate-900 num">
                        {formatRupiah(sections.tco.batteryReplacement.totalEstimatedCostIdr)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600 num">
                        Cadangan {formatRupiah(sections.tco.batteryReplacement.monthlyReserveCostIdr)}/bln ·{" "}
                        {sections.tco.batteryReplacement.pricePresetName}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 6. REKOMENDASI KENDARAAN */}
          {sections.rekomendasi && (
            <section data-testid="preview-section-rekomendasi">
              <SectionHeading
                number={nextNum()}
                title="Rekomendasi Kendaraan Listrik"
                sourceLabel={sections.rekomendasi.sourceLabel}
              />

              <div className="rounded-2xl border border-blue-200 bg-[#EEF5FF]/70 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Rekomendasi Utama
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        {sections.rekomendasi.suitabilityLabel}
                      </span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-extrabold text-slate-900">
                      {sections.rekomendasi.recommendedEv.brand}{" "}
                      {sections.rekomendasi.recommendedEv.modelName}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {sections.rekomendasi.recommendedEv.chargerType} · Garansi:{" "}
                      {sections.rekomendasi.recommendedEv.warrantyLabel}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Harga OTR Estimasi
                    </p>
                    <p className="num font-heading text-xl font-extrabold text-[#2563EB]">
                      {formatRupiah(sections.rekomendasi.recommendedEv.otrPriceIdr)}
                    </p>
                    {sections.rekomendasi.recommendedEv.promoLabel && (
                      <span className="mt-1 inline-flex rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#1E40AF] ring-1 ring-blue-200">
                        {sections.rekomendasi.recommendedEv.promoLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-blue-200/70 pt-3 text-xs sm:grid-cols-4 num">
                  <div>
                    <span className="text-[10px] text-slate-500">Jarak WLTP</span>
                    <p className="font-bold text-slate-900">
                      {sections.rekomendasi.recommendedEv.wltpRangeKm} km
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Baterai</span>
                    <p className="font-bold text-slate-900">
                      {formatNumberId(sections.rekomendasi.recommendedEv.batteryKwh, 1)} kWh
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Motor</span>
                    <p className="font-bold text-slate-900">
                      {formatNumberId(sections.rekomendasi.recommendedEv.motorPowerKw, 1)} kW
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Siklus Charge</span>
                    <p className="font-bold text-slate-900">
                      1× / ~{sections.rekomendasi.chargeCycleDays} hari
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {sections.rekomendasi.suitabilityReason}
                </p>
              </div>

              {sections.rekomendasi.alternativeEvs.length > 0 && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="px-3 py-2 font-bold">Alternatif EV Katalog</th>
                        <th className="px-3 py-2 text-right font-bold">Harga OTR</th>
                        <th className="px-3 py-2 text-right font-bold">Jarak WLTP</th>
                        <th className="px-3 py-2 text-right font-bold">Baterai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 num">
                      {sections.rekomendasi.alternativeEvs.map((alt) => (
                        <tr key={alt.id}>
                          <td className="px-3 py-2 font-semibold text-slate-800">
                            {alt.brand} {alt.modelName}
                          </td>
                          <td className="px-3 py-2 text-right">{formatRupiah(alt.otrPriceIdr)}</td>
                          <td className="px-3 py-2 text-right">{alt.wltpRangeKm} km</td>
                          <td className="px-3 py-2 text-right">
                            {formatNumberId(alt.batteryKwh, 1)} kWh
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 7. ESTIMASI EMISI */}
          {sections.estimasi_emisi && (
            <section data-testid="preview-section-estimasi_emisi">
              <SectionHeading
                number={nextNum()}
                title="Estimasi Emisi Karbon (CO₂) & Dampak Lingkungan"
                sourceLabel={sections.estimasi_emisi.sourceLabel}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    Reduksi Emisi / Tahun
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-emerald-700">
                    {formatNumberId(sections.estimasi_emisi.annualCo2SavedKg)} kg CO₂
                  </p>
                  <p className="text-[10.5px] font-semibold text-emerald-800">
                    Turun {sections.estimasi_emisi.reductionPercentage}% dibanding BBM
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Reduksi 5 Tahun
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-slate-900">
                    {formatNumberId(sections.estimasi_emisi.fiveYearCo2SavedKg)} kg CO₂
                  </p>
                  <p className="text-[10.5px] text-slate-600 num">
                    {formatNumberId(sections.estimasi_emisi.fiveYearCo2SavedKg / 1000, 2)} ton CO₂
                  </p>
                </div>

                <div className="rounded-xl border border-blue-200 bg-[#EEF5FF]/60 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Ekuivalen Penyerapan
                  </p>
                  <p className="mt-1 num font-heading text-lg font-extrabold text-[#2563EB]">
                    {formatNumberId(sections.estimasi_emisi.equivalentTreesPerYear)} Pohon/thn
                  </p>
                  <p className="text-[10.5px] text-slate-600">
                    Acuan 21 kg CO₂ / pohon / tahun
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs num">
                <span className="text-slate-600">
                  Emisi BBM:{" "}
                  <strong className="text-slate-900">
                    {formatNumberId(sections.estimasi_emisi.annualIceCo2Kg)} kg CO₂/thn
                  </strong>{" "}
                  ({formatNumberId(sections.estimasi_emisi.annualIceLiters, 0)} L)
                </span>
                <span className="text-slate-600">
                  Emisi EV (Grid PLN):{" "}
                  <strong className="text-emerald-700">
                    {formatNumberId(sections.estimasi_emisi.annualEvCo2Kg)} kg CO₂/thn
                  </strong>{" "}
                  ({formatNumberId(sections.estimasi_emisi.annualEvKwh, 0)} kWh)
                </span>
              </div>
            </section>
          )}

          {/* 8. INFORMASI FASILITAS EV */}
          {sections.fasilitas_ev && (
            <section data-testid="preview-section-fasilitas_ev">
              <SectionHeading
                number={nextNum()}
                title="Informasi Fasilitas EV & Akses Rute"
                sourceLabel={sections.fasilitas_ev.sourceLabel}
              />

              {sections.fasilitas_ev.routeSimulation && (
                <div className="mb-3.5 rounded-xl border border-blue-200 bg-[#EEF5FF]/70 p-3.5 text-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    Hasil Simulasi Rute Fasilitas EV ({sections.fasilitas_ev.routeSimulation.travelMode})
                  </p>
                  <p className="mt-1 font-bold text-slate-900">
                    {sections.fasilitas_ev.routeSimulation.originLabel} →{" "}
                    {sections.fasilitas_ev.routeSimulation.destinationName}
                  </p>
                  <p className="mt-0.5 text-slate-600 num">
                    Jarak: <strong>{sections.fasilitas_ev.routeSimulation.distanceFormatted}</strong> ·
                    Estimasi waktu:{" "}
                    <strong>{sections.fasilitas_ev.routeSimulation.durationFormatted}</strong>
                    {sections.fasilitas_ev.routeSimulation.activeTariffLabel
                      ? ` · Tarif: ${sections.fasilitas_ev.routeSimulation.activeTariffLabel}`
                      : ""}
                  </p>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-3 py-2 font-bold">Nama Fasilitas EV</th>
                      <th className="px-3 py-2 font-bold">Tipe</th>
                      <th className="px-3 py-2 font-bold">Kota</th>
                      <th className="px-3 py-2 font-bold">Daya / Spesifikasi</th>
                      <th className="px-3 py-2 font-bold">Tarif / Jam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {sections.fasilitas_ev.nearbyFacilities.map((f) => (
                      <tr key={f.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900">{f.name}</td>
                        <td className="px-3 py-2">
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#1E40AF]">
                            {f.category}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{f.city}</td>
                        <td className="px-3 py-2 text-slate-600">{f.powerSpec || "-"}</td>
                        <td className="px-3 py-2 text-slate-600 num">
                          {f.activeTariffLabel || f.operatingHours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {/* Document Footer */}
        <footer className="mt-10 border-t border-slate-200 pt-4 text-[10.5px] text-slate-500">
          <p className="leading-relaxed">
            Catatan: Seluruh angka pada dokumen ini bersumber langsung dari hasil simulasi,
            katalog kendaraan listrik aktif, tarif energi resmi, dan kebijakan insentif pada
            platform MobilitiQ pada saat laporan dibuat. Nilai proyeksi jangka panjang bersifat
            estimasi sebagai bahan pertimbangan keputusan.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-600 num">
            <span>
              MobilitiQ · ID Simulasi: {meta.simulationId} · ID Laporan: {meta.reportId}
            </span>
            <span>Dibuat: {meta.generatedAtFormatted}</span>
          </div>
        </footer>
      </div>
    </article>
  );
}

