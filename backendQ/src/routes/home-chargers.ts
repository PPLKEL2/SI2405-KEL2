import { Router, type Request, type Response } from "express";
import { requireRole } from "../auth/security.js";
import { homeChargerRepository } from "../storage/home-charger-repository.js";

export const homeChargersRouter = Router();

// PBI 27 -> PBI 19: Daftar Home Charger AKTIF untuk pilihan simulasi Home Charging Planner
// Selalu hanya mengembalikan produk aktif agar produk nonaktif/terhapus tidak bisa dipilih.
homeChargersRouter.get("/home-chargers", (_req: Request, res: Response) => {
  const items = homeChargerRepository.listActive();
  res.json({
    success: true,
    count: items.length,
    data: items,
  });
});

// PBI 27 (KEL2-222 & KEL2-225): Daftar Home Charger milik Admin Mitra yang sedang login
homeChargersRouter.get(
  "/mitra/home-chargers",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const ownerMitraId = req.authSession!.userId;
    const items = homeChargerRepository.listByOwner(ownerMitraId);
    res.json({
      success: true,
      count: items.length,
      data: items,
    });
  }
);

// PBI 27 (KEL2-222 & KEL2-225): Detail Home Charger milik Admin Mitra
homeChargersRouter.get(
  "/mitra/home-chargers/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const item = homeChargerRepository.getById(String(req.params.id));
    if (!item) {
      res.status(404).json({
        success: false,
        error: "Produk home charger tidak ditemukan.",
      });
      return;
    }
    if (item.ownerMitraId !== req.authSession!.userId) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_OWNERSHIP",
        error: "Anda tidak memiliki izin untuk melihat produk home charger milik mitra lain.",
      });
      return;
    }
    res.json({
      success: true,
      data: item,
    });
  }
);

// PBI 27 (KEL2-221 & KEL2-223): Tambah Home Charger baru milik Admin Mitra
homeChargersRouter.post(
  "/mitra/home-chargers",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const session = req.authSession!;
    const result = homeChargerRepository.create(req.body ?? {}, {
      userId: session.userId,
      ownerName: session.organizationName || session.name,
    });

    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Data produk home charger tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: "Produk home charger berhasil ditambahkan ke katalog.",
      data: result.data,
    });
  }
);

// PBI 27 (KEL2-223 & KEL2-225): Ubah Home Charger milik Admin Mitra
homeChargersRouter.put(
  "/mitra/home-chargers/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const result = homeChargerRepository.update(
      String(req.params.id),
      req.body ?? {},
      req.authSession!.userId
    );

    if (result.notFound) {
      res.status(404).json({
        success: false,
        error: "Produk home charger tidak ditemukan.",
      });
      return;
    }
    if (result.forbidden) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_OWNERSHIP",
        error: "Anda tidak memiliki izin untuk mengubah produk home charger milik mitra lain.",
      });
      return;
    }
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Data perubahan home charger tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.json({
      success: true,
      message: "Data produk home charger berhasil diperbarui.",
      data: result.data,
    });
  }
);

// PBI 27 (KEL2-223 & KEL2-225): Aktifkan / Nonaktifkan Home Charger milik Admin Mitra
homeChargersRouter.patch(
  "/mitra/home-chargers/:id/status",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const isActive = Boolean(req.body?.isActive);
    const result = homeChargerRepository.setActiveStatus(
      String(req.params.id),
      isActive,
      req.authSession!.userId
    );

    if (result.notFound) {
      res.status(404).json({
        success: false,
        error: "Produk home charger tidak ditemukan.",
      });
      return;
    }
    if (result.forbidden) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_OWNERSHIP",
        error: "Anda tidak memiliki izin untuk mengubah status produk milik mitra lain.",
      });
      return;
    }

    res.json({
      success: true,
      message: `Home charger ${result.data!.brand} ${result.data!.modelName} berhasil ${
        isActive ? "diaktifkan" : "dinonaktifkan"
      }.`,
      data: result.data,
    });
  }
);

// PBI 27 (KEL2-223 & KEL2-225): Hapus Home Charger milik Admin Mitra
homeChargersRouter.delete(
  "/mitra/home-chargers/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const result = homeChargerRepository.delete(
      String(req.params.id),
      req.authSession!.userId
    );

    if (result.notFound) {
      res.status(404).json({
        success: false,
        error: "Produk home charger tidak ditemukan.",
      });
      return;
    }
    if (result.forbidden) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_OWNERSHIP",
        error: "Anda tidak memiliki izin untuk menghapus produk milik mitra lain.",
      });
      return;
    }

    res.json({
      success: true,
      message: "Produk home charger berhasil dihapus.",
    });
  }
);
