import { test, describe, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { app } from "../index.js";
import { resetRegisterRateLimit } from "../routes/auth.js";
import { validatePasswordStrength, validateRegistrationInput } from "../auth/registration.js";
import { verifyPassword } from "../auth/security.js";
import { PRECOMPUTED_DEMO_USERS, userRepository } from "../storage/user-repository.js";

process.env.NODE_ENV = "test";

const valid = {
  name: "Budi Santoso",
  email: "Budi.Santoso@Example.com",
  password: "Rahasia2026x",
  confirmPassword: "Rahasia2026x",
  city: "Bandung",
  homePowerVa: 2200,
};

describe("PBI 15: Validasi data registrasi & kata sandi (unit)", () => {
  test("Data valid diterima dan dinormalisasi (email huruf kecil, spasi dirapikan)", () => {
    const res = validateRegistrationInput({ ...valid, name: "  Budi   Santoso " });
    assert.equal(res.ok, true);
    assert.equal(res.data?.email, "budi.santoso@example.com");
    assert.equal(res.data?.name, "Budi Santoso");
    assert.equal(res.data?.homePowerVa, 2200);
  });

  test("Field wajib kosong ditolak dengan pesan per field", () => {
    const res = validateRegistrationInput({});
    assert.equal(res.ok, false);
    for (const f of ["name", "email", "password", "confirmPassword"]) assert.ok(res.errors[f], f);
  });

  test("Format email tidak valid ditolak", () => {
    for (const bad of ["budi", "budi@", "@x.com", "budi@x", "bu di@x.com", "budi@@x.com", "budi@x..com"]) {
      const res = validateRegistrationInput({ ...valid, email: bad });
      assert.equal(res.ok, false, bad);
      assert.ok(res.errors.email, bad);
    }
  });

  test("Nama tidak valid ditolak (angka/simbol/terlalu pendek/terlalu panjang)", () => {
    for (const bad of ["A", "Budi123", "<script>", "Budi@Home", "x".repeat(101)]) {
      assert.ok(validateRegistrationInput({ ...valid, name: bad }).errors.name, bad);
    }
    assert.equal(validateRegistrationInput({ ...valid, name: "Dewi O'Neil-Putri" }).ok, true);
  });

  test("Kekuatan kata sandi: panjang, huruf+angka, umum, berulang", () => {
    assert.ok(validatePasswordStrength("abc123"));
    assert.ok(validatePasswordStrength("hanyahuruf"));
    assert.ok(validatePasswordStrength("12345678"));
    assert.ok(validatePasswordStrength("Password123"));
    assert.ok(validatePasswordStrength("aaaaaaaa"));
    assert.ok(validatePasswordStrength("x".repeat(129) + "1"));
    assert.equal(validatePasswordStrength("Rahasia2026x"), null);
  });

  test("Kata sandi boleh memuat nama/bagian email pengguna (kebebasan pengguna)", () => {
    assert.equal(validatePasswordStrength("liku2026abc"), null);
    const res = validateRegistrationInput({
      name: "Liku",
      email: "liku@mobilitiq.id",
      password: "liku12345",
      confirmPassword: "liku12345",
    });
    assert.equal(res.ok, true);
  });

  test("Konfirmasi kata sandi harus sama", () => {
    const res = validateRegistrationInput({ ...valid, confirmPassword: "Beda2026xyz" });
    assert.ok(res.errors.confirmPassword);
  });

  test("Tipe data aneh (array/objek) ditolak, bukan menyebabkan error server", () => {
    const res = validateRegistrationInput({ ...valid, email: ["a@b.com"], password: { x: 1 }, name: 123 } as any);
    assert.equal(res.ok, false);
  });

  test("Daya listrik di luar rentang / bukan bilangan bulat ditolak", () => {
    for (const bad of [0, 100, 40000, 2200.5, "abc"]) {
      assert.ok(validateRegistrationInput({ ...valid, homePowerVa: bad }).errors.homePowerVa, String(bad));
    }
  });
});

describe("PBI 15: API POST /auth/register", () => {
  let server: Server;
  let baseUrl = "";

  async function post(body: unknown) {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Connection: "close" },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as any, setCookie: res.headers.get("set-cookie") };
  }

  async function login(email: string, password: string) {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Connection: "close" },
      body: JSON.stringify({ email, password }),
    });
    return { status: res.status, data: (await res.json()) as any };
  }

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    userRepository.replaceAllUsers(PRECOMPUTED_DEMO_USERS);
    resetRegisterRateLimit();
    delete process.env.REGISTER_RATE_LIMIT_MAX;
  });

  after(async () => {
    userRepository.replaceAllUsers(PRECOMPUTED_DEMO_USERS);
    delete process.env.REGISTER_RATE_LIMIT_MAX;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("Registrasi berhasil: 201, sesi dibuat, tanpa passwordHash, peran USER", async () => {
    const res = await post(valid);
    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.equal(res.data.data.user.email, "budi.santoso@example.com");
    assert.equal(res.data.data.user.role, "USER");
    assert.equal(res.data.data.redirectTo, "/kalkulator/bbm");
    assert.ok(res.setCookie?.includes("mobilitiq_sid="));
    assert.ok(!JSON.stringify(res.data).includes("passwordHash"));
    assert.ok(!JSON.stringify(res.data).includes(valid.password));
  });

  test("Kata sandi tersimpan sebagai hash scrypt (bukan teks asli) dan bisa dipakai login", async () => {
    await post(valid);
    const stored = userRepository.findByEmail("budi.santoso@example.com");
    assert.ok(stored);
    assert.ok(stored!.passwordHash.startsWith("scrypt$"));
    assert.notEqual(stored!.passwordHash, valid.password);
    assert.ok(!stored!.passwordHash.includes(valid.password));
    assert.equal(verifyPassword(valid.password, stored!.passwordHash), true);

    const ok = await login("BUDI.SANTOSO@example.com", valid.password);
    assert.equal(ok.status, 200);
    const bad = await login("budi.santoso@example.com", "SalahTotal99");
    assert.equal(bad.status, 401);
  });

  test("Dua akun dengan kata sandi sama menghasilkan hash berbeda (salt acak)", async () => {
    await post(valid);
    await post({ ...valid, email: "kedua@example.com", name: "Kedua Orang" });
    const a = userRepository.findByEmail("budi.santoso@example.com")!;
    const b = userRepository.findByEmail("kedua@example.com")!;
    assert.notEqual(a.passwordHash, b.passwordHash);
  });

  test("Email duplikat ditolak 409 (tidak peka huruf besar/kecil), termasuk akun demo", async () => {
    assert.equal((await post(valid)).status, 201);
    const dup = await post({ ...valid, email: "BUDI.SANTOSO@EXAMPLE.COM" });
    assert.equal(dup.status, 409);
    assert.equal(dup.data.code, "EMAIL_ALREADY_REGISTERED");
    const demo = await post({ ...valid, email: "superadmin@mobilitiq.id" });
    assert.equal(demo.status, 409);
    assert.equal(userRepository.getAllUsers().filter((u) => u.email === "budi.santoso@example.com").length, 1);
  });

  test("Peran dari klien diabaikan: tidak bisa mendaftar sebagai SUPERADMIN/MITRA", async () => {
    const res = await post({ ...valid, email: "hacker@example.com", role: "SUPERADMIN", isActive: false, id: "usr-superadmin-01" });
    assert.equal(res.status, 201);
    const u = userRepository.findByEmail("hacker@example.com")!;
    assert.equal(u.role, "USER");
    assert.equal(u.isActive, true);
    assert.notEqual(u.id, "usr-superadmin-01");
  });

  test("Validasi gagal mengembalikan 400 dengan errors per field dan tidak membuat akun", async () => {
    const before = userRepository.getAllUsers().length;
    const res = await post({ name: "", email: "bukan-email", password: "123", confirmPassword: "456" });
    assert.equal(res.status, 400);
    assert.equal(res.data.code, "VALIDATION_ERROR");
    assert.ok(res.data.errors.name && res.data.errors.email && res.data.errors.password);
    assert.equal(userRepository.getAllUsers().length, before);
  });

  test("Pembatasan laju: percobaan berlebih mendapat 429", async () => {
    process.env.REGISTER_RATE_LIMIT_MAX = "3";
    for (let i = 0; i < 3; i++) assert.equal((await post({})).status, 400);
    assert.equal((await post({})).status, 429);
  });
});
