"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiHttpError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Email dan kata sandi wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        data: { redirectTo: string };
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      await refreshUser();
      const rawRedirect =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("redirect")
          : null;
      // ponytail: guard against open redirect, only allow same-origin relative paths
      const safeRedirect =
        rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") && rawRedirect !== "/login"
          ? rawRedirect
          : null;
      // ponytail: land regular USER on logged-in home dashboard (/); keep MITRA/SUPERADMIN portals intact
      const defaultTarget =
        !res.data.redirectTo || res.data.redirectTo === "/kalkulator/bbm"
          ? "/"
          : res.data.redirectTo;
      router.push(safeRedirect || defaultTarget);
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Tidak dapat terhubung ke server autentikasi. Pastikan backend berjalan."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const selectDemoEmail = (demoEmail: string) => {
    setEmail(demoEmail);
    setErrorMessage(null);
    passwordInputRef.current?.focus();
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-[1080px] items-center justify-center px-5 py-12">
      <div className="grid w-full gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        {/* Panel Kiri: Informasi Platform & Quick Demo Buttons */}
        <div className="space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#EEF5FF] px-3.5 py-1 text-xs font-bold text-[#2563EB]">
            Akses Terproteksi · Pengguna, Mitra &amp; Superadmin
          </span>
          <h1 className="font-heading text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
            Masuk ke ekosistem simulasi{" "}
            <span className="text-[#2563EB]">MobilitiQ</span>
          </h1>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            Gunakan akun sesuai peran Anda untuk mengelola katalog, lokasi fasilitas fisik, atau mengatur parameter tarif energi dan insentif EV.
          </p>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pilih Akun Demo Lokal
            </h2>
            <p className="mt-1 text-[11px] text-slate-500">
              Klik peran di bawah untuk mengisi email akun demo, lalu masukkan password demo:
            </p>
            <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="demo-user-btn"
                onClick={() => selectDemoEmail("pengguna@mobilitiq.id")}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition hover:border-[#2563EB] hover:bg-blue-50"
              >
                <span className="block text-xs font-extrabold text-slate-900">
                  Pengguna
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  pengguna@mobilitiq.id
                </span>
              </button>

              <button
                type="button"
                data-testid="demo-mitra-btn"
                onClick={() => selectDemoEmail("mitra@mobilitiq.id")}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition hover:border-[#2563EB] hover:bg-blue-50"
              >
                <span className="block text-xs font-extrabold text-slate-900">
                  Admin Mitra (Nusantara EV Hub)
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  mitra@mobilitiq.id
                </span>
              </button>

              <button
                type="button"
                data-testid="demo-mitra2-btn"
                onClick={() => selectDemoEmail("mitra2@mobilitiq.id")}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition hover:border-[#2563EB] hover:bg-blue-50"
              >
                <span className="block text-xs font-extrabold text-slate-900">
                  Admin Mitra 2 (Jabar-Jatim)
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  mitra2@mobilitiq.id
                </span>
              </button>

              <button
                type="button"
                data-testid="demo-superadmin-btn"
                onClick={() => selectDemoEmail("superadmin@mobilitiq.id")}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition hover:border-[#2563EB] hover:bg-blue-50"
              >
                <span className="block text-xs font-extrabold text-slate-900">
                  Superadmin
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                  superadmin@mobilitiq.id
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Panel Kanan: Form Login (Figma F04: Masuk atau daftar) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-6 text-center">
            <h2 className="font-heading text-2xl font-extrabold text-slate-900">
              Masuk atau daftar
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Satu langkah lagi untuk membuka rincian lengkap dan fitur lanjutan.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              data-testid="login-error"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Email
              </label>
              <input
                id="login-email"
                data-testid="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-[#2563EB]"
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  ref={passwordInputRef}
                  id="login-password"
                  data-testid="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-11 text-xs text-slate-900 outline-none transition focus:border-[#2563EB]"
                  required
                />
                <button
                  type="button"
                  data-testid="login-toggle-password"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              data-testid="login-submit"
              disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {loading ? "Memverifikasi..." : "Lanjutkan dengan Email"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            Belum punya akun?{" "}
            <Link
              href="/register"
              data-testid="login-register-link"
              className="font-bold text-[#2563EB] hover:underline"
            >
              Daftar sekarang
            </Link>
          </p>

          {/* Green Reassurance (Figma F04) */}
          <div className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-emerald-700">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>Data simulasi Anda tersimpan otomatis</span>
          </div>
        </div>
      </div>
    </div>
  );
}
