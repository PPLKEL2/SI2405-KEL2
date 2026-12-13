import { Router, type Request, type Response } from "express";
import { requireRole } from "../auth/security.js";
import { facilityRepository } from "../storage/facility-repository.js";
import { facilityOperationalStatusRepository } from "../storage/facility-operational-status-repository.js";
import type { EvFacility, FacilityOperationalStatus } from "../types/domain.js";

export const facilityOperationalStatusRouter = Router();

function enrichStatusWithFacility(
  record: FacilityOperationalStatus,
  facility?: EvFacility
) {
  return {
    ...record,
    facilityName: facility?.name ?? `Fasilitas #${record.facilityId}`,
    facilityCategory: facility?.category,
    facilityCity: facility?.city,
    facilityAddress: facility?.address,
    facilityActive: facility?.active,
  };
}

// PBI 25 (KEL2-209 & KEL2-211): Daftar status operasional & fasilitas yang dikelola Admin Mitra
facilityOperationalStatusRouter.get(
  "/facility-operational-statuses",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const mitraUserId = req.authSession!.userId;
    const ownedFacilities =
      facilityRepository.listFacilitiesByOwnerMitra(mitraUserId);
    const ownedFacilityMap = new Map<number, EvFacility>(
      ownedFacilities.map((f) => [f.id, f])
    );
    const ownedIds = new Set<number>(ownedFacilityMap.keys());

    const rawFacilityId = req.query.facilityId;
    let facilityIdFilter: number | undefined;
    if (rawFacilityId !== undefined && String(rawFacilityId).trim() !== "") {
      const parsedId = Number(rawFacilityId);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        res.status(400).json({
          success: false,
          error: "Parameter facilityId harus berupa angka bulat positif.",
        });
        return;
      }

      const targetFacility = facilityRepository.getFacilityById(parsedId);
      if (!targetFacility) {
        res.status(404).json({
          success: false,
          error: "Fasilitas tidak ditemukan.",
        });
        return;
      }

      if (targetFacility.ownerMitraId !== mitraUserId) {
        res.status(403).json({
          success: false,
          code: "FORBIDDEN_FACILITY_ACCESS",
          error:
            "Akses ditolak. Anda tidak dapat melihat status operasional fasilitas milik mitra lain.",
        });
        return;
      }

      facilityIdFilter = parsedId;
    }

    const statusFilter = req.query.status
      ? String(req.query.status).trim()
      : undefined;

    let statuses = facilityOperationalStatusRepository.listByFacilityIds(ownedIds);

    if (facilityIdFilter !== undefined) {
      statuses = statuses.filter((s) => s.facilityId === facilityIdFilter);
    }

    if (statusFilter && statusFilter !== "Semua") {
      statuses = statuses.filter(
        (s) => s.status.toLowerCase() === statusFilter.toLowerCase()
      );
    }

    const statusByFacilityId = new Map<number, FacilityOperationalStatus>(
      facilityOperationalStatusRepository
        .listByFacilityIds(ownedIds)
        .map((s) => [s.facilityId, s])
    );

    const managedFacilities = ownedFacilities.map((f) => {
      const statusRec = statusByFacilityId.get(f.id) ?? null;
      return {
        id: f.id,
        name: f.name,
        category: f.category,
        city: f.city,
        address: f.address,
        operatingHours: f.operatingHours,
        active: f.active,
        operationalStatus: statusRec,
      };
    });

    const enriched = statuses.map((record) =>
      enrichStatusWithFacility(record, ownedFacilityMap.get(record.facilityId))
    );

    res.json({
      success: true,
      count: enriched.length,
      data: enriched,
      managedFacilities,
    });
  }
);

// PBI 25 (KEL2-211): Detail satu status operasional milik Admin Mitra
facilityOperationalStatusRouter.get(
  "/facility-operational-statuses/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        error: "ID status operasional tidak valid.",
      });
      return;
    }

    const record = facilityOperationalStatusRepository.getById(id);
    if (!record) {
      res.status(404).json({
        success: false,
        error: "Data status operasional tidak ditemukan.",
      });
      return;
    }

    const facility = facilityRepository.getFacilityById(record.facilityId);
    if (!facility || facility.ownerMitraId !== req.authSession!.userId) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_FACILITY_ACCESS",
        error:
          "Akses ditolak. Anda tidak dapat melihat status operasional fasilitas milik mitra lain.",
      });
      return;
    }

    res.json({
      success: true,
      data: enrichStatusWithFacility(record, facility),
    });
  }
);

// PBI 25 (KEL2-210): Tambah status operasional untuk fasilitas yang dikelola Admin Mitra
facilityOperationalStatusRouter.post(
  "/facility-operational-statuses",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const rawFacilityId = req.body?.facilityId;
    const facilityId = Number(rawFacilityId);

    if (
      rawFacilityId === undefined ||
      rawFacilityId === null ||
      String(rawFacilityId).trim() === "" ||
      !Number.isInteger(facilityId) ||
      facilityId <= 0
    ) {
      res.status(400).json({
        success: false,
        error: "Fasilitas tujuan wajib dipilih.",
        errors: { facilityId: "Fasilitas tujuan wajib dipilih." },
      });
      return;
    }

    const facility = facilityRepository.getFacilityById(facilityId);
    if (!facility) {
      res.status(404).json({
        success: false,
        error: "Fasilitas tidak ditemukan.",
      });
      return;
    }

    if (facility.ownerMitraId !== req.authSession!.userId) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_FACILITY_ACCESS",
        error:
          "Akses ditolak. Anda hanya dapat menambahkan status operasional untuk fasilitas yang Anda kelola.",
      });
      return;
    }

    const result = facilityOperationalStatusRepository.create({
      facilityId,
      status: req.body?.status,
      notes: req.body?.notes,
      updatedBy: req.authSession!.userId,
      updatedByName: req.authSession!.name,
    });

    if (result.conflict) {
      res.status(409).json({
        success: false,
        error:
          Object.values(result.errors ?? {})[0] ||
          "Status operasional untuk fasilitas ini sudah ada.",
        errors: result.errors,
      });
      return;
    }

    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] ||
        "Data status operasional tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: `Status operasional untuk ${facility.name} berhasil ditambahkan.`,
      data: enrichStatusWithFacility(result.data, facility),
    });
  }
);

// PBI 25 (KEL2-212): Ubah status operasional atau catatan (waktu pembaruan dicatat otomatis)
facilityOperationalStatusRouter.put(
  "/facility-operational-statuses/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        error: "ID status operasional tidak valid.",
      });
      return;
    }

    const existing = facilityOperationalStatusRepository.getById(id);
    if (!existing) {
      res.status(404).json({
        success: false,
        error: "Data status operasional tidak ditemukan.",
      });
      return;
    }

    const facility = facilityRepository.getFacilityById(existing.facilityId);
    if (!facility || facility.ownerMitraId !== req.authSession!.userId) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_FACILITY_ACCESS",
        error:
          "Akses ditolak. Anda tidak dapat mengubah status operasional fasilitas milik mitra lain.",
      });
      return;
    }

    const result = facilityOperationalStatusRepository.update(id, {
      status: req.body?.status,
      notes: req.body?.notes,
      updatedBy: req.authSession!.userId,
      updatedByName: req.authSession!.name,
    });

    if (result.notFound) {
      res.status(404).json({
        success: false,
        error: "Data status operasional tidak ditemukan.",
      });
      return;
    }

    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] ||
        "Perubahan status operasional tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
      });
      return;
    }

    res.json({
      success: true,
      message: `Status operasional untuk ${facility.name} berhasil diperbarui.`,
      data: enrichStatusWithFacility(result.data, facility),
    });
  }
);

// PBI 25 (KEL2-212): Hapus status operasional fasilitas milik Admin Mitra
facilityOperationalStatusRouter.delete(
  "/facility-operational-statuses/:id",
  requireRole("MITRA"),
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        error: "ID status operasional tidak valid.",
      });
      return;
    }

    const existing = facilityOperationalStatusRepository.getById(id);
    if (!existing) {
      res.status(404).json({
        success: false,
        error: "Data status operasional tidak ditemukan.",
      });
      return;
    }

    const facility = facilityRepository.getFacilityById(existing.facilityId);
    if (!facility || facility.ownerMitraId !== req.authSession!.userId) {
      res.status(403).json({
        success: false,
        code: "FORBIDDEN_FACILITY_ACCESS",
        error:
          "Akses ditolak. Anda tidak dapat menghapus status operasional fasilitas milik mitra lain.",
      });
      return;
    }

    const deleted = facilityOperationalStatusRepository.delete(id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        error: "Data status operasional tidak ditemukan.",
      });
      return;
    }

    res.json({
      success: true,
      message: `Status operasional untuk ${facility.name} berhasil dihapus.`,
      data: enrichStatusWithFacility(deleted, facility),
    });
  }
);

