"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatNumberId, formatRupiah } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type EvPurchasePlanStatus = "Menabung" | "Siap Test Drive" | "Siap Beli";
type EvPurchaseScheme = "DP" | "CASH";

interface EvModelOption {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  otrPriceIdr: number;
  wltpRangeKm: number;
  batteryKwh: number;
}

interface EvPurchasePlanItem {
  id: string;
  userId: string;
  evModelId: string;
  evBrand: string;
  evModelName: string;
  evOtrPriceIdr: number;
  planTitle: string;
  purchaseScheme: EvPurchaseScheme;
  dpPercent?: number;
  targetAmountIdr: number;
  durationMonths: number;
  savedFundIdr: number;
  targetPurchaseMonth: string;
  status: EvPurchasePlanStatus;
  notes: string;
  remainingBudgetIdr: number;
  fundingProgressPercent: number;
  recommendedMonthlySavingIdr: number;
  isCompleted: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

const DP_PERCENT_PRESETS = [10, 20, 30] as const;
const DURATION_MONTH_PRESETS = [3, 6, 12, 24, 36] as const;
const QUICK_DEPOSIT_AMOUNTS = [
  { label: "+50 rb", value: 50000 },
  { label: "+100 rb", value: 100000 },
  { label: "+500 rb", value: 500000 },
  { label: "+1 jt", value: 1000000 },
] as const;

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function computePreviewTargetMonth(durationMonths: number): string {
  const safe =
    Number.isFinite(durationMonths) && durationMonths >= 1
      ? Math.min(120, Math.round(durationMonths))
      : 12;
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + safe, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}

function formatTargetMonthLabel(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = MONTH_NAMES_ID[monthIdx] || match[2];
  return `${monthName} ${year}`;
}

function formatCompletedDate(iso?: string): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function isPlanTargetAchieved(plan: EvPurchasePlanItem): boolean {
  return (
    plan.savedFundIdr >= plan.targetAmountIdr || plan.fundingProgressPercent >= 100
  );
}

function getSchemeBadgeLabel(plan: EvPurchasePlanItem): string {
  if (plan.purchaseScheme === "DP") {
    const expectedPresetAmount =
      plan.dpPercent && plan.evOtrPriceIdr > 0
        ? Math.round(plan.evOtrPriceIdr * (plan.dpPercent / 100))
        : null;
    if (
      plan.dpPercent &&
      expectedPresetAmount !== null &&
      Math.abs(expectedPresetAmount - plan.targetAmountIdr) <= 1000
    ) {
      return `Tabungan DP ${plan.dpPercent}%`;
    }
    const effectivePct =
      plan.evOtrPriceIdr > 0
        ? Math.round((plan.targetAmountIdr / plan.evOtrPriceIdr) * 100)
        : plan.dpPercent;
    return effectivePct ? `Tabungan DP (${effectivePct}%)` : "Tabungan DP";
  }
  return "Beli Cash";
}

export default function EvPurchasePlansPage() {
  const { user, loading: authLoading } = useAuth();
  const isAuthenticated = Boolean(user);

  const [evModels, setEvModels] = useState<EvModelOption[]>([]);
  const [plans, setPlans] = useState<EvPurchasePlanItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);

  // Create form state
  const [planTitle, setPlanTitle] = useState("");
  const [evModelId, setEvModelId] = useState("");
  const [purchaseScheme, setPurchaseScheme] = useState<EvPurchaseScheme>("DP");
  const [dpPercent, setDpPercent] = useState<number>(20);
  const [customTargetAmount, setCustomTargetAmount] = useState<string>("");
  const [durationMonths, setDurationMonths] = useState<string>("12");
  const [savedFundIdr, setSavedFundIdr] = useState("0");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick deposit state per card
  const [depositInputs, setDepositInputs] = useState<Record<string, string>>({});
  const [depositingId, setDepositingId] = useState<string | null>(null);

  // Inline update state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editScheme, setEditScheme] = useState<EvPurchaseScheme>("CASH");
  const [editDpPercent, setEditDpPercent] = useState<number>(20);
  const [editTargetAmount, setEditTargetAmount] = useState<string>("");
  const [editDurationMonths, setEditDurationMonths] = useState<string>("12");
  const [editFund, setEditFund] = useState("0");
  const [editNotes, setEditNotes] = useState("");
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    if (!isAuthenticated) {
      setPlans([]);
      return;
    }
    setLoadingPlans(true);
    try {
      const res = await apiFetch<{ data: EvPurchasePlanItem[] }>("/ev-plans");
      setPlans(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal memuat daftar rencana pembelian EV."
      );
    } finally {
      setLoadingPlans(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;

    apiFetch<{ data: EvModelOption[] }>("/ev-models?activeOnly=true")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setEvModels(list);
        if (list.length > 0) {
          setEvModelId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {
        setErrorMsg("Gagal memuat daftar unit EV aktif dari katalog.");
      });

    void loadPlans();
  }, [isAuthenticated, loadPlans]);

  const selectedModel = useMemo(
    () => evModels.find((m) => m.id === evModelId) || null,
    [evModels, evModelId]
  );

  // Sinkronkan nominal target DP saat model EV atau persentase DP berubah
  useEffect(() => {
    if (!selectedModel) return;
    if (purchaseScheme === "DP") {
      setCustomTargetAmount(String(Math.round(selectedModel.otrPriceIdr * (dpPercent / 100))));
    } else {
      setCustomTargetAmount(String(selectedModel.otrPriceIdr));
    }
  }, [selectedModel, purchaseScheme, dpPercent]);

  const previewTargetAmountIdr = useMemo(() => {
    if (!selectedModel) return 0;
    if (purchaseScheme === "CASH") return selectedModel.otrPriceIdr;
    const parsed = Number(customTargetAmount);
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
    return Math.round(selectedModel.otrPriceIdr * (dpPercent / 100));
  }, [selectedModel, purchaseScheme, customTargetAmount, dpPercent]);

  const previewDurationNum = useMemo(() => {
    const n = Number(durationMonths);
    return Number.isFinite(n) && n >= 1 ? Math.min(120, Math.round(n)) : 12;
  }, [durationMonths]);

  const previewRemainingIdr = useMemo(() => {
    const saved = Number(savedFundIdr);
    const safeSaved = Number.isFinite(saved) && saved > 0 ? saved : 0;
    return Math.max(0, previewTargetAmountIdr - safeSaved);
  }, [previewTargetAmountIdr, savedFundIdr]);

  const previewMonthlySavingIdr = useMemo(
    () => Math.ceil(previewRemainingIdr / Math.max(1, previewDurationNum)),
    [previewRemainingIdr, previewDurationNum]
  );

  const previewTargetMonth = useMemo(
    () => computePreviewTargetMonth(previewDurationNum),
    [previewDurationNum]
  );

  const activePlans = useMemo(
    () => plans.filter((p) => p.isCompleted !== true),
    [plans]
  );

  const activePlan = activePlans[0] ?? null;
  const isFormLocked = Boolean(activePlan);

  const completedPlans = useMemo(
    () =>
      plans
        .filter((p) => p.isCompleted === true)
        .sort((a, b) =>
          (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt)
        ),
    [plans]
  );

  const totalSavedAllPlans = useMemo(
    () => plans.reduce((acc, p) => acc + p.savedFundIdr, 0),
    [plans]
  );

  const achievedCount = useMemo(
    () => plans.filter((p) => p.isCompleted || isPlanTargetAchieved(p)).length,
    [plans]
  );

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isFormLocked) {
      setErrorMsg(
        "Selesaikan atau tandai tercapai rencana tabungan yang sedang berjalan terlebih dahulu sebelum menambah kendaraan baru."
      );
      return;
    }

    if (planTitle.trim().length < 3) {
      setErrorMsg("Judul rencana minimal 3 karakter.");
      return;
    }
    if (!evModelId || !selectedModel) {
      setErrorMsg("Silakan pilih unit EV terlebih dahulu.");
      return;
    }
    const fundNum = Number(savedFundIdr);
    if (savedFundIdr.trim() === "" || !Number.isFinite(fundNum) || fundNum < 0) {
      setErrorMsg("Dana terkumpul saat ini harus berupa angka 0 atau lebih.");
      return;
    }
    const durNum = Number(durationMonths);
    if (!Number.isInteger(durNum) || durNum < 1 || durNum > 120) {
      setErrorMsg("Kurun waktu menabung harus antara 1 sampai 120 bulan.");
      return;
    }
    const targetNum =
      purchaseScheme === "CASH"
        ? selectedModel.otrPriceIdr
        : Number(customTargetAmount);
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setErrorMsg("Nominal target dana harus lebih besar dari Rp 0.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ data: EvPurchasePlanItem }>("/ev-plans", {
        method: "POST",
        body: JSON.stringify({
          planTitle: planTitle.trim(),
          evModelId,
          purchaseScheme,
          dpPercent: purchaseScheme === "DP" ? dpPercent : undefined,
          targetAmountIdr: Math.round(targetNum),
          durationMonths: durNum,
          savedFundIdr: fundNum,
          notes: notes.trim(),
        }),
      });

      setPlans((prev) => [res.data, ...prev]);
      setPlanTitle("");
      setSavedFundIdr("0");
      setNotes("");
      setSuccessMsg(`Rencana "${res.data.planTitle}" berhasil disimpan.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal menyimpan rencana pembelian EV."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDeposit = async (plan: EvPurchasePlanItem, overrideAmount?: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const raw =
      overrideAmount !== undefined ? String(overrideAmount) : depositInputs[plan.id] || "";
    const amountNum = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(amountNum) || amountNum <= 0) {
      setErrorMsg("Masukkan nominal setoran tabungan lebih besar dari Rp 0.");
      return;
    }

    setDepositingId(plan.id);
    try {
      const res = await apiFetch<{ data: EvPurchasePlanItem }>(
        `/ev-plans/${encodeURIComponent(plan.id)}/deposit`,
        {
          method: "PATCH",
          body: JSON.stringify({ amountIdr: Math.round(amountNum) }),
        }
      );

      setPlans((prev) => prev.map((p) => (p.id === plan.id ? res.data : p)));
      setDepositInputs((prev) => ({ ...prev, [plan.id]: "" }));
      const achievedNote =
        isPlanTargetAchieved(res.data) && !isPlanTargetAchieved(plan)
          ? " Target dana 100% terpenuhi! Klik 'Sudah Tercapai' untuk memindahkan ke Riwayat Tabungan."
          : "";
      setSuccessMsg(
        `Berhasil menambahkan ${formatRupiah(amountNum)} ke "${res.data.planTitle}".${achievedNote}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal menambahkan setoran tabungan."
      );
    } finally {
      setDepositingId(null);
    }
  };

  const handleCompletePlan = async (plan: EvPurchasePlanItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setCompletingId(plan.id);
    try {
      const res = await apiFetch<{ data: EvPurchasePlanItem }>(
        `/ev-plans/${encodeURIComponent(plan.id)}/complete`,
        {
          method: "PATCH",
        }
      );
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? res.data : p)));
      if (editingId === plan.id) {
        setEditingId(null);
      }
      setSuccessMsg(
        `Selamat! "${res.data.planTitle}" dipindahkan ke Riwayat Tabungan. Anda sekarang dapat membuat rencana kendaraan baru.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal mengonfirmasi penyelesaian rencana tabungan."
      );
    } finally {
      setCompletingId(null);
    }
  };

  const handleStartEdit = (plan: EvPurchasePlanItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(plan.id);
    setEditTitle(plan.planTitle);
    setEditScheme(plan.purchaseScheme);
    setEditDpPercent(plan.dpPercent ?? 20);
    setEditTargetAmount(String(plan.targetAmountIdr));
    setEditDurationMonths(String(plan.durationMonths));
    setEditFund(String(plan.savedFundIdr));
    setEditNotes(plan.notes || "");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, plan: EvPurchasePlanItem) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (editTitle.trim().length < 3) {
      setErrorMsg("Judul rencana minimal 3 karakter.");
      return;
    }
    const fundNum = Number(editFund);
    if (editFund.trim() === "" || !Number.isFinite(fundNum) || fundNum < 0) {
      setErrorMsg("Dana terkumpul harus berupa angka 0 atau lebih.");
      return;
    }
    const durNum = Number(editDurationMonths);
    if (!Number.isInteger(durNum) || durNum < 1 || durNum > 120) {
      setErrorMsg("Kurun waktu menabung harus antara 1 sampai 120 bulan.");
      return;
    }
    const targetNum =
      editScheme === "CASH" ? plan.evOtrPriceIdr : Number(editTargetAmount);
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setErrorMsg("Nominal target dana harus lebih besar dari Rp 0.");
      return;
    }

    setSavingEditId(plan.id);
    try {
      const res = await apiFetch<{ data: EvPurchasePlanItem }>(
        `/ev-plans/${encodeURIComponent(plan.id)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            planTitle: editTitle.trim(),
            purchaseScheme: editScheme,
            dpPercent: editScheme === "DP" ? editDpPercent : undefined,
            targetAmountIdr: Math.round(targetNum),
            durationMonths: durNum,
            savedFundIdr: fundNum,
            notes: editNotes.trim(),
          }),
        }
      );

      setPlans((prev) => prev.map((p) => (p.id === plan.id ? res.data : p)));
      setEditingId(null);
      setSuccessMsg(`Rencana "${res.data.planTitle}" berhasil diperbarui.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal memperbarui rencana pembelian EV."
      );
    } finally {
      setSavingEditId(null);
    }
  };

  const handleDeletePlan = async (plan: EvPurchasePlanItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(plan.id);
    try {
      await apiFetch(`/ev-plans/${encodeURIComponent(plan.id)}`, {
        method: "DELETE",
      });
      setPlans((prev) => prev.filter((p) => p.id !== plan.id));
      if (editingId === plan.id) {
        setEditingId(null);
      }
      setSuccessMsg(`Rencana "${plan.planTitle}" berhasil dihapus.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Gagal menghapus rencana pembelian EV."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 sm:px-6">
        {/* Header Halaman & Ringkasan KPI Simetris */}
        <div className="w-full space-y-4">
          <div className="w-full">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              PERENCANAAN TRANSISI EV
            </span>
            <h1 className="mt-1 font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Manajemen Rencana &amp; Target Pembelian EV
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Atur target tabungan DP atau beli cash, tentukan kurun waktu menabung, dan catat
              setoran dana secara berkala.
            </p>
          </div>

          {isAuthenticated && (
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Rencana
                </p>
                <p className="num mt-1 font-heading text-xl font-extrabold text-slate-900">
                  {plans.length} Unit
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Dana Terkumpul
                </p>
                <p className="num mt-1 font-heading text-xl font-extrabold text-[#2563EB]">
                  {formatRupiah(totalSavedAllPlans)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Target Tercapai
                </p>
                <p className="num mt-1 font-heading text-xl font-extrabold text-emerald-600">
                  {achievedCount} Rencana
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Auth Loading State */}
        {authLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-[#2563EB] border-t-transparent" />
            <p className="mt-3 text-xs font-semibold text-slate-500">
              Memeriksa status masuk Anda...
            </p>
          </div>
        ) : !isAuthenticated ? (
          /* Guest Gate CTA */
          <div className="mx-auto max-w-[680px] rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs sm:px-10">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EEF5FF] text-[#2563EB]">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 className="mt-4 font-heading text-xl font-extrabold text-slate-900">
              Masuk untuk Mengelola Rencana Pembelian EV Anda
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
              Simpan target kendaraan listrik favorit dari katalog MobilitiQ, pilih skema Tabungan
              DP atau Beli Cash, dan pantau progres tabungan Anda secara real-time.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login?redirect=%2Frencana-ev"
                data-testid="ev-plan-login-cta"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#2563EB] px-6 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                Masuk untuk Kelola Rencana EV
              </Link>
              <Link
                href="/katalog"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Lihat Katalog EV
              </Link>
            </div>
          </div>
        ) : (
          /* Authenticated CRUD View */
          <div className="space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
              >
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div
                role="status"
                className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700"
              >
                {successMsg}
              </div>
            )}

            <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Kolom Kiri: Form Tambah Rencana Baru (CREATE) */}
              <form
                onSubmit={handleCreatePlan}
                className="h-fit w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5"
                noValidate
              >
                <h2 className="font-heading text-base font-extrabold text-slate-900">
                  Tambah Rencana Baru
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pilih unit EV, skema DP atau Cash, dan kurun waktu menabung Anda.
                </p>

                {isFormLocked && (
                  <div
                    data-testid="ev-plan-locked-notice"
                    className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900"
                  >
                    <svg
                      className="mt-0.5 shrink-0 text-amber-600"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <p className="font-semibold leading-relaxed">
                      Anda masih memiliki rencana tabungan aktif. Selesaikan target saat ini dan
                      klik &apos;Sudah Tercapai&apos; untuk menambah rencana kendaraan baru.
                    </p>
                  </div>
                )}

                <fieldset
                  disabled={isFormLocked || submitting}
                  className="mt-4 space-y-4 disabled:opacity-60"
                >
                  {/* Judul Rencana */}
                  <div>
                    <label
                      htmlFor="ev-plan-title-input"
                      className="mb-1.5 block text-xs font-bold text-slate-800"
                    >
                      Judul Rencana
                    </label>
                    <input
                      id="ev-plan-title-input"
                      data-testid="ev-plan-title-input"
                      type="text"
                      maxLength={120}
                      value={planTitle}
                      onChange={(e) => setPlanTitle(e.target.value)}
                      placeholder="Contoh: Tabungan DP Polytron Fox-R"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  {/* Dropdown Unit EV */}
                  <div>
                    <label
                      htmlFor="ev-plan-model-select"
                      className="mb-1.5 block text-xs font-bold text-slate-800"
                    >
                      Unit EV Target
                    </label>
                    <select
                      id="ev-plan-model-select"
                      data-testid="ev-plan-model-select"
                      value={evModelId}
                      onChange={(e) => setEvModelId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    >
                      {evModels.length === 0 ? (
                        <option value="">Memuat katalog EV...</option>
                      ) : (
                        evModels.map((model) => (
                          <option key={model.id} value={model.id}>
                            {model.brand} {model.modelName} ({model.category}) —{" "}
                            {formatRupiah(model.otrPriceIdr)}
                          </option>
                        ))
                      )}
                    </select>
                    {selectedModel && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        OTR:{" "}
                        <strong className="text-slate-700">
                          {formatRupiah(selectedModel.otrPriceIdr)}
                        </strong>{" "}
                        · {selectedModel.wltpRangeKm} km · {selectedModel.batteryKwh} kWh
                      </p>
                    )}
                  </div>

                  {/* Skema Pembelian: Tabungan DP vs Beli Cash */}
                  <div>
                    <label
                      htmlFor="ev-plan-scheme-select"
                      className="mb-1.5 block text-xs font-bold text-slate-800"
                    >
                      Skema Pembelian
                    </label>
                    <select
                      id="ev-plan-scheme-select"
                      data-testid="ev-plan-scheme-select"
                      value={purchaseScheme}
                      onChange={(e) => setPurchaseScheme(e.target.value as EvPurchaseScheme)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="DP">Tabungan DP</option>
                      <option value="CASH">Beli Cash</option>
                    </select>
                  </div>

                  {/* Opsi Persentase DP & Target Nominal DP jika memilih Tabungan DP */}
                  {purchaseScheme === "DP" ? (
                    <div className="rounded-xl border border-blue-100 bg-[#EEF5FF]/40 p-3.5 space-y-3">
                      <div>
                        <p className="text-[11px] font-bold text-slate-700">
                          Pilih Persentase DP Cepat
                        </p>
                        <div className="mt-1.5 flex gap-2">
                          {DP_PERCENT_PRESETS.map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setDpPercent(pct)}
                              className={`flex-1 rounded-lg border py-1.5 text-xs font-bold transition ${
                                dpPercent === pct
                                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                              }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="ev-plan-target-amount-input"
                          className="mb-1 block text-[11px] font-bold text-slate-700"
                        >
                          Nominal Target DP (Rp)
                        </label>
                        <input
                          id="ev-plan-target-amount-input"
                          data-testid="ev-plan-target-amount-input"
                          type="number"
                          min="100000"
                          step="100000"
                          value={customTargetAmount}
                          onChange={(e) => setCustomTargetAmount(e.target.value)}
                          className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none"
                        />
                        <p className="mt-1 text-[10px] text-slate-500">
                          Terisi otomatis dari {dpPercent}% OTR, dapat disesuaikan manual.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-600">
                      Target Dana Beli Cash otomatis mengikuti Harga OTR:{" "}
                      <strong className="num text-slate-900">
                        {formatRupiah(previewTargetAmountIdr)}
                      </strong>
                    </div>
                  )}

                  {/* Kurun Waktu Menabung (Bulan) + Pratinjau Estimasi Nabung/Bulan */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="ev-plan-duration-input"
                        className="text-xs font-bold text-slate-800"
                      >
                        Kurun Waktu Menabung (Bulan)
                      </label>
                      <span className="text-[11px] font-semibold text-[#2563EB]">
                        Target: {formatTargetMonthLabel(previewTargetMonth)}
                      </span>
                    </div>
                    <input
                      id="ev-plan-duration-input"
                      data-testid="ev-plan-duration-input"
                      type="number"
                      min="1"
                      max="120"
                      step="1"
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(e.target.value)}
                      placeholder="Contoh: 12"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {DURATION_MONTH_PRESETS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDurationMonths(String(m))}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            Number(durationMonths) === m
                              ? "border-[#2563EB] bg-[#EEF5FF] text-[#2563EB]"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {m} bln
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dana Terkumpul Saat Ini */}
                  <div>
                    <label
                      htmlFor="ev-plan-fund-input"
                      className="mb-1.5 block text-xs font-bold text-slate-800"
                    >
                      Dana Terkumpul Saat Ini (Rp)
                    </label>
                    <input
                      id="ev-plan-fund-input"
                      data-testid="ev-plan-fund-input"
                      type="number"
                      min="0"
                      step="50000"
                      value={savedFundIdr}
                      onChange={(e) => setSavedFundIdr(e.target.value)}
                      placeholder="0"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  {/* Pratinjau Langsung Target Nabung / Bulan */}
                  {selectedModel && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-800">
                          Estimasi Nabung / Bulan
                        </span>
                        <span className="num font-heading text-sm font-extrabold text-emerald-700">
                          {formatRupiah(previewMonthlySavingIdr)}/bln
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-emerald-700/90">
                        Untuk sisa {formatRupiah(previewRemainingIdr)} selama {previewDurationNum}{" "}
                        bulan (target {formatTargetMonthLabel(previewTargetMonth)}).
                      </p>
                    </div>
                  )}

                  {/* Catatan */}
                  <div>
                    <label
                      htmlFor="ev-plan-notes-input"
                      className="mb-1.5 block text-xs font-bold text-slate-800"
                    >
                      Catatan (Opsional)
                    </label>
                    <textarea
                      id="ev-plan-notes-input"
                      data-testid="ev-plan-notes-input"
                      rows={2}
                      maxLength={1000}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Contoh: Sisihkan dari bonus bulanan dan cek promo subsidi."
                      className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    data-testid="ev-plan-submit"
                    disabled={isFormLocked || submitting}
                    className="h-10 w-full rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting
                      ? "Menyimpan Rencana..."
                      : isFormLocked
                      ? "Selesaikan Rencana Aktif Terlebih Dahulu"
                      : "Simpan Rencana EV"}
                  </button>
                </fieldset>
              </form>

              {/* Kolom Kanan: Rencana Aktif & Riwayat Tabungan */}
              <div className="min-w-0 w-full space-y-6 lg:col-span-7">
                {/* Bagian Rencana Aktif */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-extrabold text-slate-900">
                      Rencana Tabungan Aktif
                    </h2>
                    <span className="text-xs font-semibold text-slate-400">
                      {activePlans.length > 0 ? `${activePlans.length} aktif` : "Belum ada rencana aktif"}
                    </span>
                  </div>

                  {loadingPlans ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
                      <p className="text-xs font-semibold text-slate-500">
                        Memuat rencana pembelian EV...
                      </p>
                    </div>
                  ) : (
                    <div data-testid="ev-plan-list" className="space-y-4">
                      {activePlans.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-xs">
                          <p className="font-heading text-sm font-extrabold text-slate-900">
                            Belum Ada Rencana Tabungan Aktif
                          </p>
                          <p className="mx-auto mt-1.5 max-w-sm text-xs text-slate-500">
                            Isi formulir di sebelah kiri untuk memilih skema Tabungan DP atau Beli
                            Cash, lalu pantau setoran tabungan Anda di sini.
                          </p>
                        </div>
                      ) : (
                        activePlans.map((plan) => {
                        const isEditing = editingId === plan.id;
                        const isSavingEdit = savingEditId === plan.id;
                        const isDeleting = deletingId === plan.id;
                        const isDepositing = depositingId === plan.id;
                        const isTargetAchieved = isPlanTargetAchieved(plan);
                        const visualBarWidth =
                          plan.savedFundIdr > 0
                            ? Math.max(2, plan.fundingProgressPercent)
                            : 0;

                        return (
                          <article
                            key={plan.id}
                            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
                          >
                            {isEditing ? (
                              /* Form Edit Inline (UPDATE) */
                              <form
                                onSubmit={(e) => void handleSaveEdit(e, plan)}
                                className="space-y-3.5"
                                noValidate
                              >
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                  <div>
                                    <p className="text-xs font-extrabold text-slate-900">
                                      Edit Rencana Pembelian
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {plan.evBrand} {plan.evModelName} · OTR{" "}
                                      {formatRupiah(plan.evOtrPriceIdr)}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                                  >
                                    Batal
                                  </button>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                  <div className="sm:col-span-2">
                                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                      Judul Rencana
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={120}
                                      value={editTitle}
                                      onChange={(e) => setEditTitle(e.target.value)}
                                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                    />
                                  </div>

                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                      Skema Pembelian
                                    </label>
                                    <select
                                      value={editScheme}
                                      onChange={(e) => {
                                        const next = e.target.value as EvPurchaseScheme;
                                        setEditScheme(next);
                                        if (next === "CASH") {
                                          setEditTargetAmount(String(plan.evOtrPriceIdr));
                                        } else {
                                          setEditTargetAmount(
                                            String(
                                              Math.round(
                                                plan.evOtrPriceIdr * (editDpPercent / 100)
                                              )
                                            )
                                          );
                                        }
                                      }}
                                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                    >
                                      <option value="DP">Tabungan DP</option>
                                      <option value="CASH">Beli Cash</option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                      Kurun Waktu (Bulan)
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="120"
                                      value={editDurationMonths}
                                      onChange={(e) => setEditDurationMonths(e.target.value)}
                                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                    />
                                  </div>

                                  {editScheme === "DP" && (
                                    <>
                                      <div>
                                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                          Persentase DP (%)
                                        </label>
                                        <div className="flex gap-1.5">
                                          {DP_PERCENT_PRESETS.map((pct) => (
                                            <button
                                              key={pct}
                                              type="button"
                                              onClick={() => {
                                                setEditDpPercent(pct);
                                                setEditTargetAmount(
                                                  String(
                                                    Math.round(
                                                      plan.evOtrPriceIdr * (pct / 100)
                                                    )
                                                  )
                                                );
                                              }}
                                              className={`flex-1 rounded-lg border py-1.5 text-[11px] font-bold ${
                                                editDpPercent === pct
                                                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                                                  : "border-slate-200 bg-slate-50 text-slate-700"
                                              }`}
                                            >
                                              {pct}%
                                            </button>
                                          ))}
                                        </div>
                                      </div>

                                      <div>
                                        <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                          Target Nominal DP (Rp)
                                        </label>
                                        <input
                                          type="number"
                                          min="100000"
                                          step="100000"
                                          value={editTargetAmount}
                                          onChange={(e) => setEditTargetAmount(e.target.value)}
                                          className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                        />
                                      </div>
                                    </>
                                  )}

                                  <div className="sm:col-span-2">
                                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                      Dana Terkumpul (Rp)
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="50000"
                                      value={editFund}
                                      onChange={(e) => setEditFund(e.target.value)}
                                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                    />
                                  </div>

                                  <div className="sm:col-span-2">
                                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                                      Catatan
                                    </label>
                                    <textarea
                                      rows={2}
                                      maxLength={1000}
                                      value={editNotes}
                                      onChange={(e) => setEditNotes(e.target.value)}
                                      className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="submit"
                                    data-testid={`ev-plan-save-edit-${plan.id}`}
                                    disabled={isSavingEdit}
                                    className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
                                  >
                                    {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                                  </button>
                                </div>
                              </form>
                            ) : (
                              /* Tampilan Kartu Rencana (READ + DEPOSIT CEPAT) */
                              <div className="space-y-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h3 className="font-heading text-base font-extrabold text-slate-900">
                                        {plan.planTitle}
                                      </h3>
                                      <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                                        {getSchemeBadgeLabel(plan)}
                                      </span>
                                      {isTargetAchieved ? (
                                        <span
                                          data-testid={`ev-plan-achieved-badge-${plan.id}`}
                                          className="inline-flex rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                                        >
                                          Target Tercapai
                                        </span>
                                      ) : (
                                        <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                          Dalam Proses Menabung
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1 text-xs font-semibold text-[#2563EB]">
                                      {plan.evBrand} {plan.evModelName}
                                      <span className="ml-2 font-normal text-slate-500">
                                        · Kurun {plan.durationMonths} bulan (Target{" "}
                                        {formatTargetMonthLabel(plan.targetPurchaseMonth)})
                                      </span>
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      data-testid={`ev-plan-edit-${plan.id}`}
                                      onClick={() => handleStartEdit(plan)}
                                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`ev-plan-delete-${plan.id}`}
                                      disabled={isDeleting}
                                      onClick={() => void handleDeletePlan(plan)}
                                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                                    >
                                      {isDeleting ? "Menghapus..." : "Hapus"}
                                    </button>
                                  </div>
                                </div>

                                {/* 4 Metrik Utama */}
                                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                  <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                                    <p className="text-[11px] text-slate-500">Target Dana</p>
                                    <p className="num mt-0.5 text-sm font-extrabold text-slate-900">
                                      {formatRupiah(plan.targetAmountIdr)}
                                    </p>
                                    {plan.purchaseScheme === "DP" && (
                                      <p className="mt-0.5 text-[10px] text-slate-400">
                                        OTR {formatRupiah(plan.evOtrPriceIdr)}
                                      </p>
                                    )}
                                  </div>
                                  <div className="rounded-xl border border-blue-100 bg-[#EEF5FF]/50 p-3">
                                    <p className="text-[11px] text-[#2563EB]">Dana Terkumpul</p>
                                    <p className="num mt-0.5 text-sm font-extrabold text-[#2563EB]">
                                      {formatRupiah(plan.savedFundIdr)}
                                    </p>
                                  </div>
                                  <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                                    <p className="text-[11px] text-slate-500">Sisa Kekurangan</p>
                                    <p className="num mt-0.5 text-sm font-extrabold text-slate-900">
                                      {formatRupiah(plan.remainingBudgetIdr)}
                                    </p>
                                  </div>
                                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
                                    <p className="text-[11px] text-emerald-700">
                                      Nabung / Bulan
                                    </p>
                                    <p className="num mt-0.5 text-sm font-extrabold text-emerald-700">
                                      {formatRupiah(plan.recommendedMonthlySavingIdr)}
                                    </p>
                                  </div>
                                </div>

                                {/* Progress Bar Persentase Desimal (Akurat 2 desimal + lebar visual min 2% saat > 0) */}
                                <div>
                                  <div className="mb-1.5 flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-600">
                                      Progres Tabungan
                                    </span>
                                    <span className="num font-extrabold text-[#2563EB]">
                                      {formatNumberId(plan.fundingProgressPercent, 2)}%
                                    </span>
                                  </div>
                                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      role="progressbar"
                                      aria-valuenow={plan.fundingProgressPercent}
                                      aria-valuemin={0}
                                      aria-valuemax={100}
                                      style={{ width: `${visualBarWidth}%` }}
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        plan.fundingProgressPercent >= 100
                                          ? "bg-emerald-500"
                                          : "bg-[#2563EB]"
                                      }`}
                                    />
                                  </div>
                                </div>

                                {/* Banner Ucapan & Tombol Konfirmasi "Sudah Tercapai" saat Target 100% */}
                                {isTargetAchieved ? (
                                  <div
                                    data-testid={`ev-plan-achieved-banner-${plan.id}`}
                                    className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-emerald-900"
                                  >
                                    <div className="flex items-start gap-2.5">
                                      <svg
                                        className="mt-0.5 shrink-0 text-emerald-600"
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                      >
                                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                        <polyline points="22 4 12 14.01 9 11.01" />
                                      </svg>
                                      <p className="text-xs font-bold leading-relaxed">
                                        Target dana 100% terpenuhi! Segera jemput kendaraan
                                        impianmu di showroom terdekat.
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2.5">
                                      <button
                                        type="button"
                                        data-testid="ev-plan-complete-btn"
                                        disabled={completingId === plan.id}
                                        onClick={() => void handleCompletePlan(plan)}
                                        className="inline-flex h-9 items-center justify-center rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
                                      >
                                        {completingId === plan.id
                                          ? "Menyelesaikan..."
                                          : "Sudah Tercapai"}
                                      </button>
                                      <Link
                                        href="/fasilitas/peta"
                                        className="inline-flex h-9 items-center justify-center rounded-xl border border-emerald-300 bg-white px-3.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                                      >
                                        Lihat Showroom Terdekat →
                                      </Link>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                                    <p className="text-[11px] font-bold text-slate-700">
                                      Tambah Tabungan Cepat
                                    </p>
                                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                                      <input
                                        type="number"
                                        min="1000"
                                        step="10000"
                                        data-testid={`ev-plan-deposit-input-${plan.id}`}
                                        value={depositInputs[plan.id] || ""}
                                        onChange={(e) =>
                                          setDepositInputs((prev) => ({
                                            ...prev,
                                            [plan.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Nominal setoran (misal: 500000)"
                                        aria-label={`Nominal setoran untuk ${plan.planTitle}`}
                                        className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        data-testid={`ev-plan-deposit-btn-${plan.id}`}
                                        disabled={isDepositing}
                                        onClick={() => void handleQuickDeposit(plan)}
                                        className="h-9 shrink-0 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
                                      >
                                        {isDepositing ? "Menyimpan..." : "+ Tambah Uang"}
                                      </button>
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                      {QUICK_DEPOSIT_AMOUNTS.map((chip) => (
                                        <button
                                          key={chip.value}
                                          type="button"
                                          disabled={isDepositing}
                                          onClick={() =>
                                            setDepositInputs((prev) => ({
                                              ...prev,
                                              [plan.id]: String(chip.value),
                                            }))
                                          }
                                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 disabled:opacity-50"
                                        >
                                          {chip.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {plan.notes && (
                                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                                    <span className="font-bold text-slate-700">Catatan: </span>
                                    {plan.notes}
                                  </div>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                    </div>
                  )}
                </div>

                {/* Bagian Riwayat Tabungan (Rencana yang sudah dikonfirmasi "Sudah Tercapai") */}
                <section
                  data-testid="ev-plan-history-section"
                  className="space-y-3 border-t border-slate-200 pt-5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-heading text-base font-extrabold text-slate-900">
                        Riwayat Tabungan
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Daftar rencana pembelian kendaraan listrik yang telah berhasil dicapai.
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {completedPlans.length} tercapai
                    </span>
                  </div>

                  {completedPlans.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/80 px-5 py-7 text-center">
                      <p className="text-xs font-semibold text-slate-500">
                        Belum ada riwayat tabungan yang selesai.
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Setelah dana mencapai 100% dan Anda menekan tombol{" "}
                        <strong>Sudah Tercapai</strong>, rencana akan tampil di sini.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {completedPlans.map((plan) => {
                        const isDeleting = deletingId === plan.id;
                        return (
                          <article
                            key={plan.id}
                            className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-2xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-heading text-sm font-extrabold text-slate-900">
                                    {plan.planTitle}
                                  </h3>
                                  <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                    Sudah Tercapai
                                  </span>
                                  <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                                    {getSchemeBadgeLabel(plan)}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs font-semibold text-[#2563EB]">
                                  {plan.evBrand} {plan.evModelName}
                                  <span className="ml-2 font-normal text-slate-500">
                                    · Selesai {formatCompletedDate(plan.completedAt || plan.updatedAt)}
                                  </span>
                                </p>
                              </div>

                              <button
                                type="button"
                                data-testid={`ev-plan-delete-${plan.id}`}
                                disabled={isDeleting}
                                onClick={() => void handleDeletePlan(plan)}
                                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                              >
                                {isDeleting ? "Menghapus..." : "Hapus"}
                              </button>
                            </div>

                            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-2">
                                <p className="text-[10px] font-semibold text-emerald-700">
                                  Total Dana Terkumpul
                                </p>
                                <p className="num mt-0.5 text-sm font-extrabold text-emerald-800">
                                  {formatRupiah(plan.savedFundIdr)}
                                </p>
                              </div>
                              <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2">
                                <p className="text-[10px] font-semibold text-slate-500">
                                  Target Dana ({plan.durationMonths} bln)
                                </p>
                                <p className="num mt-0.5 text-sm font-extrabold text-slate-900">
                                  {formatRupiah(plan.targetAmountIdr)}
                                </p>
                              </div>
                            </div>

                            {plan.notes && (
                              <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                                <strong className="text-slate-700">Catatan:</strong> {plan.notes}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
