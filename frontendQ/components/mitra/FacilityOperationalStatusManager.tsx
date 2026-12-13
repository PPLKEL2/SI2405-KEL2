"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  OPERATIONAL_STATUS_OPTIONS,
  UNSET_OPERATIONAL_STATUS_LABEL,
  formatOperationalStatusTimestamp,
  getOperationalStatusPresentation,
  type FacilityOperationalStatusRecord,
  type FacilityOperationalStatusValue,
  type ManagedFacilityWithStatus,
} from "@/lib/operational-status";

interface FacilityOperationalStatusManagerProps {
  refreshKey?: number;
}

type StatusFilterOption =
  | "Semua"
  | FacilityOperationalStatusValue
  | "BELUM_DIPERBARUI";

export default function FacilityOperationalStatusManager({
  refreshKey = 0,
}: FacilityOperationalStatusManagerProps) {
  const { user } = useAuth();
  const isMitra = user?.role === "MITRA";

  const [managedFacilities, setManagedFacilities] = useState<
    ManagedFacilityWithStatus[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state (Tambah / Ubah)
  const [editingStatusId, setEditingStatusId] = useState<number | null>(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>("");
  const [statusValue, setStatusValue] =
    useState<FacilityOperationalStatusValue>("Beroperasi");
  const [notes, setNotes] = useState<string>("");

  // Filter & Detail state
  const [statusFilter, setStatusFilter] =
    useState<StatusFilterOption>("Semua");
  const [detailRecord, setDetailRecord] =
    useState<FacilityOperationalStatusRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const formCardRef = useRef<HTMLDivElement | null>(null);

  const loadStatuses = useCallback(async () => {
    if (!isMitra) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        data: FacilityOperationalStatusRecord[];
        managedFacilities: ManagedFacilityWithStatus[];
      }>("/facility-operational-statuses");
      const facilitiesList = res?.managedFacilities ?? [];
      setManagedFacilities(facilitiesList);

      // Sync detail view jika sedang terbuka
      setDetailRecord((prev) => {
        if (!prev) return null;
        const matchedFac = facilitiesList.find((f) => f.id === prev.facilityId);
        if (!matchedFac?.operationalStatus) return null;
        return {
          ...matchedFac.operationalStatus,
          facilityName: matchedFac.name,
          facilityCategory: matchedFac.category,
          facilityCity: matchedFac.city,
          facilityAddress: matchedFac.address,
          facilityActive: matchedFac.active,
        };
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Gagal memuat data status operasional fasilitas."
      );
    } finally {
      setLoading(false);
    }
  }, [isMitra]);

  useEffect(() => {
    loadStatuses();
  }, [loadStatuses, refreshKey]);

  const facilitiesWithoutStatus = useMemo(
    () => managedFacilities.filter((f) => !f.operationalStatus),
    [managedFacilities]
  );

  // Pilih otomatis fasilitas pertama yang belum punya status saat mode Tambah
  useEffect(() => {
    if (editingStatusId !== null) return;
    if (facilitiesWithoutStatus.length === 0) {
      setSelectedFacilityId("");
      return;
    }
    const stillValid = facilitiesWithoutStatus.some(
      (f) => String(f.id) === selectedFacilityId
    );
    if (!stillValid) {
      setSelectedFacilityId(String(facilitiesWithoutStatus[0].id));
    }
  }, [editingStatusId, facilitiesWithoutStatus, selectedFacilityId]);

  const summaryCounts = useMemo(() => {
    let beroperasi = 0;
    let tutupSementara = 0;
    let dalamPerbaikan = 0;
    let belumDiperbarui = 0;

    for (const fac of managedFacilities) {
      const s = fac.operationalStatus?.status;
      if (s === "Beroperasi") beroperasi += 1;
      else if (s === "Tutup Sementara") tutupSementara += 1;
      else if (s === "Dalam Perbaikan") dalamPerbaikan += 1;
      else belumDiperbarui += 1;
    }

    return {
      total: managedFacilities.length,
      beroperasi,
      tutupSementara,
      dalamPerbaikan,
      belumDiperbarui,
    };
  }, [managedFacilities]);

  const filteredFacilities = useMemo(() => {
    return managedFacilities.filter((fac) => {
      if (statusFilter === "Semua") return true;
      if (statusFilter === "BELUM_DIPERBARUI") {
        return !fac.operationalStatus;
      }
      return fac.operationalStatus?.status === statusFilter;
    });
  }, [managedFacilities, statusFilter]);

  function resetForm() {
    setEditingStatusId(null);
    setStatusValue("Beroperasi");
    setNotes("");
    setErrorMsg(null);
    setFieldErrors({});
    if (facilitiesWithoutStatus.length > 0) {
      setSelectedFacilityId(String(facilitiesWithoutStatus[0].id));
    } else {
      setSelectedFacilityId("");
    }
  }

  function handleStartCreateForFacility(fac: ManagedFacilityWithStatus) {
    setEditingStatusId(null);
    setSelectedFacilityId(String(fac.id));
    setStatusValue("Beroperasi");
    setNotes("");
    setErrorMsg(null);
    setSuccessMsg(null);
    setFieldErrors({});
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function handleStartEdit(fac: ManagedFacilityWithStatus) {
    if (!fac.operationalStatus) return;
    setEditingStatusId(fac.operationalStatus.id);
    setSelectedFacilityId(String(fac.id));
    setStatusValue(fac.operationalStatus.status);
    setNotes(fac.operationalStatus.notes ?? "");
    setErrorMsg(null);
    setSuccessMsg(null);
    setFieldErrors({});
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function handleViewDetail(fac: ManagedFacilityWithStatus) {
    if (!fac.operationalStatus) return;
    setDetailLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        success: boolean;
        data: FacilityOperationalStatusRecord;
      }>(`/facility-operational-statuses/${fac.operationalStatus.id}`);
      setDetailRecord(res.data);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal memuat detail status operasional.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setFieldErrors({});

    const clientErrors: Record<string, string> = {};
    if (editingStatusId === null && !selectedFacilityId) {
      clientErrors.facilityId = "Fasilitas tujuan wajib dipilih.";
    }
    if (!OPERATIONAL_STATUS_OPTIONS.includes(statusValue)) {
      clientErrors.status =
        "Status operasional harus Beroperasi, Tutup Sementara, atau Dalam Perbaikan.";
    }
    if (notes.trim().length > 500) {
      clientErrors.notes = "Catatan operasional maksimal 500 karakter.";
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setErrorMsg(Object.values(clientErrors).join(" • "));
      return;
    }

    setSubmitting(true);
    try {
      if (editingStatusId !== null) {
        const res = await apiFetch(
          `/facility-operational-statuses/${editingStatusId}`,
          {
            method: "PUT",
            body: JSON.stringify({
              status: statusValue,
              notes: notes.trim() ? notes.trim() : null,
            }),
          }
        );
        setSuccessMsg(
          res?.message || "Status operasional fasilitas berhasil diperbarui."
        );
      } else {
        const res = await apiFetch("/facility-operational-statuses", {
          method: "POST",
          body: JSON.stringify({
            facilityId: Number(selectedFacilityId),
            status: statusValue,
            notes: notes.trim() ? notes.trim() : null,
          }),
        });
        setSuccessMsg(
          res?.message || "Status operasional fasilitas berhasil ditambahkan."
        );
      }

      setEditingStatusId(null);
      setStatusValue("Beroperasi");
      setNotes("");
      setFieldErrors({});
      await loadStatuses();
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Gagal menyimpan status operasional fasilitas."
      );
      if (err?.errors) {
        setFieldErrors(err.errors);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(fac: ManagedFacilityWithStatus) {
    if (!fac.operationalStatus) return;
    const confirmed = window.confirm(
      `Hapus status operasional untuk "${fac.name}"? Setelah dihapus, peta akan menampilkan "${UNSET_OPERATIONAL_STATUS_LABEL}".`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch(
        `/facility-operational-statuses/${fac.operationalStatus.id}`,
        { method: "DELETE" }
      );
      setSuccessMsg(
        res?.message || "Status operasional fasilitas berhasil dihapus."
      );
      if (editingStatusId === fac.operationalStatus.id) {
        resetForm();
      }
      if (detailRecord?.id === fac.operationalStatus.id) {
        setDetailRecord(null);
      }
      await loadStatuses();
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Gagal menghapus status operasional fasilitas."
      );
    }
  }

  const editingFacility = useMemo(() => {
    if (editingStatusId === null) return null;
    return (
      managedFacilities.find(
        (f) => f.operationalStatus?.id === editingStatusId
      ) ?? null
    );
  }, [editingStatusId, managedFacilities]);

  if (!isMitra) {
    return (
      <section
        id="status-operasional-fasilitas"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-bold text-slate-900">
          Manajemen Status Operasional Fasilitas EV
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Pengelolaan status operasional hanya dapat diakses oleh akun Admin
          Mitra yang bertanggung jawab atas fasilitas terkait.
        </p>
      </section>
    );
  }

  return (
    <section
      id="status-operasional-fasilitas"
      data-testid="operational-status-section"
      className="space-y-6"
    >
      {/* Header & Ringkasan Status Fasilitas Mitra */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E40AF] border border-blue-200">
              Status Operasional Manual
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">
              Manajemen Status Operasional Fasilitas EV
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Perbarui kondisi layanan fasilitas yang dikelola oleh{" "}
              <strong className="text-slate-800">
                {user?.organizationName || user?.name}
              </strong>{" "}
              agar pengguna mengetahui status terkini di peta.
            </p>
          </div>
          {loading && (
            <span className="text-xs font-medium text-blue-600">
              Memuat status...
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Fasilitas Dikelola
            </div>
            <div
              data-testid="op-status-summary-total"
              className="mt-0.5 text-xl font-extrabold text-slate-900"
            >
              {summaryCounts.total}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-emerald-700">
              Beroperasi
            </div>
            <div className="mt-0.5 text-xl font-extrabold text-emerald-800">
              {summaryCounts.beroperasi}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-amber-800">
              Tutup Sementara
            </div>
            <div className="mt-0.5 text-xl font-extrabold text-amber-900">
              {summaryCounts.tutupSementara}
            </div>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-red-700">
              Dalam Perbaikan
            </div>
            <div className="mt-0.5 text-xl font-extrabold text-red-800">
              {summaryCounts.dalamPerbaikan}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Belum Diperbarui
            </div>
            <div className="mt-0.5 text-xl font-extrabold text-slate-700">
              {summaryCounts.belumDiperbarui}
            </div>
          </div>
        </div>
      </div>

      {/* Grid Form (Kiri) + Daftar & Detail Status (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Tambah / Ubah Status Operasional */}
        <div ref={formCardRef} className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingStatusId !== null
                  ? "Ubah Status Operasional"
                  : "Tambah Status Operasional"}
              </h3>
              {editingStatusId !== null && (
                <button
                  type="button"
                  data-testid="op-status-cancel-edit"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Batal Ubah
                </button>
              )}
            </div>

            {errorMsg && (
              <div
                data-testid="op-status-error"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div
                data-testid="op-status-success"
                className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
              >
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Pilihan Fasilitas */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fasilitas EV Dikelola *
                </label>
                {editingStatusId !== null ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800">
                    {editingFacility
                      ? `[${editingFacility.category}] ${editingFacility.name} — ${editingFacility.city}`
                      : `Fasilitas #${selectedFacilityId}`}
                  </div>
                ) : facilitiesWithoutStatus.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600">
                    {managedFacilities.length === 0
                      ? "Belum ada fasilitas yang berada di bawah tanggung jawab akun mitra ini."
                      : "Seluruh fasilitas yang Anda kelola sudah memiliki status operasional. Pilih tombol Ubah pada daftar di samping untuk memperbarui."}
                  </div>
                ) : (
                  <select
                    data-testid="op-status-facility-select"
                    value={selectedFacilityId}
                    onChange={(e) => setSelectedFacilityId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                  >
                    {facilitiesWithoutStatus.map((fac) => (
                      <option key={fac.id} value={fac.id}>
                        [{fac.category}] {fac.name} — {fac.city}
                      </option>
                    ))}
                  </select>
                )}
                {fieldErrors.facilityId && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {fieldErrors.facilityId}
                  </p>
                )}
              </div>

              {/* Status Operasional */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kondisi / Status Operasional *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {OPERATIONAL_STATUS_OPTIONS.map((opt) => {
                    const active = statusValue === opt;
                    const meta = getOperationalStatusPresentation(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        data-testid={`op-status-option-${opt
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                        onClick={() => setStatusValue(opt)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? `${meta.badgeClass} ring-2 ring-offset-1 ring-blue-500/30`
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                        />
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.status && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {fieldErrors.status}
                  </p>
                )}
              </div>

              {/* Catatan Opsional */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan Operasional{" "}
                    <span className="font-normal text-slate-400">
                      (Opsional)
                    </span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {notes.length}/500
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  data-testid="op-status-notes-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: 1 konektor DC Fast sedang perawatan berkala hingga pukul 17.00 WIB."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                {fieldErrors.notes && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {fieldErrors.notes}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-600">
                Waktu pembaruan akan dicatat secara otomatis saat status
                disimpan dan langsung ditampilkan pada peta fasilitas EV.
              </div>

              <button
                type="submit"
                data-testid="op-status-submit"
                disabled={
                  submitting ||
                  (editingStatusId === null &&
                    facilitiesWithoutStatus.length === 0)
                }
                className="w-full rounded-xl bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50 transition"
              >
                {submitting
                  ? "Menyimpan..."
                  : editingStatusId !== null
                  ? "Simpan Perubahan Status"
                  : "Simpan Status Operasional"}
              </button>
            </form>
          </div>
        </div>

        {/* Daftar & Detail Status Fasilitas Mitra */}
        <div className="lg:col-span-7 space-y-4">
          {/* Panel Detail Status Operasional */}
          {(detailRecord || detailLoading) && (
            <div
              data-testid="op-status-detail-card"
              className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
                    Detail Status Operasional
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-slate-900">
                    {detailLoading
                      ? "Memuat detail..."
                      : detailRecord?.facilityName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailRecord(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
              </div>

              {detailRecord && !detailLoading && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80 space-y-1.5">
                    <div>
                      <span className="font-semibold text-slate-700">
                        Status Saat Ini:
                      </span>{" "}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          getOperationalStatusPresentation(detailRecord.status)
                            .badgeClass
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            getOperationalStatusPresentation(
                              detailRecord.status
                            ).dotClass
                          }`}
                        />
                        {detailRecord.status}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Kategori & Kota:
                      </span>{" "}
                      {detailRecord.facilityCategory} •{" "}
                      {detailRecord.facilityCity}
                    </div>
                    {detailRecord.facilityAddress && (
                      <div>
                        <span className="font-semibold text-slate-700">
                          Alamat:
                        </span>{" "}
                        {detailRecord.facilityAddress}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80 space-y-1.5">
                    <div>
                      <span className="font-semibold text-slate-700">
                        Pembaruan Terakhir:
                      </span>{" "}
                      <span className="text-slate-900 font-medium">
                        {formatOperationalStatusTimestamp(
                          detailRecord.updatedAt
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Diperbarui Oleh:
                      </span>{" "}
                      {detailRecord.updatedByName || detailRecord.updatedBy}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">
                        Catatan:
                      </span>{" "}
                      <span className="text-slate-700">
                        {detailRecord.notes || "Tidak ada catatan tambahan."}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tabel Daftar Status Fasilitas Dikelola */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Daftar Status Fasilitas Anda ({filteredFacilities.length})
              </h3>
              <select
                data-testid="op-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilterOption)
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                <option value="Semua">Semua Status</option>
                <option value="Beroperasi">Beroperasi</option>
                <option value="Tutup Sementara">Tutup Sementara</option>
                <option value="Dalam Perbaikan">Dalam Perbaikan</option>
                <option value="BELUM_DIPERBARUI">
                  {UNSET_OPERATIONAL_STATUS_LABEL}
                </option>
              </select>
            </div>

            {filteredFacilities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Tidak ada fasilitas yang sesuai dengan filter status operasional.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-3 font-semibold">Fasilitas</th>
                      <th className="py-2.5 px-2 font-semibold">
                        Status Operasional
                      </th>
                      <th className="py-2.5 px-2 font-semibold">
                        Catatan & Pembaruan
                      </th>
                      <th className="py-2.5 pl-2 text-right font-semibold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredFacilities.map((fac) => {
                      const op = fac.operationalStatus;
                      const meta = getOperationalStatusPresentation(op?.status);
                      return (
                        <tr
                          key={fac.id}
                          data-testid={`op-status-row-${fac.id}`}
                          className="hover:bg-slate-50/80"
                        >
                          <td className="py-3 pr-3">
                            <div className="font-bold text-slate-900">
                              {fac.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {fac.category} • {fac.city}
                            </div>
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            <span
                              data-testid={`op-status-badge-${fac.id}`}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-3 px-2">
                            {op ? (
                              <div className="space-y-0.5">
                                <div className="text-xs text-slate-700 line-clamp-2">
                                  {op.notes || (
                                    <span className="italic text-slate-400">
                                      Tanpa catatan
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Diperbarui:{" "}
                                  {formatOperationalStatusTimestamp(
                                    op.updatedAt
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Belum ada pembaruan status
                              </span>
                            )}
                          </td>
                          <td className="py-3 pl-2 text-right space-x-1.5 whitespace-nowrap">
                            {op ? (
                              <>
                                <button
                                  type="button"
                                  data-testid={`detail-op-status-${fac.id}`}
                                  onClick={() => handleViewDetail(fac)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Detail
                                </button>
                                <button
                                  type="button"
                                  data-testid={`edit-op-status-${fac.id}`}
                                  onClick={() => handleStartEdit(fac)}
                                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1E40AF] hover:bg-blue-100"
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  data-testid={`delete-op-status-${fac.id}`}
                                  onClick={() => handleDelete(fac)}
                                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                                >
                                  Hapus
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                data-testid={`add-op-status-${fac.id}`}
                                onClick={() => handleStartCreateForFacility(fac)}
                                className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1E40AF] hover:bg-blue-100"
                              >
                                Tambah Status
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

