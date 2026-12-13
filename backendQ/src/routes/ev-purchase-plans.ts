import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../auth/security.js";
import { evModelRepository } from "../storage/ev-model-repository.js";
import { evPurchasePlanRepository } from "../storage/ev-purchase-plan-repository.js";

const VALID_STATUSES = ["Menabung", "Siap Test Drive", "Siap Beli"] as const;
const VALID_SCHEMES = ["DP", "CASH"] as const;
const TARGET_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const numericPreprocess = (val: unknown) => {
  if (val === undefined || val === null) return undefined;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? Number.NaN : Number(trimmed);
  }
  return val;
};

const savedFundSchema = z.preprocess(
  numericPreprocess,
  z
    .number({ invalid_type_error: "Dana terkumpul harus berupa angka yang valid." })
    .finite("Dana terkumpul harus berupa angka yang valid.")
    .min(0, "Dana terkumpul tidak boleh bernilai negatif.")
);

const positiveAmountSchema = z.preprocess(
  numericPreprocess,
  z
    .number({ invalid_type_error: "Nominal harus berupa angka yang valid." })
    .finite("Nominal harus berupa angka yang valid.")
    .positive("Nominal harus lebih besar dari 0.")
);

const dpPercentSchema = z.preprocess(
  numericPreprocess,
  z
    .number({ invalid_type_error: "Persentase DP harus berupa angka." })
    .finite("Persentase DP harus berupa angka.")
    .min(1, "Persentase DP minimal 1%.")
    .max(100, "Persentase DP maksimal 100%.")
);

const durationMonthsSchema = z.preprocess(
  numericPreprocess,
  z
    .number({ invalid_type_error: "Kurun waktu menabung harus berupa angka bulan." })
    .int("Kurun waktu menabung harus berupa bilangan bulat bulan.")
    .min(1, "Kurun waktu menabung minimal 1 bulan.")
    .max(120, "Kurun waktu menabung maksimal 120 bulan.")
);

const createPlanSchema = z.object({
  planTitle: z
    .string({ required_error: "Judul rencana wajib diisi." })
    .trim()
    .min(3, "Judul rencana minimal 3 karakter.")
    .max(120, "Judul rencana maksimal 120 karakter."),
  evModelId: z
    .string({ required_error: "Unit EV wajib dipilih." })
    .trim()
    .min(1, "Unit EV wajib dipilih."),
  purchaseScheme: z.enum(VALID_SCHEMES).optional().default("CASH"),
  dpPercent: dpPercentSchema.optional(),
  targetAmountIdr: positiveAmountSchema.optional(),
  durationMonths: durationMonthsSchema.optional().default(12),
  savedFundIdr: savedFundSchema,
  status: z.enum(VALID_STATUSES).optional().default("Menabung"),
  notes: z.string().trim().max(1000, "Catatan maksimal 1.000 karakter.").optional().default(""),
});

const updatePlanSchema = z
  .object({
    planTitle: z
      .string()
      .trim()
      .min(3, "Judul rencana minimal 3 karakter.")
      .max(120, "Judul rencana maksimal 120 karakter.")
      .optional(),
    purchaseScheme: z.enum(VALID_SCHEMES).optional(),
    dpPercent: dpPercentSchema.optional(),
    targetAmountIdr: positiveAmountSchema.optional(),
    durationMonths: durationMonthsSchema.optional(),
    savedFundIdr: savedFundSchema.optional(),
    targetPurchaseMonth: z
      .string()
      .trim()
      .regex(TARGET_MONTH_REGEX, "Format target bulan harus YYYY-MM (contoh: 2027-06).")
      .optional(),
    status: z.enum(VALID_STATUSES).optional(),
    notes: z.string().trim().max(1000, "Catatan maksimal 1.000 karakter.").optional(),
  })
  .refine(
    (data) =>
      data.planTitle !== undefined ||
      data.purchaseScheme !== undefined ||
      data.dpPercent !== undefined ||
      data.targetAmountIdr !== undefined ||
      data.durationMonths !== undefined ||
      data.savedFundIdr !== undefined ||
      data.targetPurchaseMonth !== undefined ||
      data.status !== undefined ||
      data.notes !== undefined,
    { message: "Minimal satu kolom harus diperbarui." }
  );

const depositSchema = z.object({
  amountIdr: z.preprocess(
    numericPreprocess,
    z
      .number({ invalid_type_error: "Nominal setoran harus berupa angka yang valid." })
      .finite("Nominal setoran harus berupa angka yang valid.")
      .positive("Nominal setoran harus lebih besar dari Rp 0.")
  ),
});

export const evPurchasePlansRouter = Router();

// READ: Daftar rencana pembelian EV milik user login
evPurchasePlansRouter.get(
  "/ev-plans",
  requireAuth,
  (req: Request, res: Response) => {
    const userId = req.authSession!.userId;
    const plans = evPurchasePlanRepository.listByUser(userId);
    res.json({
      success: true,
      data: plans,
      timestamp: new Date().toISOString(),
    });
  }
);

// CREATE: Tambah rencana pembelian EV baru untuk user login
evPurchasePlansRouter.post(
  "/ev-plans",
  requireAuth,
  (req: Request, res: Response) => {
    const parsed = createPlanSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const firstErr =
        parsed.error.issues[0]?.message || "Parameter rencana pembelian EV tidak valid.";
      res.status(400).json({
        success: false,
        code: "INVALID_EV_PLAN_INPUT",
        error: firstErr,
      });
      return;
    }

    const {
      planTitle,
      evModelId,
      purchaseScheme,
      dpPercent,
      targetAmountIdr,
      durationMonths,
      savedFundIdr,
      status,
      notes,
    } = parsed.data;

    const evModel = evModelRepository.getById(evModelId);
    if (!evModel || !evModel.isActive) {
      res.status(400).json({
        success: false,
        code: "EV_MODEL_NOT_ACTIVE",
        error: "Unit EV yang dipilih tidak ditemukan atau sedang tidak aktif di katalog.",
      });
      return;
    }

    const effectiveDpPercent = purchaseScheme === "DP" ? dpPercent ?? 20 : undefined;
    const resolvedTargetAmountIdr =
      purchaseScheme === "CASH"
        ? evModel.otrPriceIdr
        : targetAmountIdr !== undefined
        ? Math.round(targetAmountIdr)
        : Math.round(evModel.otrPriceIdr * ((effectiveDpPercent ?? 20) / 100));

    const userId = req.authSession!.userId;
    const activePlan = evPurchasePlanRepository.findActiveByUser(userId);
    if (activePlan) {
      res.status(400).json({
        success: false,
        code: "ACTIVE_PLAN_EXISTS",
        error:
          "Selesaikan atau tandai tercapai rencana tabungan yang sedang berjalan terlebih dahulu sebelum menambah kendaraan baru.",
      });
      return;
    }

    const created = evPurchasePlanRepository.create(userId, {
      evModelId: evModel.id,
      evBrand: evModel.brand,
      evModelName: evModel.modelName,
      evOtrPriceIdr: evModel.otrPriceIdr,
      planTitle,
      purchaseScheme,
      dpPercent: effectiveDpPercent,
      targetAmountIdr: resolvedTargetAmountIdr,
      durationMonths,
      savedFundIdr,
      status,
      notes,
    });

    res.status(201).json({
      success: true,
      data: created,
      timestamp: new Date().toISOString(),
    });
  }
);

// UPDATE: Perbarui rencana pembelian EV milik user login
evPurchasePlansRouter.put(
  "/ev-plans/:id",
  requireAuth,
  (req: Request, res: Response) => {
    const parsed = updatePlanSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const firstErr =
        parsed.error.issues[0]?.message || "Parameter pembaruan rencana EV tidak valid.";
      res.status(400).json({
        success: false,
        code: "INVALID_EV_PLAN_UPDATE",
        error: firstErr,
      });
      return;
    }

    const userId = req.authSession!.userId;
    const updated = evPurchasePlanRepository.updateForUser(
      String(req.params.id),
      userId,
      parsed.data
    );

    if (!updated) {
      res.status(404).json({
        success: false,
        code: "EV_PLAN_NOT_FOUND",
        error: "Rencana pembelian EV tidak ditemukan atau bukan milik akun Anda.",
      });
      return;
    }

    res.json({
      success: true,
      data: updated,
      timestamp: new Date().toISOString(),
    });
  }
);

// DEPOSIT: Tambah setoran tabungan cepat pada rencana pembelian EV milik user login
evPurchasePlansRouter.patch(
  "/ev-plans/:id/deposit",
  requireAuth,
  (req: Request, res: Response) => {
    const parsed = depositSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const firstErr =
        parsed.error.issues[0]?.message || "Nominal setoran tabungan tidak valid.";
      res.status(400).json({
        success: false,
        code: "INVALID_DEPOSIT_AMOUNT",
        error: firstErr,
      });
      return;
    }

    const userId = req.authSession!.userId;
    const updated = evPurchasePlanRepository.depositForUser(
      String(req.params.id),
      userId,
      parsed.data.amountIdr
    );

    if (!updated) {
      res.status(404).json({
        success: false,
        code: "EV_PLAN_NOT_FOUND",
        error: "Rencana pembelian EV tidak ditemukan atau bukan milik akun Anda.",
      });
      return;
    }

    res.json({
      success: true,
      data: updated,
      timestamp: new Date().toISOString(),
    });
  }
);

// COMPLETE: Konfirmasi rencana pembelian EV telah selesai & pindahkan ke riwayat
evPurchasePlansRouter.patch(
  "/ev-plans/:id/complete",
  requireAuth,
  (req: Request, res: Response) => {
    const userId = req.authSession!.userId;
    const result = evPurchasePlanRepository.completeForUser(
      String(req.params.id),
      userId
    );

    if (!result.ok) {
      if (result.code === "NOT_FOUND") {
        res.status(404).json({
          success: false,
          code: "EV_PLAN_NOT_FOUND",
          error: "Rencana pembelian EV tidak ditemukan atau bukan milik akun Anda.",
        });
        return;
      }

      res.status(400).json({
        success: false,
        code: "TARGET_NOT_REACHED",
        error: "Target dana tabungan belum mencapai 100%.",
      });
      return;
    }

    res.json({
      success: true,
      data: result.data,
      timestamp: new Date().toISOString(),
    });
  }
);

// DELETE: Hapus rencana pembelian EV milik user login
evPurchasePlansRouter.delete(
  "/ev-plans/:id",
  requireAuth,
  (req: Request, res: Response) => {
    const userId = req.authSession!.userId;
    const deleted = evPurchasePlanRepository.deleteForUser(
      String(req.params.id),
      userId
    );

    if (!deleted) {
      res.status(404).json({
        success: false,
        code: "EV_PLAN_NOT_FOUND",
        error: "Rencana pembelian EV tidak ditemukan atau bukan milik akun Anda.",
      });
      return;
    }

    res.json({
      success: true,
      data: {
        id: String(req.params.id),
        deleted: true,
      },
      timestamp: new Date().toISOString(),
    });
  }
);
