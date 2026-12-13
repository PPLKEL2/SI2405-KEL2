"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, ApiHttpError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

// Aturan validasi disamakan dengan backend (backendQ/src/auth/registration.ts)
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const HOME_POWER_OPTIONS = [450, 900, 1300, 2200, 3500, 4400, 5500, 6600];

type FieldName = "name" | "email" | "password" | "confirmPassword" | "city" | "homePowerVa";
type FieldErrors = Partial<Record<FieldName, string>>;

interface FormState {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  city: string;
  homePowerVa: string;
}

function validate(f: FormState): FieldErrors {
  const e: FieldErrors = {};
  const name = f.name.trim().replace(/\s+/g, " ");
  if (!name) e.name = "Nama lengkap wajib diisi.";
  else if (name.length < 2 || name.length > 100) e.name = "Nama harus terdiri dari 2-100 karakter.";
  else if (!NAME_PATTERN.test(name))
    e.name = "Nama hanya boleh berisi huruf, spasi, titik, apostrof, dan tanda hubung.";

  const email = f.email.trim().toLowerCase();
  if (!email) e.email = "Email wajib diisi.";
  else if (email.length > 254 || email.includes("..") || !EMAIL_PATTERN.test(email))
    e.email = "Format email tidak valid (contoh: nama@email.com).";

  const pw = f.password;
  if (!pw) e.password = "Kata sandi wajib diisi.";
  else if (pw.length < PASSWORD_MIN) e.password = `Kata sandi minimal ${PASSWORD_MIN} karakter.`;
  else if (pw.length > PASSWORD_MAX) e.password = `Kata sandi maksimal ${PASSWORD_MAX} karakter.`;
  else if (!/\p{L}/u.test(pw) || !/\d/.test(pw))
    e.password = "Kata sandi harus mengandung minimal satu huruf dan satu angka.";

  if (!f.confirmPassword) e.confirmPassword = "Konfirmasi kata sandi wajib diisi.";
  else if (!e.password && f.confirmPassword !== pw)
    e.confirmPassword = "Konfirmasi kata sandi tidak sama dengan kata sandi.";

  if (f.city.trim().length > 80) e.city = "Kota maksimal 80 karakter.";
  return e;
}

function passwordChecks(pw: string) {
  return [
    { label: `Minimal ${PASSWORD_MIN} karakter`, ok: pw.length >= PASSWORD_MIN },
    { label: "Mengandung huruf", ok: /\p{L}/u.test(pw) },
    { label: "Mengandung angka", ok: /\d/.test(pw) },
  ];
}

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    city: "",
    homePowerVa: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const clientErrors = useMemo(() => validate(form), [form]);
  const errors: FieldErrors = { ...(submitted ? clientErrors : {}), ...serverErrors };
  const checks = passwordChecks(form.password);

  const setField = (key: FieldName) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setServerErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError(null);
    setServerErrors({});
    if (Object.keys(clientErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await apiFetch<{ success: boolean; data: { redirectTo: string } }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          confirmPassword: form.confirmPassword,
          city: form.city.trim() || undefined,
          homePowerVa: form.homePowerVa ? Number(form.homePowerVa) : undefined,
        }),
      });
      await refreshUser(); // pendaftaran langsung membuat sesi, jadi pengguna otomatis masuk
      router.push(res.data.redirectTo || "/kalkulator/bbm");
    } catch (err) {
      if (err instanceof ApiHttpError) {
        setServerErrors((err.errors as FieldErrors) || {});
        setFormError(err.message);
      } else {
        setFormError("Tidak dapat terhubung ke server. Pastikan backend berjalan.");
      }
    } finally {
      setLoading(false);
    }
  };

  const inputCls = (name: FieldName) =>
    `h-10 w-full rounded-xl border bg-white px-3 text-xs text-slate-900 outline-none transition ${
      errors[name] ? "border-red-300 focus:border-red-500" : "border-slate-200 focus:border-[#2563EB]"
    }`;

  const FieldError = ({ name }: { name: FieldName }) =>
    errors[name] ? (
      <p data-testid={`error-${name}`} className="mt-1 text-[11px] font-semibold text-red-600">
        {errors[name]}
      </p>
    ) : null;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-[560px] items-center justify-center px-5 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="text-center">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900">Buat akun MobilitiQ</h1>
          <p className="mt-1 text-xs text-slate-500">
            Daftar gratis untuk membuka analisis lengkap dan fitur yang memerlukan login.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            data-testid="register-error"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-xs font-bold text-slate-700">
              Nama lengkap
            </label>
            <input
              id="reg-name"
              data-testid="register-name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={setField("name")}
              placeholder="Nama sesuai identitas"
              className={inputCls("name")}
            />
            <FieldError name="name" />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-bold text-slate-700">
              Email
            </label>
            <input
              id="reg-email"
              data-testid="register-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={setField("email")}
              placeholder="nama@email.com"
              className={inputCls("email")}
            />
            <FieldError name="email" />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs font-bold text-slate-700">
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="reg-password"
                data-testid="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={form.password}
                onChange={setField("password")}
                placeholder="Minimal 8 karakter, huruf dan angka"
                className={`${inputCls("password")} pr-16`}
              />
              <button
                type="button"
                data-testid="register-toggle-password"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" data-testid="password-checklist">
              {checks.map((c) => (
                <li
                  key={c.label}
                  className={`text-[11px] font-semibold ${c.ok ? "text-emerald-600" : "text-slate-400"}`}
                >
                  {c.ok ? "✓" : "○"} {c.label}
                </li>
              ))}
            </ul>
            <FieldError name="password" />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1 block text-xs font-bold text-slate-700">
              Konfirmasi kata sandi
            </label>
            <input
              id="reg-confirm"
              data-testid="register-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={setField("confirmPassword")}
              placeholder="Ulangi kata sandi"
              className={inputCls("confirmPassword")}
            />
            <FieldError name="confirmPassword" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-city" className="mb-1 block text-xs font-bold text-slate-700">
                Kota <span className="font-medium text-slate-400">(opsional)</span>
              </label>
              <input
                id="reg-city"
                data-testid="register-city"
                type="text"
                autoComplete="address-level2"
                value={form.city}
                onChange={setField("city")}
                placeholder="mis. Bandung"
                className={inputCls("city")}
              />
              <FieldError name="city" />
            </div>
            <div>
              <label htmlFor="reg-power" className="mb-1 block text-xs font-bold text-slate-700">
                Daya listrik rumah <span className="font-medium text-slate-400">(opsional)</span>
              </label>
              <select
                id="reg-power"
                data-testid="register-home-power"
                value={form.homePowerVa}
                onChange={setField("homePowerVa")}
                className={inputCls("homePowerVa")}
              >
                <option value="">Belum tahu / lewati</option>
                {HOME_POWER_OPTIONS.map((va) => (
                  <option key={va} value={va}>
                    {va.toLocaleString("id-ID")} VA
                  </option>
                ))}
              </select>
              <FieldError name="homePowerVa" />
            </div>
          </div>

          <button
            type="submit"
            data-testid="register-submit"
            disabled={loading}
            className="mt-2 flex h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {loading ? "Membuat akun..." : "Daftar"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Sudah punya akun?{" "}
          <Link href="/login" data-testid="register-login-link" className="font-bold text-[#2563EB] hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
