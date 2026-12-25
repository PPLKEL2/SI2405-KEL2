import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { hashPassword, requireRole, toPublicUser } from "../auth/security.js";
import { energyTariffRepository } from "../storage/energy-tariff-repository.js";
import { evIncentiveRepository } from "../storage/ev-incentive-repository.js";
import { userRepository } from "../storage/user-repository.js";
import { flushAndGetSyncError } from "../storage/db.js";
import type { ApplicableVehicleType, UserAccount, UserRole } from "../types/domain.js";

export const adminRegulationRouter = Router();

// PBI 09 AC 4: Endpoint baca tarif energi aktif untuk modul simulasi pengguna (Publik / Guest)
adminRegulationRouter.get(
  "/energy-tariffs/active",
  (req: Request, res: Response) => {
    const date = req.query.date
      ? String(req.query.date)
      : new Date().toISOString().slice(0, 10);
    const items = energyTariffRepository.getActiveTariffs(date);
    res.json({
      success: true,
      count: items.length,
      data: items,
    });
  }
);

// PBI 10 AC 5: Endpoint baca insentif & pajak EV aktif untuk modul simulasi pengguna (Publik / Guest)
adminRegulationRouter.get(
  "/ev-incentives/active",
  (req: Request, res: Response) => {
    const date = req.query.date
      ? String(req.query.date)
      : new Date().toISOString().slice(0, 10);
    const vehicleType = req.query.vehicleType
      ? (String(req.query.vehicleType) as ApplicableVehicleType)
      : undefined;
    const items = evIncentiveRepository.getActivePolicies(date, vehicleType);
    res.json({
      success: true,
      count: items.length,
      data: items,
    });
  }
);

// ==================== PBI 09: MANAJEMEN TARIF ENERGI (SUPERADMIN) ====================

adminRegulationRouter.get(
  "/admin/energy-tariffs",
  requireRole("SUPERADMIN"),
  (_req: Request, res: Response) => {
    const tariffs = energyTariffRepository.getAllTariffs();
    res.json({
      success: true,
      count: tariffs.length,
      data: tariffs,
    });
  }
);

adminRegulationRouter.get(
  "/admin/energy-tariffs/histories",
  requireRole("SUPERADMIN"),
  (_req: Request, res: Response) => {
    const histories = energyTariffRepository.getHistories();
    res.json({
      success: true,
      count: histories.length,
      data: histories,
    });
  }
);

adminRegulationRouter.post(
  "/admin/energy-tariffs",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const result = energyTariffRepository.createOrUpdateTariff(req.body ?? {}, author);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter tarif energi tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Parameter tarif energi berhasil disimpan.",
      data: result.data,
    });
  }
);

adminRegulationRouter.put(
  "/admin/energy-tariffs/:id",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const result = energyTariffRepository.createOrUpdateTariff(
      { ...(req.body ?? {}), id: String(req.params.id) },
      author
    );
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter perubahan tarif tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.json({
      success: true,
      message: "Parameter tarif energi berhasil diperbarui.",
      data: result.data,
    });
  }
);

adminRegulationRouter.patch(
  "/admin/energy-tariffs/:id/status",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const isActive = Boolean(req.body?.isActive);
    const updated = energyTariffRepository.setStatus(
      String(req.params.id),
      isActive,
      author
    );
    if (!updated) {
      res.status(404).json({
        success: false,
        error: "Parameter tarif energi tidak ditemukan.",
      });
      return;
    }

    res.json({
      success: true,
      message: `Tarif ${updated.name} berhasil ${
        isActive ? "diaktifkan" : "dinonaktifkan"
      }.`,
      data: updated,
    });
  }
);

// ==================== PBI 10: MANAJEMEN INSENTIF & PAJAK EV (SUPERADMIN) ====================

adminRegulationRouter.get(
  "/admin/ev-incentives",
  requireRole("SUPERADMIN"),
  (_req: Request, res: Response) => {
    const policies = evIncentiveRepository.getAllPolicies();
    res.json({
      success: true,
      count: policies.length,
      data: policies,
    });
  }
);

adminRegulationRouter.post(
  "/admin/ev-incentives",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const result = evIncentiveRepository.createOrUpdatePolicy(req.body ?? {}, author);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter kebijakan insentif tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Kebijakan insentif/pajak EV berhasil disimpan.",
      data: result.data,
    });
  }
);

adminRegulationRouter.put(
  "/admin/ev-incentives/:id",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const result = evIncentiveRepository.createOrUpdatePolicy(
      { ...(req.body ?? {}), id: String(req.params.id) },
      author
    );
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Perubahan kebijakan insentif tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.json({
      success: true,
      message: "Kebijakan insentif/pajak EV berhasil diperbarui.",
      data: result.data,
    });
  }
);

adminRegulationRouter.patch(
  "/admin/ev-incentives/:id/status",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const author = req.authSession?.name || "Superadmin";
    const isActive = Boolean(req.body?.isActive);
    const updated = evIncentiveRepository.setPolicyStatus(
      String(req.params.id),
      isActive,
      author
    );
    if (!updated) {
      res.status(404).json({
        success: false,
        error: "Kebijakan insentif/pajak EV tidak ditemukan.",
      });
      return;
    }

    res.json({
      success: true,
      message: `Kebijakan ${updated.name} berhasil ${
        isActive ? "diaktifkan" : "dinonaktifkan"
      }.`,
      data: updated,
    });
  }
);

adminRegulationRouter.delete(
  "/admin/ev-incentives/:id",
  requireRole("SUPERADMIN"),
  (req: Request, res: Response) => {
    const ok = evIncentiveRepository.deletePolicy(String(req.params.id));
    if (!ok) {
      res.status(404).json({
        success: false,
        error: "Kebijakan insentif/pajak EV tidak ditemukan.",
      });
      return;
    }
    res.json({
      success: true,
      message: "Kebijakan insentif/pajak EV berhasil dihapus.",
    });
  }
);

// ==================== MANAJEMEN AKUN USER & ADMIN MITRA (SUPERADMIN) ====================

const serializeAdminUser = (u: UserAccount) => ({
  ...toPublicUser(u),
  isActive: u.isActive,
  createdAt: u.createdAt,
});

adminRegulationRouter.get(
  "/admin/users",
  requireRole("SUPERADMIN"),
  async (req: Request, res: Response) => {
    await userRepository.syncFromDb();
    const roleFilter = req.query.role ? String(req.query.role).toUpperCase() : "";
    const q = req.query.q ? String(req.query.q).trim().toLowerCase() : "";

    let items = userRepository.getAllUsers();
    if (roleFilter === "USER" || roleFilter === "MITRA" || roleFilter === "SUPERADMIN") {
      items = items.filter((u) => u.role === roleFilter);
    }
    if (q) {
      items = items.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.organizationName || "").toLowerCase().includes(q) ||
          (u.city || "").toLowerCase().includes(q)
      );
    }

    res.json({
      success: true,
      count: items.length,
      data: items.map(serializeAdminUser),
    });
  }
);

adminRegulationRouter.post(
  "/admin/users",
  requireRole("SUPERADMIN"),
  async (req: Request, res: Response) => {
    await userRepository.syncFromDb();
    const body = req.body ?? {};
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "MITRA").toUpperCase() as UserRole;
    const organizationName = String(body.organizationName || "").trim() || undefined;
    const city = String(body.city || "").trim() || undefined;

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ success: false, error: "Nama lengkap wajib 2–100 karakter." });
      return;
    }
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) {
      res.status(400).json({ success: false, error: "Format email tidak valid." });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ success: false, error: "Kata sandi minimal 8 karakter." });
      return;
    }
    if (role !== "MITRA" && role !== "SUPERADMIN") {
      res.status(400).json({
        success: false,
        error: "Dari panel Superadmin hanya dapat membuat akun MITRA atau SUPERADMIN. Akun Pengguna mendaftar melalui halaman /register.",
      });
      return;
    }
    if (userRepository.findByEmail(email)) {
      res.status(409).json({ success: false, error: "Email sudah terdaftar." });
      return;
    }

    const prefix = role === "SUPERADMIN" ? "usr-superadmin" : "usr-mitra";
    const newUser: UserAccount = {
      id: `${prefix}-${crypto.randomBytes(4).toString("hex")}`,
      email,
      name,
      role,
      organizationName,
      city,
      passwordHash: hashPassword(password),
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    userRepository.addUser(newUser);
    const syncErr = await flushAndGetSyncError();
    if (syncErr) {
      userRepository.removeUserById(newUser.id);
      res.status(500).json({ success: false, error: `Gagal menyimpan akun ke database: ${syncErr}` });
      return;
    }

    res.status(201).json({
      success: true,
      message: `Akun ${role === "SUPERADMIN" ? "Superadmin" : "Admin Mitra"} berhasil dibuat.`,
      data: serializeAdminUser(newUser),
    });
  }
);

adminRegulationRouter.patch(
  "/admin/users/:id",
  requireRole("SUPERADMIN"),
  async (req: Request, res: Response) => {
    await userRepository.syncFromDb();
    const targetId = String(req.params.id);
    const target = userRepository.findById(targetId);
    if (!target) {
      res.status(404).json({ success: false, error: "Akun tidak ditemukan." });
      return;
    }
    if (target.id === req.authSession?.userId || target.role === "SUPERADMIN") {
      res.status(403).json({
        success: false,
        error: "Akun Superadmin tidak dapat dinonaktifkan atau diubah perannya dari sini.",
      });
      return;
    }

    const body = req.body ?? {};
    const patch: Partial<Pick<UserAccount, "name" | "role" | "organizationName" | "city" | "isActive">> = {};
    if (typeof body.isActive === "boolean") patch.isActive = body.isActive;
    if (body.role === "USER" || body.role === "MITRA") patch.role = body.role;
    if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim();
    if (typeof body.organizationName === "string") patch.organizationName = body.organizationName.trim() || undefined;
    if (typeof body.city === "string") patch.city = body.city.trim() || undefined;

    const updated = userRepository.updateUser(targetId, patch);
    if (!updated) {
      res.status(404).json({ success: false, error: "Akun tidak ditemukan." });
      return;
    }
    await flushAndGetSyncError();
    res.json({
      success: true,
      message: `Akun ${updated.name} berhasil diperbarui.`,
      data: serializeAdminUser(updated),
    });
  }
);

adminRegulationRouter.delete(
  "/admin/users/:id",
  requireRole("SUPERADMIN"),
  async (req: Request, res: Response) => {
    await userRepository.syncFromDb();
    const targetId = String(req.params.id);
    const target = userRepository.findById(targetId);
    if (!target) {
      res.status(404).json({ success: false, error: "Akun tidak ditemukan." });
      return;
    }
    if (target.id === req.authSession?.userId || target.role === "SUPERADMIN") {
      res.status(403).json({ success: false, error: "Akun Superadmin tidak dapat dihapus." });
      return;
    }

    userRepository.deleteUser(targetId);
    await flushAndGetSyncError();
    res.json({
      success: true,
      message: `Akun ${target.name} berhasil dihapus.`,
    });
  }
);

