import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { app } from "../index.js";
import { hashPassword } from "../auth/security.js";
import { homeChargerRepository } from "../storage/home-charger-repository.js";
import {
  PRECOMPUTED_DEMO_USERS,
  userRepository,
} from "../storage/user-repository.js";

process.env.NODE_ENV = "test";

let server: Server;
let baseUrl = "";

async function apiRequest(
  endpointPath: string,
  options: { method?: string; body?: unknown; cookie?: string } = {}
): Promise<{ status: number; data: any; setCookie: string | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Connection: "close",
  };
  if (options.cookie) headers["Cookie"] = options.cookie;

  const res = await fetch(`${baseUrl}${endpointPath}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const setCookie = res.headers.get("set-cookie");
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

function extractCookieToken(setCookieHeader: string | null): string {
  return setCookieHeader ? setCookieHeader.split(";")[0] : "";
}

describe("PBI 27 (KEL2-220..225): Manajemen Katalog Home Charger Suite", () => {
  let userCookie = "";
  let mitra1Cookie = "";
  let mitra2Cookie = "";
  let createdByMitra1Id = "";

  before(async () => {
    const mitra2TestPassword = "MitraDuaTest#2026";
    userRepository.replaceAllUsers([
      ...PRECOMPUTED_DEMO_USERS,
      {
        id: "usr-mitra-pbi27-test",
        email: "mitra-pbi27@mobilitiq.id",
        name: "Admin Mitra Uji PBI 27",
        role: "MITRA",
        organizationName: "Energi Rumah EV Nusantara",
        city: "Bandung",
        passwordHash: hashPassword(mitra2TestPassword),
        isActive: true,
        createdAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
    homeChargerRepository.resetToDefaultSeed();

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
        }
        resolve();
      });
      server.unref();
    });

    const loginUser = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "pengguna@mobilitiq.id", password: "Pengguna123!" },
    });
    userCookie = extractCookieToken(loginUser.setCookie);

    const loginMitra1 = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "mitra@mobilitiq.id", password: "Mitra123!" },
    });
    mitra1Cookie = extractCookieToken(loginMitra1.setCookie);

    const loginMitra2 = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "mitra-pbi27@mobilitiq.id", password: mitra2TestPassword },
    });
    mitra2Cookie = extractCookieToken(loginMitra2.setCookie);
  });

  after(async () => {
    userRepository.replaceAllUsers(PRECOMPUTED_DEMO_USERS);
    homeChargerRepository.resetToDefaultSeed();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("AC 1 & AC 2: Admin Mitra dapat menambah, melihat daftar, dan melihat detail produk valid", async () => {
    const createRes = await apiRequest("/mitra/home-chargers", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        ownerMitraId: "usr-mitra-02", // harus diabaikan server
        brand: "Delta",
        modelName: "AC Max Basic 7.4",
        chargerPowerKw: "7,4",
        connectorType: "Type 2",
        devicePriceIdr: 13500000,
        dataSource: "Katalog Resmi Delta Indonesia",
        isActive: true,
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.data.data.ownerMitraId, "usr-mitra-01");
    assert.equal(createRes.data.data.chargerPowerKw, 7.4);
    assert.equal(createRes.data.data.devicePriceIdr, 13500000);
    createdByMitra1Id = createRes.data.data.id;

    const listRes = await apiRequest("/mitra/home-chargers", {
      cookie: mitra1Cookie,
    });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.data.some((p: any) => p.id === createdByMitra1Id));

    const detailRes = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      cookie: mitra1Cookie,
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.data.brand, "Delta");
    assert.equal(detailRes.data.data.modelName, "AC Max Basic 7.4");
  });

  test("Validasi Input: Menolak merek/model kosong serta daya atau harga kosong, nol, atau negatif", async () => {
    const emptyFields = await apiRequest("/mitra/home-chargers", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        brand: "   ",
        modelName: "",
        chargerPowerKw: "",
        connectorType: "Type 2",
        devicePriceIdr: "",
        dataSource: "Brosur",
      },
    });
    assert.equal(emptyFields.status, 400);
    assert.ok(emptyFields.data.errors.brand);
    assert.ok(emptyFields.data.errors.modelName);
    assert.ok(emptyFields.data.errors.chargerPowerKw);
    assert.ok(emptyFields.data.errors.devicePriceIdr);

    const zeroAndNegative = await apiRequest("/mitra/home-chargers", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        brand: "Bosch",
        modelName: "Wallbox Zero",
        chargerPowerKw: 0,
        connectorType: "Type 2",
        devicePriceIdr: -500000,
        dataSource: "Brosur",
      },
    });
    assert.equal(zeroAndNegative.status, 400);
    assert.ok(zeroAndNegative.data.errors.chargerPowerKw);
    assert.ok(zeroAndNegative.data.errors.devicePriceIdr);

    const negPowerZeroPrice = await apiRequest("/mitra/home-chargers", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        brand: "Bosch",
        modelName: "Wallbox Neg",
        chargerPowerKw: -3.5,
        connectorType: "Type 2",
        devicePriceIdr: 0,
        dataSource: "Brosur",
      },
    });
    assert.equal(negPowerZeroPrice.status, 400);
    assert.ok(negPowerZeroPrice.data.errors.chargerPowerKw);
    assert.ok(negPowerZeroPrice.data.errors.devicePriceIdr);
  });

  test("AC 6 (Isolasi Mitra & RBAC): Admin Mitra lain tidak dapat melihat, mengubah, menonaktifkan, atau menghapus produk mitra lain", async () => {
    const unauthRes = await apiRequest("/mitra/home-chargers");
    assert.equal(unauthRes.status, 401);

    const userRoleRes = await apiRequest("/mitra/home-chargers", {
      cookie: userCookie,
    });
    assert.equal(userRoleRes.status, 403);

    const mitra2List = await apiRequest("/mitra/home-chargers", {
      cookie: mitra2Cookie,
    });
    assert.equal(mitra2List.status, 200);
    assert.equal(mitra2List.data.data.length, 0);

    const mitra2Detail = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      cookie: mitra2Cookie,
    });
    assert.equal(mitra2Detail.status, 403);
    assert.equal(mitra2Detail.data.code, "FORBIDDEN_OWNERSHIP");

    const mitra2Update = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      method: "PUT",
      cookie: mitra2Cookie,
      body: { devicePriceIdr: 9999999 },
    });
    assert.equal(mitra2Update.status, 403);
    assert.equal(mitra2Update.data.code, "FORBIDDEN_OWNERSHIP");

    const mitra2Status = await apiRequest(
      `/mitra/home-chargers/${createdByMitra1Id}/status`,
      {
        method: "PATCH",
        cookie: mitra2Cookie,
        body: { isActive: false },
      }
    );
    assert.equal(mitra2Status.status, 403);
    assert.equal(mitra2Status.data.code, "FORBIDDEN_OWNERSHIP");

    const mitra2Delete = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      method: "DELETE",
      cookie: mitra2Cookie,
    });
    assert.equal(mitra2Delete.status, 403);
    assert.equal(mitra2Delete.data.code, "FORBIDDEN_OWNERSHIP");
  });

  test("AC 3, AC 4 & AC 5: Ubah, nonaktifkan, dan hapus produk langsung tercermin pada daftar aktif PBI 19", async () => {
    // Update valid
    const updateRes = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      method: "PUT",
      cookie: mitra1Cookie,
      body: {
        brand: "Delta",
        modelName: "AC Max Pro 11",
        chargerPowerKw: 11,
        connectorType: "Type 2 (3-Phase)",
        devicePriceIdr: 17500000,
        dataSource: "Katalog Resmi Delta 2026",
        isActive: true,
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.data.chargerPowerKw, 11);
    assert.equal(updateRes.data.data.devicePriceIdr, 17500000);

    // Produk aktif tersedia di PBI 19 (/home-chargers & /reference/bootstrap)
    const activeBefore = await apiRequest("/home-chargers");
    assert.equal(activeBefore.status, 200);
    assert.ok(activeBefore.data.data.some((p: any) => p.id === createdByMitra1Id));

    const bootstrapRes = await apiRequest("/reference/bootstrap");
    assert.equal(bootstrapRes.status, 200);
    assert.ok(bootstrapRes.data.data.homeChargers.some((p: any) => p.id === createdByMitra1Id));

    // Nonaktifkan -> hilang dari PBI 19 tapi tetap ada di daftar Mitra
    const deactivateRes = await apiRequest(
      `/mitra/home-chargers/${createdByMitra1Id}/status`,
      {
        method: "PATCH",
        cookie: mitra1Cookie,
        body: { isActive: false },
      }
    );
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.data.data.isActive, false);

    const activeAfterDeactivate = await apiRequest("/home-chargers");
    assert.equal(
      activeAfterDeactivate.data.data.some((p: any) => p.id === createdByMitra1Id),
      false
    );

    const mitraListStillHasIt = await apiRequest("/mitra/home-chargers", {
      cookie: mitra1Cookie,
    });
    assert.ok(mitraListStillHasIt.data.data.some((p: any) => p.id === createdByMitra1Id));

    // Hapus -> hilang dari Mitra & PBI 19
    const deleteRes = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      method: "DELETE",
      cookie: mitra1Cookie,
    });
    assert.equal(deleteRes.status, 200);

    const activeAfterDelete = await apiRequest("/home-chargers");
    assert.equal(
      activeAfterDelete.data.data.some((p: any) => p.id === createdByMitra1Id),
      false
    );

    const detailAfterDelete = await apiRequest(`/mitra/home-chargers/${createdByMitra1Id}`, {
      cookie: mitra1Cookie,
    });
    assert.equal(detailAfterDelete.status, 404);
  });
});
