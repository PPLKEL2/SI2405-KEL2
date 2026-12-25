"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { apiFetch, type AuthUser, type UserRole } from "./api";
import { setActiveSimulationUserId } from "./simulation-store";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await apiFetch<{ success: boolean; data: { user: AuthUser } }>("/auth/me");
      setUser(res.data.user);
      setActiveSimulationUserId(res.data.user?.id ?? null);
      setLoading(false);
      return res.data.user;
    } catch {
      setUser(null);
      setActiveSimulationUserId(null);
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // tetap hapus state lokal
    }
    setUser(null);
    setActiveSimulationUserId(null);
    router.replace("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && pathname !== "/login") {
      router.replace("/login");
    }
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-blue-600 border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-slate-600">
            Memverifikasi sesi dan hak akses...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (!allowedRoles.includes(user.role)) {
    const homeHref =
      user.role === "MITRA"
        ? "/mitra"
        : user.role === "SUPERADMIN"
        ? "/admin/tarif-energi"
        : "/kalkulator/bbm";

    return (
      <div className="mx-auto max-w-[720px] px-5 py-16">
        <div
          role="alert"
          data-testid="forbidden-alert"
          className="rounded-3xl border border-red-200 bg-white p-8 shadow-sm"
        >
          <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-700">
            403 · Akses Tidak Diizinkan
          </span>
          <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900">
            Anda tidak memiliki izin untuk membuka halaman ini
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Halaman ini hanya diizinkan untuk peran{" "}
            <strong className="text-slate-900">{allowedRoles.join(" / ")}</strong>, sedangkan
            Anda sedang masuk sebagai{" "}
            <strong className="text-blue-700">
              {user.name} ({user.role})
            </strong>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push(homeHref)}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              Ke Halaman Utama Peran Saya
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Ganti Akun (Keluar)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function MemberGuard({
  featureName,
  children,
}: {
  featureName?: string;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const [redirectTarget, setRedirectTarget] = useState(pathname);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setRedirectTarget(`${window.location.pathname}${window.location.search}`);
    }
  }, [pathname]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[960px] px-5 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-blue-600 border-t-transparent" />
          <p className="mt-4 text-sm font-semibold text-slate-600">
            Memeriksa status sesi Anda...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-[680px] px-5 py-14">
        <div
          data-testid="member-auth-gate"
          className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEF5FF] text-[#2563EB]">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <span className="mt-4 inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            Fitur Khusus Pengguna Terdaftar
          </span>
          <h1 className="mt-3 font-heading text-2xl font-extrabold text-slate-900">
            {featureName
              ? `Masuk untuk menggunakan ${featureName}`
              : "Masuk untuk membuka fitur analisis lanjutan"}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
            Pengunjung tanpa login dapat mencoba Kalkulator BBM, Bandingkan Biaya, Katalog EV, Peta Fasilitas, dan pratinjau Konsultasi. Masuk untuk mengakses seluruh simulator lanjutan dan ekspor Laporan PDF.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
              data-testid="member-gate-login-btn"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#2563EB] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8]"
            >
              Masuk Sekarang
            </Link>
            <Link
              href="/kalkulator/bbm"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Coba Kalkulator BBM (Gratis)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

