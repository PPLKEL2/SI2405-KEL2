"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { saveSimulationSnapshot } from "@/lib/simulation-store";
import { useAuth } from "@/lib/auth-context";
import {
  calculateConsultationRecommendation,
  createInitialPathState,
  FALLBACK_EV_MODELS,
  FALLBACK_ICE_PRESETS,
  getStepsForPath,
} from "./consultationData";
import { ConsultationResults } from "./ConsultationResults";
import type {
  ConsultationPath,
  EvCatalogItem,
  IcePresetItem,
  PersistedConsultationSession,
} from "./types";

const STORAGE_KEY = "mobilitiq_konsultasi_session_v1";

function createDefaultSession(): PersistedConsultationSession {
  return {
    activePath: "jalur-b",
    paths: {
      "jalur-a": createInitialPathState("jalur-a"),
      "jalur-b": createInitialPathState("jalur-b"),
    },
    updatedAt: new Date().toISOString(),
  };
}

function loadSavedSession(): PersistedConsultationSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedConsultationSession;
    if (
      parsed &&
      (parsed.activePath === "jalur-a" || parsed.activePath === "jalur-b") &&
      parsed.paths?.["jalur-a"] &&
      parsed.paths?.["jalur-b"]
    ) {
      return parsed;
    }
  } catch {
    // Ignore malformed storage
  }
  return null;
}

function saveSession(session: PersistedConsultationSession): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(session);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    window.sessionStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
}

export function ConsultationClient() {
  const { user } = useAuth();
  const [session, setSession] = useState<PersistedConsultationSession>(createDefaultSession);
  const [hydrated, setHydrated] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  const [evCatalog, setEvCatalog] = useState<EvCatalogItem[]>(FALLBACK_EV_MODELS);
  const [icePresets, setIcePresets] = useState<IcePresetItem[]>(FALLBACK_ICE_PRESETS);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted consultation progress & optional URL path parameter
  useEffect(() => {
    const saved = loadSavedSession();
    const params = new URLSearchParams(window.location.search);
    const jalurParam = params.get("jalur");

    if (saved) {
      const nextActive: ConsultationPath =
        jalurParam === "a"
          ? "jalur-a"
          : jalurParam === "b"
          ? "jalur-b"
          : saved.activePath;
      setSession({ ...saved, activePath: nextActive });
    } else if (jalurParam === "a") {
      setSession((prev) => ({ ...prev, activePath: "jalur-a" }));
    }
    setHydrated(true);
  }, []);

  // Save session whenever it changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveSession(session);
  }, [session, hydrated]);

  // Read-only fetch of active EV catalog & ICE presets from backend
  useEffect(() => {
    apiFetch<{ data: EvCatalogItem[] }>("/ev-models?activeOnly=true")
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setEvCatalog(res.data);
        }
      })
      .catch(() => {});

    apiFetch<{ data: { icePresets?: IcePresetItem[] } }>("/reference/bootstrap")
      .then((res) => {
        if (Array.isArray(res.data?.icePresets) && res.data.icePresets.length > 0) {
          setIcePresets(res.data.icePresets);
        }
      })
      .catch(() => {});
  }, []);

  const activePath = session.activePath;
  const pathState = session.paths[activePath];
  const steps = getStepsForPath(activePath);
  const currentStep = !pathState.completed ? steps[pathState.stepIndex] : null;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [pathState.messages.length, pathState.completed]);

  const switchPath = (nextPath: ConsultationPath) => {
    if (nextPath === activePath) return;
    setManualInput("");
    setManualError(null);
    setSession((prev) => ({
      ...prev,
      activePath: nextPath,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSelectAnswer = (displayLabel: string, rawValue: string) => {
    if (!currentStep) return;
    setManualError(null);

    const parsedPatch = currentStep.parseAnswer(rawValue, pathState.answers);
    const nextAnswers = { ...pathState.answers, ...parsedPatch };
    const nextStepIndex = pathState.stepIndex + 1;
    const isNowComplete = nextStepIndex >= steps.length;

    const userMsg = {
      id: `${activePath}-user-${pathState.stepIndex + 1}-${Date.now()}`,
      sender: "user" as const,
      text: displayLabel,
      stepNumber: currentStep.stepNumber,
    };

    const nextMessages = [...pathState.messages, userMsg];
    if (!isNowComplete) {
      const nextStep = steps[nextStepIndex];
      nextMessages.push({
        id: `${activePath}-bot-${nextStep.stepNumber}-${Date.now()}`,
        sender: "bot" as const,
        text: nextStep.question,
        stepNumber: nextStep.stepNumber,
      });
    } else {
      nextMessages.push({
        id: `${activePath}-bot-done-${Date.now()}`,
        sender: "bot" as const,
        text: "Terima kasih! Profil perjalanan dan anggaran Anda sudah lengkap. Berikut hasil simulasi dan rekomendasi kendaraan listrik yang paling sesuai untuk Anda.",
      });
    }

    setManualInput("");
    setSession((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      paths: {
        ...prev.paths,
        [activePath]: {
          stepIndex: nextStepIndex,
          completed: isNowComplete,
          messages: nextMessages,
          answers: nextAnswers,
        },
      },
    }));
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStep) return;
    const trimmed = manualInput.trim();
    if (!trimmed) {
      setManualError("Silakan pilih salah satu jawaban atau ketik jawaban Anda.");
      return;
    }
    if (currentStep.manualInputType === "number") {
      const num = Number(trimmed.replace(/[^\d.,]/g, "").replace(",", "."));
      if (!Number.isFinite(num) || num <= 0) {
        setManualError("Masukkan angka positif yang valid.");
        return;
      }
    }
    const unitSuffix = currentStep.manualInputUnit ? ` ${currentStep.manualInputUnit}` : "";
    handleSelectAnswer(`${trimmed}${unitSuffix}`, trimmed);
  };

  const handlePreviousStep = () => {
    if (pathState.stepIndex <= 0 && !pathState.completed) return;
    setManualInput("");
    setManualError(null);

    const targetStepIndex = Math.max(0, pathState.stepIndex - 1);
    const targetStepNumber = steps[targetStepIndex].stepNumber;

    // Keep bot/user messages only up to the bot question of targetStepIndex
    const cutoffIdx = pathState.messages.findIndex(
      (m) => m.sender === "bot" && m.stepNumber === targetStepNumber
    );
    const trimmedMessages =
      cutoffIdx >= 0
        ? pathState.messages.slice(0, cutoffIdx + 1)
        : createInitialPathState(activePath).messages;

    const updatedAnswers = { ...pathState.answers };
    delete updatedAnswers[steps[targetStepIndex].key];

    setSession((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      paths: {
        ...prev.paths,
        [activePath]: {
          stepIndex: targetStepIndex,
          completed: false,
          messages: trimmedMessages,
          answers: updatedAnswers,
        },
      },
    }));
  };

  const handleResetActivePath = () => {
    setManualInput("");
    setManualError(null);
    setSession((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      paths: {
        ...prev.paths,
        [activePath]: createInitialPathState(activePath),
      },
    }));
  };

  const simulation = useMemo(() => {
    if (!pathState.completed) return null;
    return calculateConsultationRecommendation(
      activePath,
      pathState.answers,
      evCatalog,
      icePresets
    );
  }, [pathState.completed, activePath, pathState.answers, evCatalog, icePresets]);

  useEffect(() => {
    if (!simulation) return;
    saveSimulationSnapshot({
      module: "consultation",
      scenarioName: `Konsultasi EV (${activePath === "jalur-b" ? "Evaluasi Kendaraan Lama" : "Pembelian EV Baru"}): ${simulation.recommendedEv.brand} ${simulation.recommendedEv.modelName}`,
      vehicleSummary: {
        iceName: simulation.comparableIceLabel,
        evName: `${simulation.recommendedEv.brand} ${simulation.recommendedEv.modelName}`,
        category: simulation.category,
      },
      inputs: {
        path: activePath,
        ...pathState.answers,
      },
      result: simulation as unknown as Record<string, unknown>,
    });
  }, [simulation, activePath, pathState.answers]);

  const currentStepDisplay = pathState.completed
    ? steps.length
    : pathState.stepIndex + 1;
  const progressPercent = Math.round((currentStepDisplay / steps.length) * 100);

  const sessionTitle =
    activePath === "jalur-b"
      ? "Konsultasi Evaluasi Kendaraan Lama"
      : "Konsultasi Pembelian Kendaraan Baru";

  return (
    <div
      data-testid="konsultasi-page"
      className="min-h-[calc(100vh-140px)] bg-[#F8FAFC] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
    >
      <div className="mx-auto max-w-[960px] space-y-6">
        {/* Top Row: ← Kembali (kiri) + Tab Switcher 2 Jalur (tengah) + Reset (kanan) */}
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <Link
            href="/"
            data-testid="konsultasi-back-link"
            className="inline-flex items-center gap-1.5 self-start text-xs font-semibold text-slate-600 transition hover:text-[#2563EB] sm:self-auto"
          >
            <span aria-hidden="true">←</span>
            <span>Kembali</span>
          </Link>

          {/* Pill Tab Switcher */}
          <div
            role="tablist"
            aria-label="Pilih jalur konsultasi"
            className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePath === "jalur-a"}
              data-testid="konsultasi-tab-jalur-a"
              onClick={() => switchPath("jalur-a")}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activePath === "jalur-a"
                  ? "bg-white text-[#2563EB] shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Jalur A - Kendaraan Baru
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activePath === "jalur-b"}
              data-testid="konsultasi-tab-jalur-b"
              onClick={() => switchPath("jalur-b")}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activePath === "jalur-b"
                  ? "bg-white text-[#2563EB] shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Jalur B - Evaluasi Lama
            </button>
          </div>

          <button
            type="button"
            data-testid="konsultasi-reset-session"
            onClick={handleResetActivePath}
            className="self-end text-xs font-semibold text-slate-500 transition hover:text-[#2563EB] sm:self-auto"
          >
            Ulangi Sesi
          </button>
        </div>

        {/* Header Sesi & Progress Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1
              data-testid="konsultasi-session-title"
              className="font-heading text-sm font-extrabold text-slate-900 sm:text-base"
            >
              {sessionTitle}
            </h1>
            <span
              data-testid="konsultasi-step-indicator"
              className="text-xs font-semibold text-slate-500"
            >
              {pathState.completed
                ? `Selesai (${steps.length} dari ${steps.length})`
                : `Langkah ${currentStepDisplay} dari ${steps.length}`}
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              data-testid="konsultasi-progress-bar"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{ width: `${progressPercent}%` }}
              className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
            />
          </div>
        </div>

        {/* Area Percakapan Chatbot */}
        <div
          data-testid="konsultasi-chat-area"
          className="space-y-4 rounded-2xl border border-slate-200/70 bg-white/70 p-4 sm:p-6 min-h-[260px]"
        >
          {pathState.messages.map((msg) =>
            msg.sender === "bot" ? (
              <div
                key={msg.id}
                data-testid="konsultasi-message-bot"
                className="flex items-start gap-3"
              >
                {/* Avatar Robot MobilitiQ */}
                <div
                  aria-hidden="true"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white shadow-xs"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="10" rx="2" />
                    <circle cx="12" cy="5" r="2" />
                    <path d="M12 7v4" />
                    <line x1="8" y1="16" x2="8" y2="16" />
                    <line x1="16" y1="16" x2="16" y2="16" />
                  </svg>
                </div>

                <div className="max-w-xl rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs leading-relaxed text-slate-800 shadow-2xs sm:px-5 sm:py-3.5 sm:text-sm">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div
                key={msg.id}
                data-testid="konsultasi-message-user"
                className="flex justify-end"
              >
                <div className="max-w-md rounded-2xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-xs sm:px-5 sm:py-3 sm:text-sm">
                  {msg.text}
                </div>
              </div>
            )
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Area Quick-Reply Pills (saat pertanyaan masih berlangsung) */}
        {!pathState.completed && currentStep && (
          <div
            data-testid="konsultasi-answers-panel"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                PILIH JAWABAN
              </span>
              {pathState.stepIndex > 0 && (
                <button
                  type="button"
                  data-testid="konsultasi-prev-step"
                  onClick={handlePreviousStep}
                  className="text-xs font-semibold text-slate-500 transition hover:text-[#2563EB]"
                >
                  ← Langkah Sebelumnya
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              {currentStep.options(pathState.answers).map((opt, idx) => (
                <button
                  key={`${currentStep.stepNumber}-${opt.value}`}
                  type="button"
                  data-testid={`konsultasi-quick-reply-${idx}`}
                  onClick={() => handleSelectAnswer(opt.label, opt.value)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#2563EB] hover:bg-[#EEF5FF] hover:text-[#2563EB] active:scale-[0.98]"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Opsi Input Manual */}
            <form
              onSubmit={handleManualSubmit}
              className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center"
              noValidate
            >
              <div className="flex flex-1 items-center gap-2">
                <input
                  type={currentStep.manualInputType}
                  data-testid="konsultasi-manual-input"
                  value={manualInput}
                  onChange={(e) => {
                    setManualInput(e.target.value);
                    if (manualError) setManualError(null);
                  }}
                  placeholder={currentStep.manualInputPlaceholder}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                {currentStep.manualInputUnit && (
                  <span className="shrink-0 text-[11px] font-medium text-slate-400">
                    {currentStep.manualInputUnit}
                  </span>
                )}
              </div>
              <button
                type="submit"
                data-testid="konsultasi-manual-submit"
                className="h-9 shrink-0 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                Kirim Jawaban
              </button>
            </form>
            {manualError && (
              <p
                data-testid="konsultasi-manual-error"
                className="mt-1.5 text-[11px] font-semibold text-red-600"
              >
                {manualError}
              </p>
            )}
          </div>
        )}

        {/* Hasil Teaser & Analisis Lengkap (setelah 4 langkah selesai) */}
        {pathState.completed && simulation && (
          <ConsultationResults
            simulation={simulation}
            isAuthenticated={Boolean(user)}
            userName={user?.name}
            onRestart={handleResetActivePath}
          />
        )}
      </div>
    </div>
  );
}
