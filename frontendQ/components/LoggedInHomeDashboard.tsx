"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, formatNumberId, type AuthUser } from "@/lib/api";
import {
  loadLocalSimulations,
  MODULE_META,
  type StoredSimulationRecord,
} from "@/lib/simulation-store";

interface QuickToolItem {
  label: string;
  desc: string;
  href: string;
  badge?: string;
}

const QUICK_TOOLS: QuickToolItem[] = [
  { label: "Biaya BBM", desc: "Hitung pengeluaran BBM harian & bulanan", href: "/kalkulator/bbm" },
  { label: "Bandingkan EV", desc: "Komparasi biaya BBM vs listrik", href: "/kalkulator/komparasi-biaya", badge: "Populer" },
  { label: "Charging Rumah", desc: "Cek daya PLN, NEC 80% & durasi cas", href: "/kalkulator/charging-rumah" },
  { label: "Jarak Tempuh", desc: "Cek kecukupan baterai EV untuk trip", href: "/kalkulator/baterai-ev" },
  { label: "Energi EV", desc: "Simulasi kebutuhan kWh & tarif campuran", href: "/kalkulator/energi-ev" },
  { label: "TCO Multi-Tahun", desc: "Total biaya kepemilikan 3–10 tahun", href: "/kalkulator/tco" },
  { label: "Balik Modal", desc: "Estimasi waktu balik modal pindah ke EV", href: "/kalkulator/balik-modal" },
  { label: "Cicilan EV", desc: "Simulasi DP, tenor & cicilan bulanan", href: "/kalkulator/cicilan-ev" },
  { label: "Katalog EV", desc: "40 model motor & mobil listrik RI", href: "/katalog", badge: "40 Unit" },
  { label: "Peta Fasilitas", desc: "Temukan SPKLU, SPBKLU & showroom", href: "/fasilitas/peta" },
  { label: "Konsultasi EV", desc: "Rekomendasi EV sesuai rute & budget", href: "/konsultasi" },
  { label: "Laporan PDF", desc: "Pratinjau & unduh ringkasan simulasi", href: "/laporan" },
];

export function LoggedInHomeDashboard({ user }: { user: AuthUser }) {
  const [simulations, setSimulations] = useState<StoredSimulationRecord[]>([]);
  const [planCount, setPlanCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const local = loadLocalSimulations();
      try {
        const [simRes, planRes] = await Promise.all([
          apiFetch<{ data?: StoredSimulationRecord[] }>("/reports/simulations").catch(() => ({ data: [] })),
          apiFetch<{ data?: unknown[] }>("/ev-plans").catch(() => ({ data: [] })),
        ]);
        if (!active) return;
        const map = new Map<string, StoredSimulationRecord>();
        for (const rec of [...local, ...(simRes.data || [])]) {
          if (rec?.id && !map.has(rec.id)) map.set(rec.id, rec);
        }
        const merged = Array.from(map.values()).sort(
          (a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || "")
        );
        setSimulations(merged);
        setPlanCount(Array.isArray(planRes.data) ? planRes.data.length : 0);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user.id]);

  const roleLabel =
    user.role === "SUPERADMIN"
      ? "Superadmin"
      : user.role === "MITRA"
      ? "Admin Mitra"
      : "Pengguna";

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F8FAFC] pb-24 text-slate-900 md:pb-12">
      <div className="mx-auto max-w-[1280px] space-y-6 px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {/* Header Sapaan Personal */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#EEF5FF] px-3 py-1 text-[11px] font-bold text-[#2563EB]">
                  {roleLabel}
                </span>
                {user.city && (
                  <span className="text-xs font-medium text-slate-500">· {user.city}</span>
                )}
                {user.homePowerVa && (
                  <span className="text-xs font-medium text-slate-500">
                    · Daya Rumah {user.homePowerVa.toLocaleString("id-ID")} VA
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Halo, {user.name}
              </h1>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Pilih kalkulator atau lanjutkan simulasi transisi kendaraan listrikmu.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {user.role === "SUPERADMIN" && (
                <Link
                  href="/admin"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#1E40AF] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
                >
                  Buka Konsol Superadmin →
                </Link>
              )}
              {user.role === "MITRA" && (
                <Link
                  href="/mitra"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#1E40AF] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
                >
                  Buka Dashboard Mitra →
                </Link>
              )}
              <Link
                href="/konsultasi"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
              >
                Mulai Konsultasi EV
              </Link>
              <Link
                href="/rencana-ev"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Rencana EV ({loading ? "..." : formatNumberId(planCount)})
              </Link>
            </div>
          </div>

          {/* 3 Stat Mini */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <Link
              href="/laporan"
              className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3.5 transition hover:border-[#2563EB]"
            >
              <p className="text-[11px] font-medium text-slate-500">Riwayat Simulasi</p>
              <p className="mt-1 num font-heading text-xl font-extrabold text-slate-900">
                {loading ? "..." : formatNumberId(simulations.length)}
              </p>
            </Link>
            <Link
              href="/rencana-ev"
              className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3.5 transition hover:border-[#2563EB]"
            >
              <p className="text-[11px] font-medium text-slate-500">Rencana Pembelian EV</p>
              <p className="mt-1 num font-heading text-xl font-extrabold text-[#2563EB]">
                {loading ? "..." : formatNumberId(planCount)}
              </p>
            </Link>
            <Link
              href="/katalog"
              className="col-span-2 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3.5 transition hover:border-[#2563EB] sm:col-span-1"
            >
              <p className="text-[11px] font-medium text-slate-500">Katalog EV Indonesia</p>
              <p className="mt-1 num font-heading text-xl font-extrabold text-emerald-700">
                40 Model
              </p>
            </Link>
          </div>
        </section>

        {/* Grid Akses Cepat Kalkulator & Layanan */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-base font-extrabold text-slate-900 sm:text-lg">
              Kalkulator &amp; Layanan
            </h2>
            <Link href="/kalkulator/perawatan" className="text-xs font-bold text-[#2563EB] hover:underline">
              Perawatan &amp; Emisi →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {QUICK_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#2563EB] hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-sm font-bold text-slate-900 group-hover:text-[#2563EB]">
                      {tool.label}
                    </h3>
                    {tool.badge && (
                      <span className="shrink-0 rounded-md bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                        {tool.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {tool.desc}
                  </p>
                </div>
                <span className="mt-3 text-[11px] font-bold text-[#2563EB]">Buka →</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Riwayat Simulasi Terbaru */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-extrabold text-slate-900">
                Riwayat Simulasi Terakhir
              </h2>
              <p className="text-xs text-slate-500">
                Tersimpan khusus untuk akun {user.email}
              </p>
            </div>
            <Link
              href="/laporan"
              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#2563EB] transition hover:bg-blue-100"
            >
              Unduh PDF →
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-400">Memuat riwayat simulasi...</p>
            ) : simulations.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs font-medium text-slate-500">
                  Belum ada riwayat simulasi tersimpan.
                </p>
                <Link
                  href="/kalkulator/komparasi-biaya"
                  className="mt-2 inline-block text-xs font-bold text-[#2563EB] hover:underline"
                >
                  Coba Komparasi Biaya BBM vs EV →
                </Link>
              </div>
            ) : (
              simulations.slice(0, 4).map((rec) => {
                const meta = MODULE_META[rec.module];
                return (
                  <Link
                    key={rec.id}
                    href={meta?.href || "/laporan"}
                    className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {meta?.shortLabel || rec.module}
                      </span>
                      <p className="mt-1 truncate text-xs font-bold text-slate-900 sm:text-sm">
                        {rec.scenarioName}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {new Date(rec.createdAt).toLocaleDateString("id-ID")}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default LoggedInHomeDashboard;
