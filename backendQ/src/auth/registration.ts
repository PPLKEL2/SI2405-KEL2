import type { UserAccount } from "../types/domain.js";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;
export const CITY_MAX_LENGTH = 80;
export const HOME_POWER_MIN_VA = 450;
export const HOME_POWER_MAX_VA = 33000;

// Kata sandi yang sangat umum dan mudah ditebak (dibandingkan dalam huruf kecil).
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "passw0rd", "p@ssw0rd", "12345678", "123456789",
  "1234567890", "qwerty123", "qwertyuiop", "abc12345", "abcd1234", "iloveyou1", "admin123",
  "admin1234", "welcome1", "welcome123", "letmein123", "katasandi123",
  "katasandi1", "indonesia1", "indonesia123", "mobilitiq1", "mobilitiq123", "11111111a1",
]);

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;

export interface RegistrationInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  confirmPassword?: unknown;
  city?: unknown;
  homePowerVa?: unknown;
}

/** Data hasil validasi yang sudah dinormalisasi. Peran (role) SELALU "USER": tidak pernah diambil dari input klien. */
export interface ValidatedRegistration {
  name: string;
  email: string;
  password: string;
  city?: string;
  homePowerVa?: number;
}

export interface RegistrationValidationResult {
  ok: boolean;
  errors: Record<string, string>;
  data?: ValidatedRegistration;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Kata sandi maksimal ${PASSWORD_MAX_LENGTH} karakter.`;
  }
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    return "Kata sandi harus mengandung minimal satu huruf dan satu angka.";
  }
  if (password.trim().length === 0) {
    return "Kata sandi tidak boleh hanya berisi spasi.";
  }
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) {
    return "Kata sandi terlalu umum dan mudah ditebak. Gunakan kombinasi yang lebih unik.";
  }
  if (/^(.)\1+$/.test(password)) {
    return "Kata sandi tidak boleh berupa karakter yang sama berulang.";
  }
  return null;
}

export function validateRegistrationInput(input: RegistrationInput): RegistrationValidationResult {
  const errors: Record<string, string> = {};

  // Nama
  let name = "";
  if (typeof input.name !== "string" || input.name.trim() === "") {
    errors.name = "Nama lengkap wajib diisi.";
  } else {
    name = input.name.trim().replace(/\s+/g, " ");
    if (name.length < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH) {
      errors.name = `Nama harus terdiri dari ${NAME_MIN_LENGTH}-${NAME_MAX_LENGTH} karakter.`;
    } else if (!NAME_PATTERN.test(name)) {
      errors.name = "Nama hanya boleh berisi huruf, spasi, titik, apostrof, dan tanda hubung.";
    }
  }

  // Email
  let email = "";
  if (typeof input.email !== "string" || input.email.trim() === "") {
    errors.email = "Email wajib diisi.";
  } else {
    email = normalizeEmail(input.email);
    if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email) || email.includes("..")) {
      errors.email = "Format email tidak valid (contoh: nama@email.com).";
    }
  }

  // Kata sandi
  let password = "";
  if (typeof input.password !== "string" || input.password === "") {
    errors.password = "Kata sandi wajib diisi.";
  } else {
    password = input.password;
    const weak = validatePasswordStrength(password);
    if (weak) errors.password = weak;
  }

  // Konfirmasi kata sandi
  if (typeof input.confirmPassword !== "string" || input.confirmPassword === "") {
    errors.confirmPassword = "Konfirmasi kata sandi wajib diisi.";
  } else if (!errors.password && input.confirmPassword !== password) {
    errors.confirmPassword = "Konfirmasi kata sandi tidak sama dengan kata sandi.";
  }

  // Kota (opsional)
  let city: string | undefined;
  if (input.city !== undefined && input.city !== null && String(input.city).trim() !== "") {
    if (typeof input.city !== "string") {
      errors.city = "Kota tidak valid.";
    } else {
      city = input.city.trim().replace(/\s+/g, " ");
      if (city.length > CITY_MAX_LENGTH) errors.city = `Kota maksimal ${CITY_MAX_LENGTH} karakter.`;
    }
  }

  // Daya listrik rumah (opsional)
  let homePowerVa: number | undefined;
  if (input.homePowerVa !== undefined && input.homePowerVa !== null && String(input.homePowerVa).trim() !== "") {
    const n = Number(input.homePowerVa);
    if (!Number.isInteger(n) || n < HOME_POWER_MIN_VA || n > HOME_POWER_MAX_VA) {
      errors.homePowerVa = `Daya listrik rumah harus bilangan bulat ${HOME_POWER_MIN_VA}-${HOME_POWER_MAX_VA} VA.`;
    } else {
      homePowerVa = n;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, errors: {}, data: { name, email, password, city, homePowerVa } };
}

export function toNewUserAccount(
  data: ValidatedRegistration,
  passwordHash: string,
  id: string
): UserAccount {
  const account: UserAccount = {
    id,
    email: data.email,
    name: data.name,
    role: "USER", // pendaftaran publik hanya boleh membuat akun Pengguna
    passwordHash,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  if (data.city) account.city = data.city;
  if (data.homePowerVa !== undefined) account.homePowerVa = data.homePowerVa;
  return account;
}
