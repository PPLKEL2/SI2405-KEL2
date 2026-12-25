"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { PdfPreviewDocument } from "@/components/laporan/PdfPreviewDocument";
import {
  REPORT_SECTION_DEFINITIONS,
  type CompiledPdfReport,
} from "@/components/laporan/types";
import {
  apiFetch,
  ApiHttpError,
  formatNumberId,
  formatRupiah,
  getApiBaseUrl,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  deleteLocalSimulation,
  loadLocalSimulations,
  MODULE_META,
  type ReportSectionKey,
  type StoredSimulationRecord,
} from "@/lib/simulation-store";

interface EvModelOption {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  otrPriceIdr: number;
  wltpRangeKm: number;
  batteryKwh: number;
  consumptionKwh100km: number;
}

interface IcePresetOption {
  id: string;
  name: string;
  category: "Motor" | "Mobil";
  defaultKmPerLiter: number;
}

const ALL_SECTION_KEYS: ReportSectionKey[] = REPORT_SECTION_DEFINITIONS.map(
  (s) => s.key
);

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function LaporanPdfPage() {
  const { user, loading: authLoading } = useAuth();

  // Reference data from backend (active catalog & presets — never dummy)
  const [evModels, setEvModels] = useState<EvModelOption[]>([]);
  const [icePresets, setIcePresets] = useState<IcePresetOption[]>([]);

  // Real saved simulation history (merged from localStorage + backend repository)
  const [historyRecords, setHistoryRecords] = useState<StoredSimulationRecord[]>([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);

  // Active source tab ("history" or "scenario")
  const [sourceTab, setSourceTab] = useState<"history" | "scenario">("history");

  // Scenario parameters (used when customizing or when no history exists yet)
  const [evModelId, setEvModelId] = useState<string>("ev-polytron-fox-r");
  const [icePresetId, setIcePresetId] = useState<string>("ice-vario-125");
  const [dailyDistanceKm, setDailyDistanceKm] = useState<string>("60");
  const [ownershipYears, setOwnershipYears] = useState<string>("5");
  const [homeChargingPercentage, setHomeChargingPercentage] = useState<string>("85");

  // Checkbox selections for report sections
  const [selectedSections, setSelectedSections] =
    useState<ReportSectionKey[]>(ALL_SECTION_KEYS);

  // Compiled report state
  const [compiledReport, setCompiledReport] = useState<CompiledPdfReport | null>(
    null
  );
  const [hasUnappliedChanges, setHasUnappliedChanges] = useState<boolean>(false);
  const [compiling, setCompiling] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // UI view controls
  const [showConfigPanel, setShowConfigPanel] = useState<boolean>(true);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<"summary" | "link" | null>(null);
  const [initialLoaded, setInitialLoaded] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // Load real reference bootstrap + saved simulation history
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    async function init() {
      const localHistory = loadLocalSimulations();
      let backendHistory: StoredSimulationRecord[] = [];

      try {
        const [bootRes, histRes] = await Promise.all([
          apiFetch<{
            data: {
              evModels?: EvModelOption[];
              icePresets?: IcePresetOption[];
            };
          }>("/reference/bootstrap"),
          apiFetch<{ data?: StoredSimulationRecord[] }>("/reports/simulations").catch(
            () => ({ data: [] })
          ),
        ]);

        if (!active) return;

        const models = bootRes.data?.evModels || [];
        const presets = bootRes.data?.icePresets || [];
        setEvModels(models);
        setIcePresets(presets);

        if (models.length > 0 && !models.some((m) => m.id === "ev-polytron-fox-r")) {
          setEvModelId(models[0].id);
        }
        if (presets.length > 0 && !presets.some((p) => p.id === "ice-vario-125")) {
          setIcePresetId(presets[0].id);
        }

        backendHistory = Array.isArray(histRes.data) ? histRes.data : [];
      } catch {
        // Keep local history even if bootstrap fails temporarily
      }

      if (!active) return;

      // Merge local & backend simulation records (dedup by ID, newest first)
      const map = new Map<string, StoredSimulationRecord>();
      for (const rec of [...localHistory, ...backendHistory]) {
        if (rec && rec.id && rec.module && rec.result) {
          if (!map.has(rec.id)) map.set(rec.id, rec);
        }
      }
      const merged = Array.from(map.values()).sort(
        (a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || "")
      );

      setHistoryRecords(merged);

      // Auto-select latest record per module so user's real runs are immediately included
      const latestPerModule: string[] = [];
      const seenModules = new Set<string>();
      for (const rec of merged) {
        if (!seenModules.has(rec.module)) {
          seenModules.add(rec.module);
          latestPerModule.push(rec.id);
        }
      }
      setSelectedHistoryIds(latestPerModule);
      if (merged.length === 0) {
        setSourceTab("scenario");
      }
      setInitialLoaded(true);
    }

    init();
    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  // Compile report via real backend API
  const compileReport = useCallback(
    async (override?: {
      sections?: ReportSectionKey[];
      historyIds?: string[];
      records?: StoredSimulationRecord[];
      tab?: "history" | "scenario";
    }) => {
      const targetSections = override?.sections ?? selectedSections;
      if (targetSections.length === 0) {
        setErrorMsg("Pilih minimal satu bagian laporan menggunakan checkbox sebelum membuat laporan.");
        return;
      }

      const targetTab = override?.tab ?? sourceTab;
      const targetRecordsPool = override?.records ?? historyRecords;
      const targetIds = override?.historyIds ?? selectedHistoryIds;

      const includedRecords =
        targetTab === "history"
          ? targetRecordsPool.filter((r) => targetIds.includes(r.id))
          : [];

      const distNum = Number(dailyDistanceKm);
      const yearsNum = Number(ownershipYears);
      const homeShareNum = Number(homeChargingPercentage);

      if (targetTab === "scenario") {
        if (!Number.isFinite(distNum) || distNum <= 0 || distNum > 2000) {
          setErrorMsg("Jarak tempuh harian harus berupa angka antara 1 s.d. 2.000 km.");
          return;
        }
        if (!Number.isFinite(yearsNum) || yearsNum < 1 || yearsNum > 15) {
          setErrorMsg("Periode kepemilikan harus berupa angka antara 1 s.d. 15 tahun.");
          return;
        }
      }

      setErrorMsg(null);
      setCompiling(true);
      try {
        const payload = {
          selectedSections: targetSections,
          simulationRecords: includedRecords,
          scenarioParams:
            targetTab === "scenario" || includedRecords.length === 0
              ? {
                  evModelId,
                  icePresetId,
                  dailyDistanceKm: Number.isFinite(distNum) && distNum > 0 ? distNum : 60,
                  ownershipYears:
                    Number.isFinite(yearsNum) && yearsNum >= 1 ? Math.round(yearsNum) : 5,
                  homeChargingPercentage:
                    Number.isFinite(homeShareNum) && homeShareNum >= 0 && homeShareNum <= 100
                      ? homeShareNum
                      : 85,
                  homePowerVa: user?.homePowerVa || undefined,
                }
              : {
                  homePowerVa: user?.homePowerVa || undefined,
                },
          preparedFor: user
            ? {
                name: user.name,
                email: user.email,
                city: user.city,
              }
            : {
                name: "Pengguna MobilitiQ",
              },
        };

        const res = await apiFetch<{ data: CompiledPdfReport }>("/reports/compile", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setCompiledReport(res.data);
        setHasUnappliedChanges(false);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiHttpError
            ? err.message
            : "Gagal menyusun laporan simulasi. Pastikan server backend aktif."
        );
      } finally {
        setCompiling(false);
      }
    },
    [
      selectedSections,
      sourceTab,
      historyRecords,
      selectedHistoryIds,
      dailyDistanceKm,
      ownershipYears,
      homeChargingPercentage,
      evModelId,
      icePresetId,
      user,
    ]
  );

  // Auto-compile initial preview once real history & reference catalog finish loading
  useEffect(() => {
    if (!initialLoaded) return;
    compileReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLoaded]);

  const toggleSection = (key: ReportSectionKey) => {
    setSelectedSections((prev) => {
      const next = prev.includes(key)
        ? prev.filter((item) => item !== key)
        : [...prev, key];
      return next;
    });
    setHasUnappliedChanges(true);
    setErrorMsg(null);
  };

  const handleToggleAllSections = () => {
    if (selectedSections.length === ALL_SECTION_KEYS.length) {
      setSelectedSections([]);
    } else {
      setSelectedSections(ALL_SECTION_KEYS);
    }
    setHasUnappliedChanges(true);
    setErrorMsg(null);
  };

  const toggleHistoryRecord = (id: string) => {
    setSelectedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setHasUnappliedChanges(true);
  };

  const handleDeleteHistory = (id: string) => {
    const next = deleteLocalSimulation(id);
    setHistoryRecords(next);
    setSelectedHistoryIds((prev) => prev.filter((item) => item !== id));
    setHasUnappliedChanges(true);
  };

  // Download genuine PDF from backend
  const handleDownloadPdf = async () => {
    if (!compiledReport) {
      setErrorMsg("Klik tombol Buat Laporan terlebih dahulu sebelum mengunduh PDF.");
      return;
    }
    if (selectedSections.length === 0) {
      setErrorMsg("Pilih minimal satu bagian laporan sebelum mengunduh PDF.");
      return;
    }

    setErrorMsg(null);
    setDownloading(true);
    try {
      // If user edited checkboxes without clicking Perbarui Laporan yet, compile fresh first
      let reportToExport = compiledReport;
      if (hasUnappliedChanges) {
        const includedRecords =
          sourceTab === "history"
            ? historyRecords.filter((r) => selectedHistoryIds.includes(r.id))
            : [];
        const freshRes = await apiFetch<{ data: CompiledPdfReport }>("/reports/compile", {
          method: "POST",
          body: JSON.stringify({
            selectedSections,
            simulationRecords: includedRecords,
            scenarioParams:
              sourceTab === "scenario" || includedRecords.length === 0
                ? {
                    evModelId,
                    icePresetId,
                    dailyDistanceKm: Number(dailyDistanceKm) || 60,
                    ownershipYears: Math.round(Number(ownershipYears) || 5),
                    homeChargingPercentage: Number(homeChargingPercentage) || 85,
                    homePowerVa: user?.homePowerVa || undefined,
                  }
                : { homePowerVa: user?.homePowerVa || undefined },
            preparedFor: user
              ? { name: user.name, email: user.email, city: user.city }
              : { name: "Pengguna MobilitiQ" },
          }),
        });
        reportToExport = freshRes.data;
        setCompiledReport(freshRes.data);
        setHasUnappliedChanges(false);
      }

      const baseUrl = getApiBaseUrl();
      const response = await fetch(`${baseUrl}/reports/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ report: reportToExport }),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(
          errPayload?.error || `Gagal menghasilkan file PDF (HTTP ${response.status}).`
        );
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error("File PDF yang dihasilkan kosong.");
      }

      const safeId = reportToExport.meta.simulationId.replace(/[^A-Za-z0-9_-]/g, "");
      const filename = `Laporan_Simulasi_MobilitiQ_${safeId}.pdf`;
      const objectUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(objectUrl);

      showToast(`File ${filename} berhasil diunduh.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengunduh laporan PDF."
      );
    } finally {
      setDownloading(false);
    }
  };

  // Build formatted summary text for Share feature
  const shareSummaryText = useMemo(() => {
    if (!compiledReport) return "";
    const { meta, sections } = compiledReport;
    const lines = [
      `Laporan Hasil Simulasi MobilitiQ`,
      `ID Simulasi: ${meta.simulationId} | ID Laporan: ${meta.reportId}`,
      `Dibuat: ${meta.generatedAtFormatted}`,
      `Skenario: ${meta.scenarioName}`,
      `Perbandingan: ${meta.comparedVehicles.iceName} vs ${meta.comparedVehicles.evName}`,
    ];
    if (sections.ringkasan) {
      lines.push(
        `Potensi Hemat: ${formatRupiah(sections.ringkasan.monthlySavingsIdr)}/bulan (${sections.ringkasan.savingsPercentage}%) atau ${formatRupiah(sections.ringkasan.annualSavingsIdr)}/tahun`
      );
    }
    if (sections.estimasi_emisi) {
      lines.push(
        `Reduksi Emisi: ${formatNumberId(sections.estimasi_emisi.annualCo2SavedKg)} kg CO2/tahun`
      );
    }
    if (sections.rekomendasi) {
      lines.push(
        `Rekomendasi EV: ${sections.rekomendasi.recommendedEv.brand} ${sections.rekomendasi.recommendedEv.modelName} (${formatRupiah(sections.rekomendasi.recommendedEv.otrPriceIdr)})`
      );
    }
    return lines.join("\n");
  }, [compiledReport]);

  const handleCopyShare = async (type: "summary" | "link") => {
    const text =
      type === "summary"
        ? shareSummaryText
        : typeof window !== "undefined"
        ? window.location.href
        : "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      showToast("Gagal menyalin ke clipboard.");
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === "undefined" || !navigator.share || !compiledReport) return;
    try {
      await navigator.share({
        title: `Laporan Simulasi MobilitiQ (${compiledReport.meta.simulationId})`,
        text: shareSummaryText,
        url: window.location.href,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const allSelected = selectedSections.length === ALL_SECTION_KEYS.length;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1280px]">
        {/* Top Action Header Bar (Bagikan & Unduh PDF di bagian atas halaman) */}
        <div className="no-print mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                Laporan PDF
              </span>
              {compiledReport && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                  {compiledReport.meta.simulationId}
                </span>
              )}
              {compiledReport && (
                <span className="text-[11px] font-medium text-slate-500 num">
                  Diperbarui: {compiledReport.meta.generatedAtFormatted}
                </span>
              )}
            </div>
            <h1 className="mt-1.5 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Preview &amp; Unduh Laporan Simulasi
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Pilih hasil simulasi dan bagian analisis yang ingin disertakan, periksa
              pratinjau dokumen A4, lalu bagikan atau unduh sebagai PDF.
            </p>
          </div>

          {/* Top Action Buttons: Bagikan & Unduh PDF */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowConfigPanel((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="1" y1="14" x2="7" y2="14" />
                <line x1="9" y1="8" x2="15" y2="8" />
                <line x1="17" y1="16" x2="23" y2="16" />
              </svg>
              {showConfigPanel ? "Sembunyikan Pilihan" : "Atur Isi Laporan"}
            </button>

            <button
              type="button"
              data-testid="share-report-btn"
              disabled={!compiledReport}
              onClick={() => setShareOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
            >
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
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              Bagikan
            </button>

            <button
              type="button"
              data-testid="download-pdf-btn"
              disabled={!compiledReport || downloading || selectedSections.length === 0}
              onClick={handleDownloadPdf}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Menyiapkan PDF...
                </>
              ) : (
                <>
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
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Unduh PDF
                </>
              )}
            </button>
          </div>
        </div>

        {/* Alerts & Success Toast */}
        {errorMsg && (
          <div
            data-testid="laporan-error-alert"
            className="no-print mb-5 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-500 hover:text-red-700"
              aria-label="Tutup pesan kesalahan"
            >
              ✕
            </button>
          </div>
        )}

        {toastMsg && (
          <div
            data-testid="laporan-success-toast"
            className="no-print mb-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0 text-emerald-600"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Main Workspace: Config Sidebar (optional toggle) + Centered A4 PDF Preview */}
        <div
          className={`grid gap-6 ${
            showConfigPanel ? "xl:grid-cols-[340px_1fr]" : "grid-cols-1"
          }`}
        >
          {/* Left Panel: Pilihan Hasil Simulasi & Checkbox Bagian Laporan */}
          {showConfigPanel && (
            <aside className="no-print h-fit space-y-5">
              {/* Card 1: Sumber Hasil Simulasi */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-sm font-extrabold text-slate-900">
                    1. Pilih Hasil Simulasi
                  </h2>
                  <span className="rounded-full bg-[#EEF5FF] px-2 py-0.5 text-[10px] font-bold text-[#2563EB] num">
                    {historyRecords.length} riwayat
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Gunakan hasil simulasi asli yang telah Anda jalankan atau susun langsung
                  dari katalog &amp; tarif aktif.
                </p>

                {/* Source Mode Switch */}
                <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    data-testid="source-tab-history"
                    onClick={() => {
                      setSourceTab("history");
                      setHasUnappliedChanges(true);
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      sourceTab === "history"
                        ? "bg-white text-[#2563EB] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Riwayat Simulasi ({historyRecords.length})
                  </button>
                  <button
                    type="button"
                    data-testid="source-tab-scenario"
                    onClick={() => {
                      setSourceTab("scenario");
                      setHasUnappliedChanges(true);
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      sourceTab === "scenario"
                        ? "bg-white text-[#2563EB] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Parameter Katalog
                  </button>
                </div>

                {sourceTab === "history" ? (
                  <div className="mt-3.5 space-y-2">
                    {historyRecords.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
                        <p className="text-xs font-bold text-slate-700">
                          Belum ada riwayat kalkulator tersimpan
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          Jalankan kalkulator (BBM, Energi EV, Komparasi, Konsultasi, atau
                          Peta Rute) agar hasilnya otomatis muncul di sini, atau pilih tab{" "}
                          <strong className="text-slate-700">Parameter Katalog</strong>.
                        </p>
                        <div className="mt-3 flex flex-wrap justify-center gap-2">
                          <Link
                            href="/kalkulator/komparasi-biaya"
                            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1D4ED8]"
                          >
                            Buka Komparasi
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setSourceTab("scenario");
                              setHasUnappliedChanges(true);
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            Atur Skenario
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                        {historyRecords.map((rec) => {
                          const checked = selectedHistoryIds.includes(rec.id);
                          const mod = MODULE_META[rec.module];
                          return (
                            <div
                              key={rec.id}
                              className={`flex items-start gap-2.5 rounded-xl border p-2.5 transition ${
                                checked
                                  ? "border-[#2563EB]/50 bg-[#EEF5FF]/50"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleHistoryRecord(rec.id)}
                                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#2563EB]"
                                aria-label={`Sertakan ${rec.scenarioName}`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                    {mod?.shortLabel || rec.module}
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {rec.id}
                                  </span>
                                </div>
                                <p className="mt-1 truncate text-xs font-bold text-slate-800">
                                  {rec.scenarioName}
                                </p>
                                <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                                  <span>{formatShortDate(rec.createdAt)}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteHistory(rec.id)}
                                    className="font-semibold text-slate-400 hover:text-red-600"
                                    title="Hapus riwayat simulasi ini"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3.5 space-y-3">
                    <div>
                      <label
                        htmlFor="laporan-ice-select"
                        className="mb-1 block text-[11px] font-bold text-slate-700"
                      >
                        Kendaraan BBM Pembanding
                      </label>
                      <select
                        id="laporan-ice-select"
                        data-testid="scenario-ice-select"
                        value={icePresetId}
                        onChange={(e) => {
                          setIcePresetId(e.target.value);
                          setHasUnappliedChanges(true);
                        }}
                        className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                      >
                        {icePresets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.category} · {p.defaultKmPerLiter} km/L)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="laporan-ev-select"
                        className="mb-1 block text-[11px] font-bold text-slate-700"
                      >
                        Unit EV (Katalog Aktif)
                      </label>
                      <select
                        id="laporan-ev-select"
                        data-testid="scenario-ev-select"
                        value={evModelId}
                        onChange={(e) => {
                          setEvModelId(e.target.value);
                          setHasUnappliedChanges(true);
                        }}
                        className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                      >
                        {evModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.brand} {m.modelName} ({m.category})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="laporan-distance-input"
                          className="mb-1 block text-[11px] font-bold text-slate-700"
                        >
                          Jarak (km/hari)
                        </label>
                        <input
                          id="laporan-distance-input"
                          data-testid="scenario-distance-input"
                          type="number"
                          min="1"
                          max="2000"
                          value={dailyDistanceKm}
                          onChange={(e) => {
                            setDailyDistanceKm(e.target.value);
                            setHasUnappliedChanges(true);
                          }}
                          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-900 num focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="laporan-years-input"
                          className="mb-1 block text-[11px] font-bold text-slate-700"
                        >
                          Periode TCO (thn)
                        </label>
                        <input
                          id="laporan-years-input"
                          data-testid="scenario-years-input"
                          type="number"
                          min="1"
                          max="15"
                          value={ownershipYears}
                          onChange={(e) => {
                            setOwnershipYears(e.target.value);
                            setHasUnappliedChanges(true);
                          }}
                          className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-900 num focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <label
                          htmlFor="laporan-home-share"
                          className="font-bold text-slate-700"
                        >
                          Porsi Charging Rumah
                        </label>
                        <span className="font-bold text-[#2563EB] num">
                          {homeChargingPercentage}% Rumah ·{" "}
                          {100 - Number(homeChargingPercentage || 0)}% SPKLU
                        </span>
                      </div>
                      <input
                        id="laporan-home-share"
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={homeChargingPercentage}
                        onChange={(e) => {
                          setHomeChargingPercentage(e.target.value);
                          setHasUnappliedChanges(true);
                        }}
                        className="h-2 w-full cursor-pointer accent-[#2563EB]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Card 2: Checkbox Bagian Laporan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-sm font-extrabold text-slate-900">
                    2. Bagian Laporan
                  </h2>
                  <button
                    type="button"
                    data-testid="toggle-all-sections-btn"
                    onClick={handleToggleAllSections}
                    className="text-[11px] font-bold text-[#2563EB] hover:underline"
                  >
                    {allSelected ? "Hapus Semua" : "Pilih Semua"}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Centang bagian analisis yang ingin ditampilkan pada preview &amp; file PDF (
                  <span className="font-bold text-slate-700 num">
                    {selectedSections.length}/{ALL_SECTION_KEYS.length}
                  </span>{" "}
                  dipilih).
                </p>

                <div className="mt-3.5 space-y-2">
                  {REPORT_SECTION_DEFINITIONS.map((sec) => {
                    const checked = selectedSections.includes(sec.key);
                    return (
                      <label
                        key={sec.key}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition ${
                          checked
                            ? "border-[#2563EB]/40 bg-[#EEF5FF]/40"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`section-checkbox-${sec.key}`}
                          checked={checked}
                          onChange={() => toggleSection(sec.key)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-[#2563EB]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800">{sec.title}</p>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">
                            {sec.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Tombol Buat / Perbarui Laporan */}
                <div className="mt-4 border-t border-slate-100 pt-4">
                  {hasUnappliedChanges && (
                    <p className="mb-2 text-[11px] font-semibold text-amber-700">
                      Pilihan berubah — tekan tombol di bawah untuk memperbarui preview laporan.
                    </p>
                  )}
                  <button
                    type="button"
                    data-testid="generate-report-btn"
                    disabled={compiling || selectedSections.length === 0}
                    onClick={() => compileReport()}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {compiling ? (
                      <>
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Menyusun Laporan...
                      </>
                    ) : compiledReport ? (
                      "Perbarui Laporan"
                    ) : (
                      "Buat Laporan"
                    )}
                  </button>
                </div>
              </div>
            </aside>
          )}

          {/* Center Preview Area: Realistic Centered A4 PDF Document Viewer */}
          <section className="min-w-0">
            <div className="rounded-3xl border border-slate-200/90 bg-slate-200/60 p-3 sm:p-6 lg:p-8">
              {/* Mini PDF Viewer Top Bar */}
              <div className="no-print mx-auto mb-4 flex max-w-[794px] flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-4 py-2.5 text-xs shadow-2xs backdrop-blur">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-red-50 text-[10px] font-extrabold text-red-600 ring-1 ring-red-200">
                    PDF
                  </span>
                  <span className="font-semibold text-slate-800">
                    {compiledReport
                      ? `Laporan_Simulasi_MobilitiQ_${compiledReport.meta.simulationId}.pdf`
                      : "Pratinjau Laporan PDF"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {compiledReport && (
                    <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 sm:inline-block">
                      A4 · {compiledReport.selectedSections.length} bagian
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!compiledReport}
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
                  >
                    <svg
                      width="13"
                      height="13"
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
                    Cetak
                  </button>
                </div>
              </div>

              {/* Centered A4 Sheet */}
              {compiling && !compiledReport ? (
                <div className="mx-auto flex min-h-[540px] max-w-[794px] flex-col items-center justify-center rounded-sm bg-white p-10 text-center shadow-lg ring-1 ring-slate-200">
                  <div className="h-9 w-9 animate-spin rounded-full border-3 border-blue-200 border-t-[#2563EB]" />
                  <p className="mt-4 font-heading text-sm font-bold text-slate-800">
                    Menyusun pratinjau laporan dari data simulasi...
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Mengambil hasil simulasi aktual, tarif energi aktif, dan katalog EV MobilitiQ.
                  </p>
                </div>
              ) : compiledReport ? (
                <PdfPreviewDocument report={compiledReport} />
              ) : (
                <div className="mx-auto flex min-h-[460px] max-w-[794px] flex-col items-center justify-center rounded-sm bg-white p-10 text-center shadow-lg ring-1 ring-slate-200">
                  <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#EEF5FF] text-[#2563EB]">
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                    </svg>
                  </div>
                  <h3 className="mt-4 font-heading text-base font-extrabold text-slate-900">
                    Pratinjau Laporan Belum Dibuat
                  </h3>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                    Centang minimal satu bagian laporan pada panel sebelah kiri lalu tekan
                    tombol <strong>Buat Laporan</strong> untuk menampilkan dokumen PDF.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Interactive Share Modal */}
      {shareOpen && compiledReport && (
        <div
          data-testid="share-report-modal"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading text-lg font-extrabold text-slate-900">
                  Bagikan Laporan Simulasi
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  ID Simulasi: <span className="font-mono font-bold">{compiledReport.meta.simulationId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup dialog bagikan"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-700">
              {shareSummaryText}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="share-copy-summary-btn"
                onClick={() => handleCopyShare("summary")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                {copiedKey === "summary" ? "Tersalin!" : "Salin Ringkasan"}
              </button>

              <button
                type="button"
                data-testid="share-copy-link-btn"
                onClick={() => handleCopyShare("link")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                {copiedKey === "link" ? "Tautan Disalin!" : "Salin Tautan"}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareSummaryText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                WhatsApp
              </a>

              <a
                href={`mailto:?subject=${encodeURIComponent(
                  `Laporan Hasil Simulasi MobilitiQ (${compiledReport.meta.simulationId})`
                )}&body=${encodeURIComponent(shareSummaryText)}`}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Kirim Email
              </a>
            </div>

            {typeof navigator !== "undefined" && "share" in navigator && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="mt-2.5 flex h-9 w-full items-center justify-center rounded-xl border border-blue-200 bg-[#EEF5FF] text-xs font-bold text-[#2563EB] hover:bg-blue-100"
              >
                Bagikan lewat Aplikasi Perangkat...
              </button>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}

