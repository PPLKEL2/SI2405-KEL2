import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  FacilityOperationalStatus,
  FacilityOperationalStatusInput,
  FacilityOperationalStatusValue,
  PublicFacilityOperationalStatus,
} from "../types/domain.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "../../data");
const OPERATIONAL_STATUSES_FILE = path.join(
  DATA_DIR,
  "facility-operational-statuses.json"
);

export const VALID_OPERATIONAL_STATUSES: FacilityOperationalStatusValue[] = [
  "Beroperasi",
  "Tutup Sementara",
  "Dalam Perbaikan",
];

export const MAX_OPERATIONAL_STATUS_NOTES_LENGTH = 500;

export const DEFAULT_FACILITY_OPERATIONAL_STATUSES: FacilityOperationalStatus[] = [
  {
    id: 1,
    facilityId: 1,
    status: "Beroperasi",
    notes: "Seluruh konektor DC Ultra Fast 200 kW dan AC 22 kW aktif normal.",
    updatedBy: "usr-mitra-01",
    updatedByName: "Admin Mitra Ekosistem EV",
    createdAt: "2026-12-10T02:00:00.000Z",
    updatedAt: "2026-12-10T02:00:00.000Z",
  },
  {
    id: 2,
    facilityId: 2,
    status: "Dalam Perbaikan",
    notes: "Pemeliharaan berkala modul DC Fast 60 kW hingga pukul 18.00 WIB.",
    updatedBy: "usr-mitra-01",
    updatedByName: "Admin Mitra Ekosistem EV",
    createdAt: "2026-12-11T04:30:00.000Z",
    updatedAt: "2026-12-11T04:30:00.000Z",
  },
  {
    id: 3,
    facilityId: 5,
    status: "Tutup Sementara",
    notes: "Penyesuaian jaringan listrik gedung sementara.",
    updatedBy: "usr-mitra-02",
    updatedByName: "Admin Mitra Energi Regional",
    createdAt: "2026-12-11T06:15:00.000Z",
    updatedAt: "2026-12-11T06:15:00.000Z",
  },
  {
    id: 4,
    facilityId: 6,
    status: "Beroperasi",
    notes: null,
    updatedBy: "usr-mitra-02",
    updatedByName: "Admin Mitra Energi Regional",
    createdAt: "2026-12-12T01:00:00.000Z",
    updatedAt: "2026-12-12T01:00:00.000Z",
  },
];

export function validateOperationalStatusPayload(
  input: Partial<FacilityOperationalStatusInput>
): {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: {
    status: FacilityOperationalStatusValue;
    notes: string | null;
  };
} {
  const errors: Record<string, string> = {};

  const rawStatus =
    input.status === undefined || input.status === null
      ? ""
      : String(input.status).trim();

  if (!rawStatus) {
    errors.status = "Status operasional wajib dipilih.";
  } else if (
    !VALID_OPERATIONAL_STATUSES.includes(
      rawStatus as FacilityOperationalStatusValue
    )
  ) {
    errors.status =
      "Status operasional harus salah satu dari: Beroperasi, Tutup Sementara, atau Dalam Perbaikan.";
  }

  let normalizedNotes: string | null = null;
  if (input.notes !== undefined && input.notes !== null) {
    if (typeof input.notes !== "string") {
      errors.notes = "Catatan operasional harus berupa teks.";
    } else {
      const trimmed = input.notes.trim();
      if (trimmed.length > MAX_OPERATIONAL_STATUS_NOTES_LENGTH) {
        errors.notes = `Catatan operasional maksimal ${MAX_OPERATIONAL_STATUS_NOTES_LENGTH} karakter.`;
      } else {
        normalizedNotes = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      status: rawStatus as FacilityOperationalStatusValue,
      notes: normalizedNotes,
    },
  };
}

export function toPublicOperationalStatus(
  record: FacilityOperationalStatus | undefined | null
): PublicFacilityOperationalStatus | null {
  if (!record) return null;
  return {
    id: record.id,
    facilityId: record.facilityId,
    status: record.status,
    notes: record.notes,
    updatedAt: record.updatedAt,
  };
}

class FacilityOperationalStatusRepository {
  private records: FacilityOperationalStatus[] = [];
  private initialized = false;

  private ensureInitialized(): void {
    if (this.initialized) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(OPERATIONAL_STATUSES_FILE)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(OPERATIONAL_STATUSES_FILE, "utf-8")
        );
        if (Array.isArray(parsed)) {
          this.records = parsed;
          this.initialized = true;
          return;
        }
      } catch {
        // Fallback ke default seed jika JSON rusak
      }
    }

    this.records = DEFAULT_FACILITY_OPERATIONAL_STATUSES.map((item) => ({
      ...item,
    }));
    this.saveToFile();
    this.initialized = true;
  }

  private saveToFile(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      OPERATIONAL_STATUSES_FILE,
      JSON.stringify(this.records, null, 2),
      "utf-8"
    );
  }

  public listAll(): FacilityOperationalStatus[] {
    this.ensureInitialized();
    return this.records.map((item) => ({ ...item }));
  }

  public listByFacilityIds(facilityIds: Set<number>): FacilityOperationalStatus[] {
    this.ensureInitialized();
    return this.records
      .filter((item) => facilityIds.has(item.facilityId))
      .map((item) => ({ ...item }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getById(id: number): FacilityOperationalStatus | undefined {
    this.ensureInitialized();
    return this.records.find((item) => item.id === id);
  }

  public getByFacilityId(
    facilityId: number
  ): FacilityOperationalStatus | undefined {
    this.ensureInitialized();
    return this.records.find((item) => item.facilityId === facilityId);
  }

  public getPublicByFacilityId(
    facilityId: number
  ): PublicFacilityOperationalStatus | null {
    return toPublicOperationalStatus(this.getByFacilityId(facilityId));
  }

  public create(params: {
    facilityId: number;
    status: FacilityOperationalStatusValue | string;
    notes?: string | null;
    updatedBy: string;
    updatedByName?: string;
  }): {
    ok: boolean;
    data?: FacilityOperationalStatus;
    errors?: Record<string, string>;
    conflict?: boolean;
  } {
    this.ensureInitialized();
    const validation = validateOperationalStatusPayload({
      status: params.status,
      notes: params.notes,
    });

    if (!validation.valid || !validation.sanitized) {
      return { ok: false, errors: validation.errors };
    }

    const existing = this.records.find(
      (item) => item.facilityId === params.facilityId
    );
    if (existing) {
      return {
        ok: false,
        conflict: true,
        errors: {
          facilityId:
            "Status operasional untuk fasilitas ini sudah ada. Gunakan fitur ubah untuk memperbarui status.",
        },
      };
    }

    const nextId =
      this.records.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const now = new Date().toISOString();

    const created: FacilityOperationalStatus = {
      id: nextId,
      facilityId: params.facilityId,
      status: validation.sanitized.status,
      notes: validation.sanitized.notes,
      updatedBy: params.updatedBy,
      updatedByName: params.updatedByName,
      createdAt: now,
      updatedAt: now,
    };

    this.records.push(created);
    this.saveToFile();
    return { ok: true, data: { ...created } };
  }

  public update(
    id: number,
    params: {
      status: FacilityOperationalStatusValue | string;
      notes?: string | null;
      updatedBy: string;
      updatedByName?: string;
    }
  ): {
    ok: boolean;
    data?: FacilityOperationalStatus;
    errors?: Record<string, string>;
    notFound?: boolean;
  } {
    this.ensureInitialized();
    const idx = this.records.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { ok: false, notFound: true };
    }

    const validation = validateOperationalStatusPayload({
      status: params.status,
      notes: params.notes,
    });
    if (!validation.valid || !validation.sanitized) {
      return { ok: false, errors: validation.errors };
    }

    const prev = this.records[idx];
    const prevMs = new Date(prev.updatedAt).getTime();
    const nextMs = Number.isFinite(prevMs)
      ? Math.max(Date.now(), prevMs + 1)
      : Date.now();

    const updated: FacilityOperationalStatus = {
      ...prev,
      status: validation.sanitized.status,
      notes: validation.sanitized.notes,
      updatedBy: params.updatedBy,
      updatedByName: params.updatedByName ?? prev.updatedByName,
      updatedAt: new Date(nextMs).toISOString(),
    };

    this.records[idx] = updated;
    this.saveToFile();
    return { ok: true, data: { ...updated } };
  }

  public delete(id: number): FacilityOperationalStatus | null {
    this.ensureInitialized();
    const idx = this.records.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const [deleted] = this.records.splice(idx, 1);
    this.saveToFile();
    return { ...deleted };
  }

  public resetToDefaultSeed(): void {
    this.records = DEFAULT_FACILITY_OPERATIONAL_STATUSES.map((item) => ({
      ...item,
    }));
    this.initialized = true;
    this.saveToFile();
  }
}

export const facilityOperationalStatusRepository =
  new FacilityOperationalStatusRepository();

