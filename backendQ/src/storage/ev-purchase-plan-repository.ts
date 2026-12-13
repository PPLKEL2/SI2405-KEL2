import crypto from "node:crypto";
import fs from "node:fs";
import { dataStore } from "./db.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  EvPurchasePlan,
  EvPurchasePlanStatus,
  EvPurchasePlanWithProgress,
  EvPurchaseScheme,
} from "../types/domain.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "../../data");
const PLANS_FILE = path.join(DATA_DIR, "ev-purchase-plans.json");

export interface CreateEvPurchasePlanRecord {
  evModelId: string;
  evBrand: string;
  evModelName: string;
  evOtrPriceIdr: number;
  planTitle: string;
  purchaseScheme: EvPurchaseScheme;
  dpPercent?: number;
  targetAmountIdr: number;
  durationMonths: number;
  savedFundIdr: number;
  status: EvPurchasePlanStatus;
  notes: string;
}

export interface UpdateEvPurchasePlanRecord {
  planTitle?: string;
  purchaseScheme?: EvPurchaseScheme;
  dpPercent?: number;
  targetAmountIdr?: number;
  durationMonths?: number;
  savedFundIdr?: number;
  targetPurchaseMonth?: string;
  status?: EvPurchasePlanStatus;
  notes?: string;
}

export function computeTargetPurchaseMonth(
  durationMonths: number,
  referenceDate = new Date()
): string {
  const safeDuration =
    Number.isFinite(durationMonths) && durationMonths >= 1
      ? Math.min(120, Math.round(durationMonths))
      : 12;
  const target = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + safeDuration,
    1
  );
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function normalizeLegacyPlan(raw: Partial<EvPurchasePlan>): EvPurchasePlan {
  const evOtrPriceIdr =
    typeof raw.evOtrPriceIdr === "number" &&
    Number.isFinite(raw.evOtrPriceIdr) &&
    raw.evOtrPriceIdr >= 0
      ? Math.round(raw.evOtrPriceIdr)
      : 0;

  const purchaseScheme: EvPurchaseScheme =
    raw.purchaseScheme === "DP" ? "DP" : "CASH";

  const dpPercent =
    purchaseScheme === "DP"
      ? typeof raw.dpPercent === "number" &&
        Number.isFinite(raw.dpPercent) &&
        raw.dpPercent > 0 &&
        raw.dpPercent <= 100
        ? raw.dpPercent
        : 20
      : undefined;

  const targetAmountIdr =
    typeof raw.targetAmountIdr === "number" &&
    Number.isFinite(raw.targetAmountIdr) &&
    raw.targetAmountIdr > 0
      ? Math.round(raw.targetAmountIdr)
      : purchaseScheme === "DP"
      ? Math.round(evOtrPriceIdr * ((dpPercent ?? 20) / 100))
      : evOtrPriceIdr;

  const durationMonths =
    typeof raw.durationMonths === "number" &&
    Number.isFinite(raw.durationMonths) &&
    raw.durationMonths >= 1 &&
    raw.durationMonths <= 120
      ? Math.round(raw.durationMonths)
      : 12;

  const savedFundIdr =
    typeof raw.savedFundIdr === "number" &&
    Number.isFinite(raw.savedFundIdr) &&
    raw.savedFundIdr >= 0
      ? Math.round(raw.savedFundIdr)
      : 0;

  const targetPurchaseMonth =
    typeof raw.targetPurchaseMonth === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.targetPurchaseMonth)
      ? raw.targetPurchaseMonth
      : computeTargetPurchaseMonth(durationMonths);

  const status: EvPurchasePlanStatus =
    raw.status === "Siap Test Drive" || raw.status === "Siap Beli"
      ? raw.status
      : "Menabung";

  const now = new Date().toISOString();
  const isCompleted = raw.isCompleted === true;
  const completedAt =
    isCompleted && typeof raw.completedAt === "string" && raw.completedAt.trim()
      ? raw.completedAt
      : undefined;

  return {
    id: String(raw.id || `plan-${Date.now()}`),
    userId: String(raw.userId || ""),
    evModelId: String(raw.evModelId || ""),
    evBrand: String(raw.evBrand || ""),
    evModelName: String(raw.evModelName || ""),
    evOtrPriceIdr,
    planTitle: String(raw.planTitle || ""),
    purchaseScheme,
    ...(dpPercent !== undefined ? { dpPercent } : {}),
    targetAmountIdr,
    durationMonths,
    savedFundIdr,
    targetPurchaseMonth,
    status,
    notes: typeof raw.notes === "string" ? raw.notes : "",
    isCompleted,
    ...(completedAt ? { completedAt } : {}),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now,
  };
}

export function enrichPlan(rawPlan: Partial<EvPurchasePlan>): EvPurchasePlanWithProgress {
  const plan = normalizeLegacyPlan(rawPlan);
  const targetAmount = plan.targetAmountIdr > 0 ? plan.targetAmountIdr : plan.evOtrPriceIdr;
  const remainingBudgetIdr = Math.max(0, Math.round(targetAmount - plan.savedFundIdr));
  const fundingProgressPercent =
    targetAmount > 0
      ? Math.min(100, Number(((plan.savedFundIdr / targetAmount) * 100).toFixed(2)))
      : 0;
  const recommendedMonthlySavingIdr =
    plan.durationMonths > 0
      ? Math.ceil(remainingBudgetIdr / plan.durationMonths)
      : remainingBudgetIdr;

  return {
    ...plan,
    remainingBudgetIdr,
    fundingProgressPercent,
    recommendedMonthlySavingIdr,
  };
}

class EvPurchasePlanRepository {
  private ensureFile(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!dataStore.exists(PLANS_FILE)) {
      dataStore.write(PLANS_FILE, "[]\n");
    }
  }

  private readAll(): EvPurchasePlan[] {
    this.ensureFile();
    try {
      const raw = dataStore.read(PLANS_FILE).trim();
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.map((item) => normalizeLegacyPlan(item as Partial<EvPurchasePlan>))
        : [];
    } catch {
      return [];
    }
  }

  private writeAll(records: EvPurchasePlan[]): void {
    this.ensureFile();
    dataStore.write(PLANS_FILE, `${JSON.stringify(records, null, 2)}\n`);
  }

  listByUser(userId: string): EvPurchasePlanWithProgress[] {
    return this.readAll()
      .filter((plan) => plan.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(enrichPlan);
  }

  findByIdForUser(id: string, userId: string): EvPurchasePlanWithProgress | null {
    const found = this.readAll().find(
      (plan) => plan.id === id && plan.userId === userId
    );
    return found ? enrichPlan(found) : null;
  }

  findActiveByUser(userId: string): EvPurchasePlanWithProgress | null {
    const found = this.readAll().find(
      (plan) => plan.userId === userId && plan.isCompleted !== true
    );
    return found ? enrichPlan(found) : null;
  }

  create(
    userId: string,
    input: CreateEvPurchasePlanRecord
  ): EvPurchasePlanWithProgress {
    const records = this.readAll();
    const now = new Date();
    const nowIso = now.toISOString();
    const randomPart = crypto.randomBytes(3).toString("hex");
    const durationMonths = Math.max(1, Math.min(120, Math.round(input.durationMonths)));

    const newPlan: EvPurchasePlan = {
      id: `plan-${Date.now()}-${randomPart}`,
      userId,
      evModelId: input.evModelId,
      evBrand: input.evBrand,
      evModelName: input.evModelName,
      evOtrPriceIdr: Math.round(input.evOtrPriceIdr),
      planTitle: input.planTitle.trim(),
      purchaseScheme: input.purchaseScheme,
      ...(input.purchaseScheme === "DP"
        ? { dpPercent: input.dpPercent ?? 20 }
        : {}),
      targetAmountIdr: Math.round(input.targetAmountIdr),
      durationMonths,
      savedFundIdr: Math.round(input.savedFundIdr),
      targetPurchaseMonth: computeTargetPurchaseMonth(durationMonths, now),
      status:
        Math.round(input.savedFundIdr) >= Math.round(input.targetAmountIdr)
          ? "Siap Beli"
          : "Menabung",
      notes: input.notes.trim(),
      isCompleted: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    records.push(newPlan);
    this.writeAll(records);
    return enrichPlan(newPlan);
  }

  updateForUser(
    id: string,
    userId: string,
    patch: UpdateEvPurchasePlanRecord
  ): EvPurchasePlanWithProgress | null {
    const records = this.readAll();
    const idx = records.findIndex(
      (plan) => plan.id === id && plan.userId === userId
    );
    if (idx < 0) return null;

    const current = normalizeLegacyPlan(records[idx]);
    const now = new Date();

    const nextScheme: EvPurchaseScheme =
      patch.purchaseScheme !== undefined
        ? patch.purchaseScheme
        : current.purchaseScheme;

    const nextDpPercent =
      nextScheme === "DP"
        ? patch.dpPercent !== undefined
          ? patch.dpPercent
          : current.dpPercent ?? 20
        : undefined;

    let nextTargetAmountIdr = current.targetAmountIdr;
    if (nextScheme === "CASH") {
      nextTargetAmountIdr = current.evOtrPriceIdr;
    } else if (patch.targetAmountIdr !== undefined) {
      nextTargetAmountIdr = Math.round(patch.targetAmountIdr);
    } else if (
      patch.purchaseScheme === "DP" ||
      patch.dpPercent !== undefined
    ) {
      nextTargetAmountIdr = Math.round(
        current.evOtrPriceIdr * ((nextDpPercent ?? 20) / 100)
      );
    }

    const nextDurationMonths =
      patch.durationMonths !== undefined
        ? Math.max(1, Math.min(120, Math.round(patch.durationMonths)))
        : current.durationMonths;

    const nextTargetPurchaseMonth =
      patch.durationMonths !== undefined
        ? computeTargetPurchaseMonth(nextDurationMonths, now)
        : patch.targetPurchaseMonth !== undefined
        ? patch.targetPurchaseMonth.trim()
        : current.targetPurchaseMonth;

    const nextSavedFundIdr =
      patch.savedFundIdr !== undefined
        ? Math.round(patch.savedFundIdr)
        : current.savedFundIdr;

    const updated: EvPurchasePlan = {
      ...current,
      planTitle:
        patch.planTitle !== undefined ? patch.planTitle.trim() : current.planTitle,
      purchaseScheme: nextScheme,
      ...(nextDpPercent !== undefined ? { dpPercent: nextDpPercent } : { dpPercent: undefined }),
      targetAmountIdr: nextTargetAmountIdr,
      durationMonths: nextDurationMonths,
      savedFundIdr: nextSavedFundIdr,
      targetPurchaseMonth: nextTargetPurchaseMonth,
      status: nextSavedFundIdr >= nextTargetAmountIdr ? "Siap Beli" : "Menabung",
      notes: patch.notes !== undefined ? patch.notes.trim() : current.notes,
      updatedAt: now.toISOString(),
    };

    if (nextScheme === "CASH") {
      delete updated.dpPercent;
    }

    records[idx] = updated;
    this.writeAll(records);
    return enrichPlan(updated);
  }

  depositForUser(
    id: string,
    userId: string,
    amountIdr: number
  ): EvPurchasePlanWithProgress | null {
    const records = this.readAll();
    const idx = records.findIndex(
      (plan) => plan.id === id && plan.userId === userId
    );
    if (idx < 0) return null;

    const current = normalizeLegacyPlan(records[idx]);
    const nextSavedFundIdr = current.savedFundIdr + Math.round(amountIdr);
    const nextStatus: EvPurchasePlanStatus =
      nextSavedFundIdr >= current.targetAmountIdr ? "Siap Beli" : current.status;

    const updated: EvPurchasePlan = {
      ...current,
      savedFundIdr: nextSavedFundIdr,
      status: nextStatus,
      // Tetap aktif sampai pengguna menekan konfirmasi "Sudah Tercapai"
      isCompleted: current.isCompleted,
      updatedAt: new Date().toISOString(),
    };

    records[idx] = updated;
    this.writeAll(records);
    return enrichPlan(updated);
  }

  completeForUser(
    id: string,
    userId: string
  ):
    | { ok: true; data: EvPurchasePlanWithProgress }
    | { ok: false; code: "NOT_FOUND" | "TARGET_NOT_REACHED" } {
    const records = this.readAll();
    const idx = records.findIndex(
      (plan) => plan.id === id && plan.userId === userId
    );
    if (idx < 0) {
      return { ok: false, code: "NOT_FOUND" };
    }

    const current = normalizeLegacyPlan(records[idx]);
    if (current.savedFundIdr < current.targetAmountIdr) {
      return { ok: false, code: "TARGET_NOT_REACHED" };
    }

    const nowIso = new Date().toISOString();
    const updated: EvPurchasePlan = {
      ...current,
      status: "Siap Beli",
      isCompleted: true,
      completedAt: current.completedAt || nowIso,
      updatedAt: nowIso,
    };

    records[idx] = updated;
    this.writeAll(records);
    return { ok: true, data: enrichPlan(updated) };
  }

  deleteForUser(id: string, userId: string): boolean {
    const records = this.readAll();
    const next = records.filter(
      (plan) => !(plan.id === id && plan.userId === userId)
    );
    if (next.length === records.length) return false;
    this.writeAll(next);
    return true;
  }
}

export const evPurchasePlanRepository = new EvPurchasePlanRepository();
