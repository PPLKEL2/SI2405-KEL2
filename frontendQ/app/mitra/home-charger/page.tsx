"use client";

import React, { useEffect, useState } from "react";
import { ApiHttpError, apiFetch, formatNumberId, formatRupiah } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface HomeChargerItem {
  id: string;
  ownerMitraId: string;
  ownerMitraName: string;
  brand: string;
  modelName: string;
  chargerPowerKw: number;
  connectorType: string;
  devicePriceIdr: number;
  dataSource: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const CONNECTOR_SUGGESTIONS = [
  "Type 2",
  "Type 2 (3-Phase)",
  "Type 2 / Schuko Portable",
  "Type 1 (J1772)",
  "GB/T AC",
];

const INITIAL_FORM = {
  brand: "",
  modelName: "",
  chargerPowerKw: "",
  connectorType: "Type 2",
  devicePriceIdr: "",
  dataSource: "",
  isActive: true,
};

export default function MitraHomeChargerPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<HomeChargerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<HomeChargerItem | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function fetchChargers() {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: HomeChargerItem[] }>("/mitra/home-chargers");
      const list = res?.data ?? [];
      setItems(list);
      if (selectedDetail) {
        setSelectedDetail(list.find((item) => item.id === selectedDetail.id) ?? null);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal memuat katalog home charger.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchChargers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setErrorMsg(null);
  }

  function handleEdit(item: HomeChargerItem) {
    setEditingId(item.id);
    setFieldErrors({});
    setErrorMsg(null);
    setSuccessMsg(null);
    setForm({
      brand: item.brand,
      modelName: item.modelName,
      chargerPowerKw: String(item.chargerPowerKw),
      connectorType: item.connectorType,
      devicePriceIdr: String(item.devicePriceIdr),
      dataSource: item.dataSource,
      isActive: item.isActive,
    });
  }

  function validateForm(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!form.brand.trim()) errs.brand = "Merek home charger wajib diisi.";
    if (!form.modelName.trim()) errs.modelName = "Model home charger wajib diisi.";
    if (!form.connectorType.trim()) errs.connectorType = "Tipe konektor wajib diisi.";
    if (!form.dataSource.trim()) errs.dataSource = "Sumber data produk wajib diisi.";

    const rawPower = form.chargerPowerKw.trim().replace(",", ".");
    const powerNum = Number(rawPower);
    if (!rawPower) {
      errs.chargerPowerKw = "Daya charger (kW) wajib diisi.";
    } else if (!Number.isFinite(powerNum) || powerNum <= 0) {
      errs.chargerPowerKw = "Daya charger (kW) harus lebih besar dari 0.";
    } else if (powerNum > 50) {
      errs.chargerPowerKw = "Daya home charger maksimal 50 kW.";
    }

    const rawPrice = form.devicePriceIdr.trim();
    const priceNum = Number(rawPrice);
    if (!rawPrice) {
      errs.devicePriceIdr = "Harga perangkat wajib diisi.";
    } else if (!Number.isFinite(priceNum) || priceNum <= 0) {
      errs.devicePriceIdr = "Harga perangkat harus lebih besar dari 0.";
    }

    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(Object.values(errs)[0]);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const payload = {
        brand: form.brand.trim(),
        modelName: form.modelName.trim(),
        chargerPowerKw: Number(form.chargerPowerKw.trim().replace(",", ".")),
        connectorType: form.connectorType.trim(),
        devicePriceIdr: Number(form.devicePriceIdr.trim()),
        dataSource: form.dataSource.trim(),
        isActive: form.isActive,
      };

      if (editingId) {
        const res = await apiFetch<{ message?: string }>(`/mitra/home-chargers/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setSuccessMsg(res?.message || "Produk home charger berhasil diperbarui.");
      } else {
        const res = await apiFetch<{ message?: string }>("/mitra/home-chargers", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setSuccessMsg(res?.message || "Produk home charger berhasil ditambahkan.");
      }

      resetForm();
      await fetchChargers();
    } catch (err: any) {
      if (err instanceof ApiHttpError && err.errors) {
        setFieldErrors(err.errors);
      }
      setErrorMsg(err?.message || "Gagal menyimpan produk home charger.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(item: HomeChargerItem) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch<{ message?: string }>(
        `/mitra/home-chargers/${item.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !item.isActive }),
        }
      );
      setSuccessMsg(res?.message || "Status produk home charger diperbarui.");
      await fetchChargers();
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal memperbarui status produk.");
    }
  }

  async function handleDelete(item: HomeChargerItem) {
    if (!window.confirm(`Hapus produk home charger "${item.brand} ${item.modelName}"?`)) {
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch<{ message?: string }>(`/mitra/home-chargers/${item.id}`, {
        method: "DELETE",
      });
      setSuccessMsg(res?.message || "Produk home charger berhasil dihapus.");
      if (selectedDetail?.id === item.id) setSelectedDetail(null);
      if (editingId === item.id) resetForm();
      await fetchChargers();
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal menghapus produk home charger.");
    }
  }

  const activeCount = items.filter((item) => item.isActive).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">
            Katalog Home Charger
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Kelola perangkat charger rumah mandiri (wallbox / portable EVSE) milik{" "}
            <strong className="text-slate-700">
              {user?.organizationName || user?.name || "Mitra"}
            </strong>
            . Produk aktif otomatis muncul sebagai pilihan daya di halaman Charging Rumah.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700">
            Total: <strong className="num">{items.length}</strong>
          </span>
          <span className="whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
            Aktif di Charging Rumah: <strong className="num">{activeCount}</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Tambah / Ubah Home Charger (KEL2-221) */}
        <div className="lg:col-span-5">
          <div
            data-testid="hc-form-card"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? "Ubah Produk Home Charger" : "Tambah Produk Home Charger"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Batal Ubah
                </button>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="mitra-hc-error"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div
                data-testid="mitra-hc-success"
                className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
              >
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Merek *
                  </label>
                  <input
                    type="text"
                    data-testid="hc-form-brand"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Contoh: ABB, Schneider"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.brand && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.brand}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Model *
                  </label>
                  <input
                    type="text"
                    data-testid="hc-form-model"
                    value={form.modelName}
                    onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                    placeholder="Contoh: Terra AC Wallbox W7"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  {fieldErrors.modelName && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.modelName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Daya Charger (kW) *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="50"
                    data-testid="hc-form-power"
                    value={form.chargerPowerKw}
                    onChange={(e) => setForm({ ...form, chargerPowerKw: e.target.value })}
                    placeholder="Contoh: 7.4"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 num"
                  />
                  {fieldErrors.chargerPowerKw && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {fieldErrors.chargerPowerKw}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Perangkat (Rp) *
                  </label>
                  <input
                    type="number"
                    step="50000"
                    min="1"
                    data-testid="hc-form-price"
                    value={form.devicePriceIdr}
                    onChange={(e) => setForm({ ...form, devicePriceIdr: e.target.value })}
                    placeholder="Contoh: 14500000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 num"
                  />
                  {fieldErrors.devicePriceIdr && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {fieldErrors.devicePriceIdr}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipe Konektor *
                </label>
                <input
                  type="text"
                  list="hc-connector-presets"
                  data-testid="hc-form-connector"
                  value={form.connectorType}
                  onChange={(e) => setForm({ ...form, connectorType: e.target.value })}
                  placeholder="Contoh: Type 2, Type 2 / Schuko Portable"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <datalist id="hc-connector-presets">
                  {CONNECTOR_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {fieldErrors.connectorType && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {fieldErrors.connectorType}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sumber Data *
                </label>
                <input
                  type="text"
                  data-testid="hc-form-source"
                  value={form.dataSource}
                  onChange={(e) => setForm({ ...form, dataSource: e.target.value })}
                  placeholder="Contoh: Katalog Resmi Mitra / Brosur Pabrikan"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                {fieldErrors.dataSource && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.dataSource}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="hc-active-check"
                  type="checkbox"
                  data-testid="hc-form-active"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-[#1E40AF]"
                />
                <label htmlFor="hc-active-check" className="text-xs font-semibold text-slate-700">
                  Aktif (tersedia sebagai pilihan di halaman Charging Rumah)
                </label>
              </div>

              <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                Harga perangkat hanya ditampilkan sebagai informasi referensi di simulasi Charging Rumah (tanpa transaksi pembelian atau biaya instalasi).
              </p>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="hc-form-submit"
                  className="flex-1 rounded-xl bg-[#1E40AF] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {submitting
                    ? "Menyimpan..."
                    : editingId
                    ? "Simpan Perubahan"
                    : "Tambah Home Charger"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Daftar & Detail Home Charger Mitra (KEL2-222 & KEL2-223) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Daftar Home Charger Milik Anda
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                Terisolasi per Admin Mitra
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Memuat daftar home charger...
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada produk home charger yang Anda kelola. Tambahkan perangkat baru melalui formulir di samping.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table data-testid="hc-list-table" className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Produk</th>
                      <th className="px-4 py-3">Daya</th>
                      <th className="px-4 py-3">Harga Perangkat</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        data-testid={`hc-row-${item.id}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {item.brand} {item.modelName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.connectorType}
                          </div>
                        </td>
                        <td className="px-4 py-3 num font-semibold text-slate-800 whitespace-nowrap">
                          {formatNumberId(item.chargerPowerKw, 2)} kW
                        </td>
                        <td className="px-4 py-3 num font-semibold text-slate-800 whitespace-nowrap">
                          {formatRupiah(item.devicePriceIdr)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              item.isActive
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}
                          >
                            {item.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            data-testid={`hc-detail-btn-${item.id}`}
                            onClick={() => setSelectedDetail(item)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            data-testid={`hc-edit-btn-${item.id}`}
                            onClick={() => handleEdit(item)}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] hover:bg-blue-100"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            data-testid={`hc-toggle-btn-${item.id}`}
                            onClick={() => handleToggleStatus(item)}
                            className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            {item.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            data-testid={`hc-delete-btn-${item.id}`}
                            onClick={() => handleDelete(item)}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedDetail && (
            <div
              data-testid="hc-detail-panel"
              className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    Detail Produk Home Charger
                  </span>
                  <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                    {selectedDetail.brand} {selectedDetail.modelName}
                  </h3>
                </div>
                <button
                  type="button"
                  data-testid="hc-detail-close-btn"
                  onClick={() => setSelectedDetail(null)}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-700"
                >
                  Tutup ✕
                </button>
              </div>

              <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500">Daya Charger</dt>
                  <dd className="mt-0.5 font-bold text-slate-900 num">
                    {formatNumberId(selectedDetail.chargerPowerKw, 2)} kW (
                    {Math.round(selectedDetail.chargerPowerKw * 1000).toLocaleString("id-ID")} W)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tipe Konektor</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">
                    {selectedDetail.connectorType}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Harga Perangkat (Info)</dt>
                  <dd className="mt-0.5 font-bold text-slate-900 num">
                    {formatRupiah(selectedDetail.devicePriceIdr)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Sumber Data</dt>
                  <dd className="mt-0.5 font-semibold text-slate-800">
                    {selectedDetail.dataSource}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status</dt>
                  <dd className="mt-0.5 font-bold text-slate-900">
                    {selectedDetail.isActive ? "Aktif (Tampil di Charging Rumah)" : "Nonaktif"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Pengelola</dt>
                  <dd className="mt-0.5 font-semibold text-slate-800">
                    {selectedDetail.ownerMitraName}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
