"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, formatNumberId, formatRupiah } from "@/lib/api";

interface EnergyTariffItem {
  id: string;
  code: string;
  name: string;
  category: "PLN_HOME" | "SPKLU" | "BBM";
  pricePerUnit: number;
  unit: string;
  isActive: boolean;
}

interface EnergyTariffHistoryItem {
  id: string;
  tariffCode: string;
  tariffName: string;
  action: string;
  oldPrice: number | null;
  newPrice: number;
  newUnit: string;
  changedBy: string;
  reason: string;
  changedAt: string;
}

interface EvIncentivePolicyItem {
  id: string;
  code: string;
  name: string;
  category: "TAX" | "CUSTOMS" | "INCENTIVE" | "SUBSIDY";
  vehicleType: string;
  valueType: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  isActive: boolean;
}

interface CatalogOrFacilityItem {
  id: string | number;
  isActive?: boolean;
}

const CATEGORY_LABEL: Record<string, string> = {
  PLN_HOME: "PLN Rumah",
  SPKLU: "SPKLU",
  BBM: "BBM",
  TAX: "Pajak",
  CUSTOMS: "Bea Masuk",
  INCENTIVE: "Insentif",
  SUBSIDY: "Subsidi",
};

export default function AdminDashboardPage() {
  const [tariffs, setTariffs] = useState<EnergyTariffItem[]>([]);
  const [histories, setHistories] = useState<EnergyTariffHistoryItem[]>([]);
  const [policies, setPolicies] = useState<EvIncentivePolicyItem[]>([]);
  const [evCount, setEvCount] = useState(0);
  const [facilityCount, setFacilityCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      try {
        const [tariffRes, historyRes, policyRes, evRes, facilityRes] = await Promise.all([
          apiFetch<{ data: EnergyTariffItem[] }>("/admin/energy-tariffs"),
          apiFetch<{ data: EnergyTariffHistoryItem[] }>("/admin/energy-tariffs/histories"),
          apiFetch<{ data: EvIncentivePolicyItem[] }>("/admin/ev-incentives"),
          apiFetch<{ data: CatalogOrFacilityItem[] }>("/ev-models"),
          apiFetch<{ data: CatalogOrFacilityItem[] }>("/facilities"),
        ]);
        if (!active) return;
        setTariffs(tariffRes.data || []);
        setHistories(historyRes.data || []);
        setPolicies(policyRes.data || []);
        setEvCount((evRes.data || []).filter((item) => item.isActive !== false).length);
        setFacilityCount((facilityRes.data || []).length);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Gagal memuat ringkasan dashboard.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, []);

  const activeTariffs = tariffs.filter((t) => t.isActive);
  const activePolicies = policies.filter((p) => p.isActive);

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {/* 4 Kartu Metrik Utama */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Tarif Energi Aktif</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {loading ? "..." : formatNumberId(activeTariffs.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            dari {formatNumberId(tariffs.length)} parameter terdaftar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Insentif & Pajak Aktif</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {loading ? "..." : formatNumberId(activePolicies.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            dari {formatNumberId(policies.length)} kebijakan fiskal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Unit EV Aktif di Katalog</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {loading ? "..." : formatNumberId(evCount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <Link href="/katalog" className="font-semibold text-[#1E40AF] hover:underline">
              Lihat katalog EV →
            </Link>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Fasilitas EV Terdaftar</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {loading ? "..." : formatNumberId(facilityCount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <Link href="/fasilitas/peta" className="font-semibold text-[#1E40AF] hover:underline">
              Buka peta fasilitas →
            </Link>
          </p>
        </div>
      </div>

      {/* Ringkasan Tarif Aktif & Kebijakan Fiskal Aktif */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tarif Energi Aktif</h2>
              <p className="text-xs text-slate-500">Dipakai otomatis pada kalkulator & simulasi</p>
            </div>
            <Link
              href="/admin/tarif-energi"
              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1E40AF] transition hover:bg-blue-100"
            >
              Kelola Tarif →
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-400">Memuat tarif energi...</p>
            ) : activeTariffs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">Belum ada tarif aktif.</p>
            ) : (
              activeTariffs.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{t.name}</p>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_LABEL[t.category] || t.category} · {t.code}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    {formatRupiah(t.pricePerUnit)} <span className="text-xs font-normal text-slate-500">/ {t.unit.replace(/^Rp\//i, "")}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Kebijakan Insentif & Pajak Aktif</h2>
              <p className="text-xs text-slate-500">Diterapkan pada TCO & estimasi biaya EV</p>
            </div>
            <Link
              href="/admin/insentif-pajak"
              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1E40AF] transition hover:bg-blue-100"
            >
              Kelola Kebijakan →
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-400">Memuat kebijakan fiskal...</p>
            ) : activePolicies.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">Belum ada kebijakan aktif.</p>
            ) : (
              activePolicies.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_LABEL[p.category] || p.category} · {p.vehicleType}
                    </p>
                  </div>
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    {p.valueType === "PERCENTAGE" ? `${p.value}%` : formatRupiah(p.value)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Riwayat Audit Perubahan Tarif Terbaru */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Riwayat Audit Tarif Terbaru</h2>
            <p className="text-xs text-slate-500">5 perubahan parameter tarif energi terakhir</p>
          </div>
          <Link
            href="/admin/tarif-energi"
            className="text-xs font-semibold text-[#1E40AF] hover:underline"
          >
            Lihat semua →
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <p className="py-6 text-center text-xs text-slate-400">Memuat riwayat audit...</p>
          ) : histories.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Belum ada riwayat perubahan tarif.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Tarif</th>
                  <th className="py-2 pr-4 font-semibold">Aksi</th>
                  <th className="py-2 pr-4 font-semibold">Perubahan</th>
                  <th className="py-2 pr-4 font-semibold">Alasan</th>
                  <th className="py-2 font-semibold">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {histories.slice(0, 5).map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-800">
                      {h.tariffName} <span className="text-slate-400">({h.tariffCode})</span>
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-[#1E40AF]">{h.action}</td>
                    <td className="py-2.5 pr-4 text-slate-700">
                      {h.oldPrice !== null ? `${formatRupiah(h.oldPrice)} → ` : ""}
                      <span className="font-semibold">{formatRupiah(h.newPrice)}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">{h.reason || "-"}</td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(h.changedAt).toLocaleDateString("id-ID")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
