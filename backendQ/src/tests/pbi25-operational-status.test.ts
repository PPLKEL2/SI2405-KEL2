import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { app } from "../index.js";
import { facilityRepository } from "../storage/facility-repository.js";
import { facilityOperationalStatusRepository } from "../storage/facility-operational-status-repository.js";
import {
  PRECOMPUTED_DEMO_USERS,
  userRepository,
} from "../storage/user-repository.js";

process.env.NODE_ENV = "test";

let server: Server;
let baseUrl = "";

async function apiRequest(
  endpointPath: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
  } = {}
): Promise<{
  status: number;
  data: any;
  setCookie: string | null;
}> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Connection: "close",
  };
  if (options.cookie) {
    headers["Cookie"] = options.cookie;
  }

  const res = await fetch(`${baseUrl}${endpointPath}`, {
    method: options.method || "GET",
    headers,
    body:
      options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const setCookie = res.headers.get("set-cookie");
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

function extractCookieToken(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  return setCookieHeader.split(";")[0];
}

describe("PBI 25 (KEL2-208): Manajemen Status Operasional Fasilitas EV Suite", () => {
  let userCookie = "";
  let superadminCookie = "";
  let mitra1Cookie = "";
  let mitra2Cookie = "";

  before(async () => {
    userRepository.replaceAllUsers(PRECOMPUTED_DEMO_USERS);
    facilityRepository.resetToDefaultSeed();
    facilityOperationalStatusRepository.resetToDefaultSeed();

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

    const [resUser, resSuper, resMitra1, resMitra2] = await Promise.all([
      apiRequest("/auth/login", {
        method: "POST",
        body: { email: "pengguna@mobilitiq.id", password: "Pengguna123!" },
      }),
      apiRequest("/auth/login", {
        method: "POST",
        body: { email: "superadmin@mobilitiq.id", password: "Superadmin123!" },
      }),
      apiRequest("/auth/login", {
        method: "POST",
        body: { email: "mitra@mobilitiq.id", password: "Mitra123!" },
      }),
      apiRequest("/auth/login", {
        method: "POST",
        body: { email: "mitra2@mobilitiq.id", password: "Mitra123!" },
      }),
    ]);

    assert.equal(resUser.status, 200);
    assert.equal(resSuper.status, 200);
    assert.equal(resMitra1.status, 200);
    assert.equal(resMitra2.status, 200);

    userCookie = extractCookieToken(resUser.setCookie);
    superadminCookie = extractCookieToken(resSuper.setCookie);
    mitra1Cookie = extractCookieToken(resMitra1.setCookie);
    mitra2Cookie = extractCookieToken(resMitra2.setCookie);
  });

  after(async () => {
    userRepository.replaceAllUsers(PRECOMPUTED_DEMO_USERS);
    facilityRepository.resetToDefaultSeed();
    facilityOperationalStatusRepository.resetToDefaultSeed();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("RBAC: Menolak akses tanpa login (401) serta peran USER & SUPERADMIN (403)", async () => {
    const anonRes = await apiRequest("/facility-operational-statuses");
    assert.equal(anonRes.status, 401);
    assert.equal(anonRes.data.code, "UNAUTHENTICATED");

    const userRes = await apiRequest("/facility-operational-statuses", {
      cookie: userCookie,
    });
    assert.equal(userRes.status, 403);
    assert.equal(userRes.data.code, "FORBIDDEN_ROLE");

    const superRes = await apiRequest("/facility-operational-statuses", {
      cookie: superadminCookie,
    });
    assert.equal(superRes.status, 403);
    assert.equal(superRes.data.code, "FORBIDDEN_ROLE");
  });

  test("AC 2 & AC 6: Setiap Admin Mitra hanya melihat daftar & detail status fasilitas miliknya sendiri", async () => {
    const list1 = await apiRequest("/facility-operational-statuses", {
      cookie: mitra1Cookie,
    });
    assert.equal(list1.status, 200);
    assert.equal(list1.data.success, true);

    const mitra1ManagedIds = list1.data.managedFacilities.map((f: any) => f.id);
    assert.deepEqual(mitra1ManagedIds.sort((a: number, b: number) => a - b), [
      1, 2, 3, 4, 7,
    ]);
    for (const st of list1.data.data) {
      assert.ok(mitra1ManagedIds.includes(st.facilityId));
    }

    const list2 = await apiRequest("/facility-operational-statuses", {
      cookie: mitra2Cookie,
    });
    assert.equal(list2.status, 200);
    const mitra2ManagedIds = list2.data.managedFacilities.map((f: any) => f.id);
    assert.deepEqual(mitra2ManagedIds.sort((a: number, b: number) => a - b), [
      5, 6, 8, 9,
    ]);
    for (const st of list2.data.data) {
      assert.ok(mitra2ManagedIds.includes(st.facilityId));
    }

    // Detail status milik sendiri (id 1 -> facility 1 milik Mitra 1) -> 200
    const detailOwn = await apiRequest("/facility-operational-statuses/1", {
      cookie: mitra1Cookie,
    });
    assert.equal(detailOwn.status, 200);
    assert.equal(detailOwn.data.data.facilityId, 1);
    assert.equal(detailOwn.data.data.status, "Beroperasi");
  });

  test("AC 1, AC 3, AC 4: Admin Mitra dapat menambah, mengubah (waktu pembaruan otomatis), dan menghapus status fasilitasnya", async () => {
    // 1. Validasi input tidak valid -> 400
    const invalidStatusRes = await apiRequest("/facility-operational-statuses", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        facilityId: 3,
        status: "Aktif Normal",
        notes: "Status tidak sesuai enum",
      },
    });
    assert.equal(invalidStatusRes.status, 400);

    // 2. AC 1: Tambah status untuk fasilitas #3 milik Mitra 1 (tanpa catatan opsional -> null)
    const createRes = await apiRequest("/facility-operational-statuses", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        facilityId: 3,
        status: "Tutup Sementara",
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.data.data.facilityId, 3);
    assert.equal(createRes.data.data.status, "Tutup Sementara");
    assert.equal(createRes.data.data.notes, null);
    assert.ok(createRes.data.data.updatedAt);

    const createdId = createRes.data.data.id;
    const initialUpdatedAt = createRes.data.data.updatedAt;

    // Duplikasi tambah status untuk fasilitas yang sama -> 409
    const dupRes = await apiRequest("/facility-operational-statuses", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        facilityId: 3,
        status: "Beroperasi",
      },
    });
    assert.equal(dupRes.status, 409);

    // 3. AC 3: Ubah status & tambahkan catatan -> waktu pembaruan berubah otomatis
    const updateRes = await apiRequest(
      `/facility-operational-statuses/${createdId}`,
      {
        method: "PUT",
        cookie: mitra1Cookie,
        body: {
          status: "Dalam Perbaikan",
          notes: "Penggantian unit inverter kabinet swap.",
        },
      }
    );
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.data.status, "Dalam Perbaikan");
    assert.equal(
      updateRes.data.data.notes,
      "Penggantian unit inverter kabinet swap."
    );
    assert.ok(
      new Date(updateRes.data.data.updatedAt).getTime() >
        new Date(initialUpdatedAt).getTime(),
      "Waktu pembaruan harus berubah otomatis lebih baru dari sebelumnya"
    );

    // 4. AC 4: Hapus status operasional
    const deleteRes = await apiRequest(
      `/facility-operational-statuses/${createdId}`,
      {
        method: "DELETE",
        cookie: mitra1Cookie,
      }
    );
    assert.equal(deleteRes.status, 200);

    // Pastikan setelah dihapus, fasilitas #3 di peta tidak punya status (null, bukan Beroperasi)
    const fac3Public = await apiRequest("/facilities/3");
    assert.equal(fac3Public.status, 200);
    assert.equal(fac3Public.data.data.operationalStatus, null);
  });

  test("AC 5: Endpoint PBI 11 (/facilities) menampilkan status & waktu pembaruan, atau null bila belum diperbarui (tidak otomatis Beroperasi)", async () => {
    const publicList = await apiRequest("/facilities?activeOnly=true");
    assert.equal(publicList.status, 200);

    const facilities = publicList.data.data as any[];
    const fac1 = facilities.find((f) => f.id === 1);
    const fac2 = facilities.find((f) => f.id === 2);
    const fac4 = facilities.find((f) => f.id === 4);
    const fac5 = facilities.find((f) => f.id === 5);

    assert.ok(fac1?.operationalStatus);
    assert.equal(fac1.operationalStatus.status, "Beroperasi");
    assert.ok(fac1.operationalStatus.updatedAt);

    assert.ok(fac2?.operationalStatus);
    assert.equal(fac2.operationalStatus.status, "Dalam Perbaikan");
    assert.ok(fac2.operationalStatus.updatedAt);

    assert.ok(fac5?.operationalStatus);
    assert.equal(fac5.operationalStatus.status, "Tutup Sementara");
    assert.ok(fac5.operationalStatus.updatedAt);

    // Fasilitas #4 belum memiliki status -> harus null, bukan otomatis "Beroperasi"
    assert.equal(fac4.operationalStatus, null);
  });

  test("AC 6: Admin Mitra tidak dapat melihat, menambah, mengubah, atau menghapus status fasilitas milik mitra lain (403)", async () => {
    // Mitra 1 mencoba melihat status fasilitas #5 milik Mitra 2 via query filter
    const filterOther = await apiRequest(
      "/facility-operational-statuses?facilityId=5",
      { cookie: mitra1Cookie }
    );
    assert.equal(filterOther.status, 403);
    assert.equal(filterOther.data.code, "FORBIDDEN_FACILITY_ACCESS");

    // Mitra 1 mencoba melihat detail status #3 (milik fasilitas #5 / Mitra 2)
    const detailOther = await apiRequest("/facility-operational-statuses/3", {
      cookie: mitra1Cookie,
    });
    assert.equal(detailOther.status, 403);
    assert.equal(detailOther.data.code, "FORBIDDEN_FACILITY_ACCESS");

    // Mitra 1 mencoba menambahkan status pada fasilitas #8 milik Mitra 2
    const createOther = await apiRequest("/facility-operational-statuses", {
      method: "POST",
      cookie: mitra1Cookie,
      body: {
        facilityId: 8,
        status: "Beroperasi",
      },
    });
    assert.equal(createOther.status, 403);
    assert.equal(createOther.data.code, "FORBIDDEN_FACILITY_ACCESS");

    // Mitra 1 mencoba mengubah status #3 milik Mitra 2
    const updateOther = await apiRequest("/facility-operational-statuses/3", {
      method: "PUT",
      cookie: mitra1Cookie,
      body: {
        status: "Beroperasi",
        notes: "Percobaan tidak sah",
      },
    });
    assert.equal(updateOther.status, 403);
    assert.equal(updateOther.data.code, "FORBIDDEN_FACILITY_ACCESS");

    // Mitra 1 mencoba menghapus status #3 milik Mitra 2
    const deleteOther = await apiRequest("/facility-operational-statuses/3", {
      method: "DELETE",
      cookie: mitra1Cookie,
    });
    assert.equal(deleteOther.status, 403);
    assert.equal(deleteOther.data.code, "FORBIDDEN_FACILITY_ACCESS");

    // Sebaliknya, Mitra 2 mencoba mengubah status #1 milik Mitra 1 -> 403
    const mitra2UpdateMitra1 = await apiRequest(
      "/facility-operational-statuses/1",
      {
        method: "PUT",
        cookie: mitra2Cookie,
        body: {
          status: "Tutup Sementara",
        },
      }
    );
    assert.equal(mitra2UpdateMitra1.status, 403);
    assert.equal(mitra2UpdateMitra1.data.code, "FORBIDDEN_FACILITY_ACCESS");
  });
});

