"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";

interface NavLinkItem {
  label: string;
  href: string;
  desc?: string;
}

const GUEST_NAV_LINKS: NavLinkItem[] = [
  { label: "Kalkulator BBM", href: "/kalkulator/bbm" },
  { label: "Bandingkan", href: "/kalkulator/komparasi-biaya" },
  { label: "Katalog EV", href: "/katalog" },
  { label: "Peta Fasilitas", href: "/fasilitas/peta" },
  { label: "Konsultasi", href: "/konsultasi" },
];

const USER_CALCULATOR_GROUPS: Array<{ title: string; items: NavLinkItem[] }> = [
  {
    title: "Operasional & Biaya",
    items: [
      { label: "Kalkulator BBM", href: "/kalkulator/bbm", desc: "Estimasi biaya BBM harian/bulanan" },
      { label: "Perawatan", href: "/kalkulator/perawatan", desc: "Servis berkala BBM vs EV" },
      { label: "Energi EV", href: "/kalkulator/energi-ev", desc: "Konsumsi kWh & tarif campuran" },
      { label: "Bandingkan", href: "/kalkulator/komparasi-biaya", desc: "Komparasi BBM vs listrik" },
      { label: "Emisi", href: "/kalkulator/emisi", desc: "Estimasi emisi karbon" },
    ],
  },
  {
    title: "Baterai & Charging",
    items: [
      { label: "Charging Rumah", href: "/kalkulator/charging-rumah", desc: "Cek daya PLN & lama cas" },
      { label: "Jarak Tempuh", href: "/kalkulator/baterai-ev", desc: "Kecukupan baterai per rute" },
      { label: "Degradasi Baterai", href: "/kalkulator/degradasi-baterai", desc: "Proyeksi SoH multi-tahun" },
      { label: "Ganti Baterai", href: "/kalkulator/penggantian-baterai", desc: "Estimasi cadangan ganti baterai" },
    ],
  },
  {
    title: "Analisis Finansial",
    items: [
      { label: "TCO Multi-Tahun", href: "/kalkulator/tco", desc: "Total biaya kepemilikan 1–15 th" },
      { label: "Balik Modal", href: "/kalkulator/balik-modal", desc: "Payback period & BEP transisi" },
      { label: "Cicilan EV", href: "/kalkulator/cicilan-ev", desc: "Dana awal & cicilan pembelian" },
    ],
  },
];

const USER_DIRECT_LINKS: NavLinkItem[] = [
  { label: "Katalog EV", href: "/katalog" },
  { label: "Peta Fasilitas", href: "/fasilitas/peta" },
  { label: "Konsultasi", href: "/konsultasi" },
  { label: "Rencana EV", href: "/rencana-ev" },
  { label: "Laporan PDF", href: "/laporan" },
];

const MITRA_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/mitra" },
  { label: "Katalog EV", href: "/mitra/katalog" },
  { label: "Home Charger", href: "/mitra/home-charger" },
  { label: "Lokasi Fasilitas", href: "/mitra/fasilitas" },
  { label: "Harga Layanan", href: "/mitra/harga-layanan" },
  { label: "Peta Fasilitas", href: "/fasilitas/peta" },
];

const SUPERADMIN_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/admin" },
  { label: "Tarif Energi", href: "/admin/tarif-energi" },
  { label: "Insentif & Pajak", href: "/admin/insentif-pajak" },
  { label: "Manajemen Akun", href: "/admin/pengguna" },
  { label: "Katalog EV", href: "/katalog" },
  { label: "Peta Fasilitas", href: "/fasilitas/peta" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [calcMenuOpen, setCalcMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const { user, logout } = useAuth();

  useEffect(() => {
    setCalcMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!calcMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCalcMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCalcMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [calcMenuOpen]);

  if (pathname.startsWith("/mitra")) {
    return null;
  }

  const isUserRole = user?.role === "USER";
  const isCalculatorActive = pathname.startsWith("/kalkulator");

  const roleNavLinks =
    user?.role === "MITRA"
      ? MITRA_NAV_LINKS
      : user?.role === "SUPERADMIN"
      ? SUPERADMIN_NAV_LINKS
      : isUserRole
      ? USER_DIRECT_LINKS
      : GUEST_NAV_LINKS;

  const flatLinks: NavLinkItem[] = roleNavLinks;

  const roleLabel =
    user?.role === "MITRA"
      ? "Admin Mitra"
      : user?.role === "SUPERADMIN"
      ? "Superadmin"
      : user?.role === "USER"
      ? "Pengguna"
      : null;

  return (
    <header className="no-print sticky top-0 z-40 w-full max-w-full border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5 lg:px-8">
        <Link
          href="/"
          aria-label="MobilitiQ Beranda"
          className="inline-flex shrink-0 items-center"
        >
          {/* ponytail: native img avoids next/image print/SSR overhead for static brand logo */}
          <img
            src="/mobilitiq-logo.png"
            alt="MobilitiQ"
            className="h-7 w-auto object-contain sm:h-8"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="hidden flex-1 items-center justify-center gap-1 lg:flex xl:gap-2"
          aria-label="Menu navigasi"
        >
          {isUserRole && (
            <Link
              href="/"
              className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                pathname === "/"
                  ? "bg-[#EEF5FF] text-[#2563EB]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Beranda
            </Link>
          )}

          {isUserRole && (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                data-testid="nav-kalkulator-dropdown"
                aria-expanded={calcMenuOpen}
                onClick={() => setCalcMenuOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  isCalculatorActive || calcMenuOpen
                    ? "bg-[#EEF5FF] text-[#2563EB]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>Kalkulator</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className={`transition-transform ${calcMenuOpen ? "rotate-180" : ""}`}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {calcMenuOpen && (
                <div className="absolute left-1/2 top-full z-50 mt-2 w-[640px] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
                  <div className="grid grid-cols-3 gap-4">
                    {USER_CALCULATOR_GROUPS.map((group) => (
                      <div key={group.title}>
                        <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {group.title}
                        </p>
                        <div className="mt-2 space-y-1">
                          {group.items.map((item) => {
                            const active = pathname === item.href;
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setCalcMenuOpen(false)}
                                className={`block rounded-xl px-2.5 py-2 transition ${
                                  active
                                    ? "bg-[#EEF5FF] text-[#2563EB]"
                                    : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                <span className="block text-xs font-bold">{item.label}</span>
                                {item.desc && (
                                  <span className="mt-0.5 block text-[10px] leading-snug text-slate-500">
                                    {item.desc}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {flatLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  isActive
                    ? "bg-[#EEF5FF] text-[#2563EB]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right CTA / User Status */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden text-right md:block">
                <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                  <span className="text-xs font-bold text-slate-900">{user.name}</span>
                  {roleLabel && (
                    <span
                      data-testid="navbar-role-badge"
                      className="rounded-md bg-[#EEF5FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]"
                    >
                      {roleLabel}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">{user.city || user.email}</p>
              </div>

              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2563EB] text-xs font-bold text-white shadow-xs">
                {user.name
                  ? user.name
                      .split(" ")
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()
                  : "U"}
              </div>

              <button
                type="button"
                data-testid="logout-button"
                onClick={logout}
                title="Keluar dari akun"
                className="hidden h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:grid"
                aria-label="Keluar"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>
          ) : (
            <>
              <Link
                href="/register"
                data-testid="nav-register-link"
                className="hidden h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB] sm:inline-flex"
              >
                Daftar
              </Link>
              <Link
                href="/login"
                data-testid="nav-login-link"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] sm:px-4"
              >
                Masuk
              </Link>
            </>
          )}

          {/* Mobile hamburger */}
          <button
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Buka menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-64px)] overflow-y-auto border-t border-slate-200 bg-white px-5 pb-6 pt-3 shadow-lg lg:hidden">
          {isUserRole && (
            <div className="mb-3 space-y-3 border-b border-slate-100 pb-3">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition ${
                  pathname === "/"
                    ? "bg-[#EEF5FF] text-[#2563EB]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                Beranda
              </Link>
              {USER_CALCULATOR_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </p>
                  <div className="mt-1 space-y-0.5">
                    {group.items.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition ${
                          pathname === link.href
                            ? "bg-[#EEF5FF] text-[#2563EB]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1">
            {flatLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition ${
                  pathname === link.href
                    ? "bg-[#EEF5FF] text-[#2563EB]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {!user && (
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
              Masuk untuk membuka 9 fitur lanjutan (Perawatan, Energi EV, Charging Rumah, Jarak Tempuh, Degradasi, Ganti Baterai, TCO, Balik Modal &amp; Laporan PDF).
            </p>
          )}

          <div className="mt-4 border-t border-slate-100 pt-3">
            {user ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900">{user.name}</p>
                  <p className="text-[11px] text-slate-500">{user.email}</p>
                </div>
                <button
                  type="button"
                  data-testid="mobile-logout-button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Link
                  href="/register"
                  data-testid="mobile-register-link"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full rounded-xl border border-slate-200 bg-white py-2 text-center text-xs font-bold text-slate-700"
                >
                  Daftar Akun Baru
                </Link>
                <Link
                  href="/login"
                  data-testid="mobile-login-link"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full rounded-xl bg-[#2563EB] py-2 text-center text-xs font-bold text-white"
                >
                  Masuk ke Akun
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
