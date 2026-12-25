"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch, formatNumberId, type UserRole } from "@/lib/api";

interface ManagedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationName?: string;
  city?: string;
  isActive: boolean;
  createdAt: string;
}

const INITIAL_FORM = {
  name: "",
  email: "",
  password: "",
  role: "MITRA" as "MITRA" | "SUPERADMIN",
  organizationName: "",
  city: "",
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: ManagedUser[] }>("/admin/users");
      setUsers(res.data || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memuat daftar akun.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; data: ManagedUser }>("/admin/users", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setUsers((prev) => [res.data, ...prev]);
      setForm(INITIAL_FORM);
      setSuccessMsg(res.message || "Akun berhasil dibuat.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membuat akun.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (u: ManagedUser) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(u.id);
    try {
      const res = await apiFetch<{ message: string; data: ManagedUser }>(
        `/admin/users/${encodeURIComponent(u.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !u.isActive }),
        }
      );
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.data : item)));
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah status akun.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleSwitch = async (u: ManagedUser, nextRole: "USER" | "MITRA") => {
    if (u.role === nextRole) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(u.id);
    try {
      const res = await apiFetch<{ message: string; data: ManagedUser }>(
        `/admin/users/${encodeURIComponent(u.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ role: nextRole }),
        }
      );
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.data : item)));
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah peran akun.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (u: ManagedUser) => {
    if (!window.confirm(`Hapus akun ${u.name} (${u.email})?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(u.id);
    try {
      const res = await apiFetch<{ message: string }>(
        `/admin/users/${encodeURIComponent(u.id)}`,
        { method: "DELETE" }
      );
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus akun.");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.organizationName || "").toLowerCase().includes(q) ||
      (u.city || "").toLowerCase().includes(q)
    );
  });

  const userCount = users.filter((u) => u.role === "USER").length;
  const mitraCount = users.filter((u) => u.role === "MITRA").length;
  const activeCount = users.filter((u) => u.isActive).length;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          {successMsg}
        </div>
      )}

      {/* Ringkasan Jumlah Akun */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Akun Pengguna (USER)</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {loading ? "..." : formatNumberId(userCount)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Akun Admin Mitra (MITRA)</p>
          <p className="mt-2 text-2xl font-extrabold text-[#1E40AF]">
            {loading ? "..." : formatNumberId(mitraCount)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Akun Aktif</p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {loading ? "..." : `${formatNumberId(activeCount)} / ${formatNumberId(users.length)}`}
          </p>
        </div>
      </div>

      {/* Form Tambah Akun Admin Mitra / Superadmin */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Tambah Akun Admin Mitra / Superadmin</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Khusus pembuatan akun internal (Admin Mitra dealer/SPKLU atau Superadmin). Akun Pengguna mendaftar mandiri lewat halaman /register.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadUsers();
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Segarkan Daftar
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Nama lengkap"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Email (contoh: dealer@mitra.id)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Kata sandi awal (min. 8 karakter)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as "MITRA" | "SUPERADMIN" })}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#2563EB] focus:outline-none"
          >
            <option value="MITRA">Admin Mitra (MITRA)</option>
            <option value="SUPERADMIN">Superadmin (SUPERADMIN)</option>
          </select>
          <input
            type="text"
            placeholder="Nama Showroom / Organisasi (opsional)"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="text"
            placeholder="Kota (opsional, mis. Jakarta)"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
          />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl bg-[#1E40AF] px-5 text-xs font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "+ Tambah Akun"}
            </button>
          </div>
        </form>
      </section>

      {/* Daftar & Filter Akun */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "USER", "MITRA", "SUPERADMIN"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  roleFilter === r
                    ? "bg-[#1E40AF] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {r === "ALL" ? "Semua" : r === "USER" ? "Pengguna" : r === "MITRA" ? "Admin Mitra" : "Superadmin"}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Cari nama, email, kota, organisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none sm:w-64"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-400">Memuat daftar akun...</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">Tidak ada akun yang cocok.</p>
          ) : (
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Akun</th>
                  <th className="py-2.5 pr-4 font-semibold">Peran</th>
                  <th className="py-2.5 pr-4 font-semibold">Organisasi / Kota</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const isSuper = u.role === "SUPERADMIN";
                  const isBusy = busyId === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4">
                        {isSuper ? (
                          <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-800">
                            SUPERADMIN
                          </span>
                        ) : (
                          <select
                            disabled={isBusy}
                            value={u.role}
                            onChange={(e) => handleRoleSwitch(u, e.target.value as "USER" | "MITRA")}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-800"
                          >
                            <option value="USER">USER</option>
                            <option value="MITRA">MITRA</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        <div>{u.organizationName || "-"}</div>
                        <div className="text-[11px] text-slate-400">{u.city || "-"}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            u.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {isSuper ? (
                          <span className="text-[11px] text-slate-400">Dilindungi</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleActive(u)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                            >
                              {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(u)}
                              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                            >
                              Hapus
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
