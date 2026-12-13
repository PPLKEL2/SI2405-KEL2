import fs from "node:fs";
import { dataStore } from "./db.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { HomeChargerInput, HomeChargerProduct } from "../types/domain.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "../../data");
const HOME_CHARGERS_FILE = path.join(DATA_DIR, "home-chargers.json");

const MAX_HOME_CHARGER_KW = 50;
const MAX_DEVICE_PRICE_IDR = 1_000_000_000;

export const DEFAULT_HOME_CHARGERS: HomeChargerProduct[] = [
  {
    id: "hc-abb-terra-w7",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "ABB",
    modelName: "Terra AC Wallbox W7-G5",
    chargerPowerKw: 7.4,
    connectorType: "Type 2",
    devicePriceIdr: 14500000,
    dataSource: "Katalog Resmi Nusantara EV Hub 2026",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-schneider-evlink-74",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "Schneider Electric",
    modelName: "EVlink Home 7.4 kW",
    chargerPowerKw: 7.4,
    connectorType: "Type 2",
    devicePriceIdr: 12800000,
    dataSource: "Daftar Harga Resmi Mitra 2026",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-starcharge-portable-22",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "StarCharge",
    modelName: "Portable EVSE 10A",
    chargerPowerKw: 2.2,
    connectorType: "Type 2 / Schuko Portable",
    devicePriceIdr: 3450000,
    dataSource: "Brosur Pabrikan StarCharge Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-wallbox-pulsar-11",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "Wallbox",
    modelName: "Pulsar Plus 11 kW",
    chargerPowerKw: 11.0,
    connectorType: "Type 2 (3-Phase)",
    devicePriceIdr: 19200000,
    dataSource: "Katalog Resmi Nusantara EV Hub 2026",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-polytron-portable-450w",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "Polytron",
    modelName: "Portable Standard Charger 450W (Fox-S / Fox 200)",
    chargerPowerKw: 0.45,
    connectorType: "AC Portable / Schuko",
    devicePriceIdr: 1250000,
    dataSource: "Katalog Resmi Polytron EV Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-polytron-portable-900w",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "Polytron",
    modelName: "Portable Standard Charger 900W (Fox-R / Fox 350 / Fox 500)",
    chargerPowerKw: 0.9,
    connectorType: "AC Portable / Schuko",
    devicePriceIdr: 1850000,
    dataSource: "Katalog Resmi Polytron EV Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-polytron-fast-25a",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "Polytron",
    modelName: "Adjustable Portable Fast Charging 25A",
    chargerPowerKw: 1.8,
    connectorType: "AC Portable / Schuko (7A–25A)",
    devicePriceIdr: 3200000,
    dataSource: "Katalog Resmi Polytron EV Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-alva-aics-500w",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "ALVA",
    modelName: "AICS Home Charger 500W (ALVA N3)",
    chargerPowerKw: 0.5,
    connectorType: "AC Portable / Schuko (AICS)",
    devicePriceIdr: 1650000,
    dataSource: "Katalog Resmi ALVA Auto Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-alva-standard-840w",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "ALVA",
    modelName: "Home Charger Standard 840W (ALVA One)",
    chargerPowerKw: 0.84,
    connectorType: "AC Portable / Schuko",
    devicePriceIdr: 2100000,
    dataSource: "Katalog Resmi ALVA Auto Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "hc-alva-cervo-1100w",
    ownerMitraId: "usr-mitra-01",
    ownerMitraName: "Nusantara EV Hub & Dealership",
    brand: "ALVA",
    modelName: "Home Charger Dual Battery 1.1 kW (ALVA Cervo)",
    chargerPowerKw: 1.1,
    connectorType: "AC Portable / Schuko",
    devicePriceIdr: 2650000,
    dataSource: "Katalog Resmi ALVA Auto Indonesia",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

function parseNumericField(raw: unknown): { empty: boolean; value: number } {
  if (raw === undefined || raw === null) return { empty: true, value: NaN };
  if (typeof raw === "number") return { empty: false, value: raw };
  const trimmed = String(raw).trim();
  if (trimmed === "") return { empty: true, value: NaN };
  const normalized = trimmed.replace(",", ".");
  return { empty: false, value: Number(normalized) };
}

export interface HomeChargerValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: Omit<
    HomeChargerProduct,
    "id" | "ownerMitraId" | "ownerMitraName" | "createdAt" | "updatedAt"
  >;
}

export function validateHomeChargerInput(
  input: Partial<HomeChargerInput>
): HomeChargerValidationResult {
  const errors: Record<string, string> = {};

  const brand = String(input.brand ?? "").trim();
  const modelName = String(input.modelName ?? "").trim();
  const connectorType = String(input.connectorType ?? "").trim();
  const dataSource = String(input.dataSource ?? "").trim();
  const power = parseNumericField(input.chargerPowerKw);
  const price = parseNumericField(input.devicePriceIdr);

  if (!brand) {
    errors.brand = "Merek home charger wajib diisi.";
  }
  if (!modelName) {
    errors.modelName = "Model home charger wajib diisi.";
  }
  if (!connectorType) {
    errors.connectorType = "Tipe konektor wajib diisi.";
  }
  if (!dataSource) {
    errors.dataSource = "Sumber data produk wajib diisi.";
  }

  if (power.empty) {
    errors.chargerPowerKw = "Daya charger (kW) wajib diisi.";
  } else if (!Number.isFinite(power.value) || power.value <= 0) {
    errors.chargerPowerKw = "Daya charger (kW) harus berupa angka lebih besar dari 0.";
  } else if (power.value > MAX_HOME_CHARGER_KW) {
    errors.chargerPowerKw = `Daya home charger maksimal ${MAX_HOME_CHARGER_KW} kW.`;
  }

  if (price.empty) {
    errors.devicePriceIdr = "Harga perangkat wajib diisi.";
  } else if (!Number.isFinite(price.value) || price.value <= 0) {
    errors.devicePriceIdr = "Harga perangkat harus berupa angka lebih besar dari 0.";
  } else if (price.value > MAX_DEVICE_PRICE_IDR) {
    errors.devicePriceIdr = "Harga perangkat maksimal Rp 1.000.000.000.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      brand,
      modelName,
      chargerPowerKw: Math.round(power.value * 100) / 100,
      connectorType,
      devicePriceIdr: Math.round(price.value),
      dataSource,
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
    },
  };
}

class HomeChargerRepository {
  private items: HomeChargerProduct[] = [];
  private initialized = false;

  private ensureInitialized(): void {
    if (this.initialized) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (dataStore.exists(HOME_CHARGERS_FILE)) {
      try {
        const raw = dataStore.read(HOME_CHARGERS_FILE);
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.items = parsed;
          this.initialized = true;
          return;
        }
      } catch {
        // fallback ke seed bawaan bila JSON korup
      }
    }
    this.items = DEFAULT_HOME_CHARGERS.map((item) => ({ ...item }));
    this.saveToFile();
    this.initialized = true;
  }

  private saveToFile(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    dataStore.write(HOME_CHARGERS_FILE, JSON.stringify(this.items, null, 2));
  }

  public listActive(): HomeChargerProduct[] {
    this.ensureInitialized();
    return this.items
      .filter((item) => item.isActive)
      .sort((a, b) => a.chargerPowerKw - b.chargerPowerKw || a.devicePriceIdr - b.devicePriceIdr)
      .map((item) => ({ ...item }));
  }

  public listByOwner(ownerMitraId: string): HomeChargerProduct[] {
    this.ensureInitialized();
    return this.items
      .filter((item) => item.ownerMitraId === ownerMitraId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((item) => ({ ...item }));
  }

  public getById(id: string): HomeChargerProduct | undefined {
    this.ensureInitialized();
    const found = this.items.find((item) => item.id === id);
    return found ? { ...found } : undefined;
  }

  public create(
    input: Partial<HomeChargerInput>,
    owner: { userId: string; ownerName: string }
  ): {
    ok: boolean;
    data?: HomeChargerProduct;
    errors?: Record<string, string>;
  } {
    this.ensureInitialized();
    const check = validateHomeChargerInput(input);
    if (!check.valid || !check.sanitized) {
      return { ok: false, errors: check.errors };
    }

    const now = new Date().toISOString();
    const slug = `${check.sanitized.brand}-${check.sanitized.modelName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 36);

    const record: HomeChargerProduct = {
      id: `hc-${slug || "produk"}-${Date.now().toString(36)}`,
      ownerMitraId: owner.userId,
      ownerMitraName: owner.ownerName,
      ...check.sanitized,
      createdAt: now,
      updatedAt: now,
    };

    this.items.push(record);
    this.saveToFile();
    return { ok: true, data: { ...record } };
  }

  public update(
    id: string,
    input: Partial<HomeChargerInput>,
    ownerMitraId: string
  ): {
    ok: boolean;
    notFound?: boolean;
    forbidden?: boolean;
    data?: HomeChargerProduct;
    errors?: Record<string, string>;
  } {
    this.ensureInitialized();
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx < 0) return { ok: false, notFound: true };
    if (this.items[idx].ownerMitraId !== ownerMitraId) {
      return { ok: false, forbidden: true };
    }

    const check = validateHomeChargerInput({
      ...this.items[idx],
      ...input,
    });
    if (!check.valid || !check.sanitized) {
      return { ok: false, errors: check.errors };
    }

    const updated: HomeChargerProduct = {
      ...this.items[idx],
      ...check.sanitized,
      updatedAt: new Date().toISOString(),
    };

    this.items[idx] = updated;
    this.saveToFile();
    return { ok: true, data: { ...updated } };
  }

  public setActiveStatus(
    id: string,
    isActive: boolean,
    ownerMitraId: string
  ): {
    ok: boolean;
    notFound?: boolean;
    forbidden?: boolean;
    data?: HomeChargerProduct;
  } {
    this.ensureInitialized();
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx < 0) return { ok: false, notFound: true };
    if (this.items[idx].ownerMitraId !== ownerMitraId) {
      return { ok: false, forbidden: true };
    }

    this.items[idx] = {
      ...this.items[idx],
      isActive,
      updatedAt: new Date().toISOString(),
    };
    this.saveToFile();
    return { ok: true, data: { ...this.items[idx] } };
  }

  public delete(
    id: string,
    ownerMitraId: string
  ): { ok: boolean; notFound?: boolean; forbidden?: boolean } {
    this.ensureInitialized();
    const idx = this.items.findIndex((item) => item.id === id);
    if (idx < 0) return { ok: false, notFound: true };
    if (this.items[idx].ownerMitraId !== ownerMitraId) {
      return { ok: false, forbidden: true };
    }

    this.items.splice(idx, 1);
    this.saveToFile();
    return { ok: true };
  }

  public resetToDefaultSeed(): void {
    this.items = DEFAULT_HOME_CHARGERS.map((item) => ({ ...item }));
    this.initialized = true;
    this.saveToFile();
  }
}

export const homeChargerRepository = new HomeChargerRepository();
