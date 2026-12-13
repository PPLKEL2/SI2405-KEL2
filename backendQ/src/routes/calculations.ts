import { Router, type Request, type Response } from "express";
import { requireAuth } from "../auth/security.js";
import { isDbEnabled } from "../storage/db.js";
import {
  calculateBatteryDegradation,
  calculateBatteryFeasibility,
  calculateBatteryReplacementCost,
  calculateComparison,
  calculateEvEnergy,
  calculateFuelCost,
  calculateHomeCharging,
  calculateIceMaintenance,
  calculateVehicleFinancing,
} from "../calculations/sprint1-calculators.js";
import { calculateTco } from "../calculations/tco-calculator.js";
import { calculatePaybackPeriod } from "../calculations/payback-calculator.js";
import {
  BATTERY_DEGRADATION_MODELS,
  BATTERY_REPLACEMENT_PRICE_PRESETS,
  ICE_VEHICLE_PRESETS,
  EV_MAINTENANCE_PRESETS,
  ORIGIN_LOCATION_PRESETS,
} from "../data/reference-presets.js";
import { energyTariffRepository } from "../storage/energy-tariff-repository.js";
import { evIncentiveRepository } from "../storage/ev-incentive-repository.js";
import { evModelRepository } from "../storage/ev-model-repository.js";
import { facilityRepository } from "../storage/facility-repository.js";
import { homeChargerRepository } from "../storage/home-charger-repository.js";

export const calculationsRouter = Router();

// Health check publik
calculationsRouter.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "MobilitiQ Sprint 1 API",
    storage: isDbEnabled() ? "supabase" : "local-json",
    timestamp: new Date().toISOString(),
  });
});

// Bootstrap data referensi untuk kalkulator & halaman pengguna (dapat diakses pengunjung/guest)
calculationsRouter.get(
  "/reference/bootstrap",
  (_req: Request, res: Response) => {
    const activeTariffs = energyTariffRepository.getActiveTariffs();
    const activeIncentives = evIncentiveRepository.getActivePolicies();
    const activeEvModels = evModelRepository.list({ activeOnly: true });
    const activeFacilities = facilityRepository.listFacilities({ activeOnly: true });
    const activeHomeChargers = homeChargerRepository.listActive();

    res.json({
      success: true,
      data: {
        icePresets: ICE_VEHICLE_PRESETS,
        evMaintenancePresets: EV_MAINTENANCE_PRESETS,
        originPresets: ORIGIN_LOCATION_PRESETS,
        batteryDegradationModels: BATTERY_DEGRADATION_MODELS,
        batteryReplacementPresets: BATTERY_REPLACEMENT_PRICE_PRESETS,
        energyTariffs: activeTariffs,
        evIncentives: activeIncentives,
        evModels: activeEvModels,
        facilities: activeFacilities,
        homeChargers: activeHomeChargers,
      },
      timestamp: new Date().toISOString(),
    });
  }
);

// PBI 01: Kalkulator Biaya BBM Kendaraan Konvensional (Publik / Guest)
calculationsRouter.post(
  "/calculations/fuel-cost",
  (req: Request, res: Response) => {
    const result = calculateFuelCost(req.body ?? {});
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter masukan tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 02: Kalkulator Biaya Perawatan Kendaraan Konvensional (Publik / Guest)
calculationsRouter.post(
  "/calculations/ice-maintenance",
  (req: Request, res: Response) => {
    const result = calculateIceMaintenance(req.body ?? {});
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter perawatan tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 07: Simulator Konsumsi Energi EV (Publik / Guest)
calculationsRouter.post(
  "/calculations/ev-energy",
  (req: Request, res: Response) => {
    const body = { ...(req.body ?? {}) };
    if (body.evModelId) {
      const ev = evModelRepository.getById(String(body.evModelId));
      if (ev && !body.consumptionKwh100km) {
        body.consumptionKwh100km = ev.consumptionKwh100km;
      }
    }

    const result = calculateEvEnergy(body);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter konsumsi energi EV tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 08: Kalkulator Biaya Operasional BBM vs Listrik (Publik / Guest)
calculationsRouter.post(
  "/calculations/comparison",
  (req: Request, res: Response) => {
    const result = calculateComparison(req.body ?? {});
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter komparasi tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 19 (KEL2-169..173): Simulator Kelayakan & Estimasi Waktu Charging EV di Rumah (Publik / Guest)
calculationsRouter.post(
  "/calculations/home-charging",
  (req: Request, res: Response) => {
    const result = calculateHomeCharging(req.body ?? {});
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter kelayakan charging rumah tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 20 (KEL2-174..178): Kalkulator Kecukupan Kapasitas Baterai & Estimasi Jarak Tempuh EV (Publik / Guest)
calculationsRouter.post(
  "/calculations/battery-feasibility",
  (req: Request, res: Response) => {
    const evModelId = String(req.body?.evModelId ?? "").trim();
    if (!evModelId) {
      res.status(400).json({
        success: false,
        error: "Kendaraan EV aktif dari katalog wajib dipilih.",
        errors: { evModelId: "Kendaraan EV aktif dari katalog wajib dipilih." },
      });
      return;
    }

    const ev = evModelRepository.getById(evModelId);
    if (!ev || !ev.isActive) {
      res.status(404).json({
        success: false,
        error: "Kendaraan EV aktif tidak ditemukan di katalog.",
        errors: { evModelId: "Kendaraan EV aktif tidak ditemukan di katalog." },
      });
      return;
    }

    const result = calculateBatteryFeasibility({
      evModelId: ev.id,
      evModelName: `${ev.brand} ${ev.modelName}`,
      evCategory: ev.category,
      batteryKwh: ev.batteryKwh,
      consumptionKwh100km: ev.consumptionKwh100km,
      tripDistanceKm: req.body?.tripDistanceKm,
    });

    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] ||
        "Parameter kecukupan baterai EV tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 17 (KEL2-81): Daftar Model Parameter Degradasi Baterai EV (Publik / Guest)
calculationsRouter.get(
  "/calculations/battery-degradation/models",
  (_req: Request, res: Response) => {
    res.json({
      success: true,
      count: BATTERY_DEGRADATION_MODELS.length,
      data: BATTERY_DEGRADATION_MODELS,
      timestamp: new Date().toISOString(),
    });
  }
);

// PBI 17 (KEL2-81): Estimasi Penurunan Kapasitas Baterai EV (Publik / Guest)
calculationsRouter.post(
  "/calculations/battery-degradation",
  (req: Request, res: Response) => {
    const body = { ...(req.body ?? {}) };
    if (body.evModelId) {
      const ev = evModelRepository.getById(String(body.evModelId));
      if (ev) {
        if (
          body.initialCapacityKwh === undefined ||
          body.initialCapacityKwh === null ||
          String(body.initialCapacityKwh).trim() === ""
        ) {
          body.initialCapacityKwh = ev.batteryKwh;
        }
        if (
          body.initialRangeKm === undefined ||
          body.initialRangeKm === null ||
          String(body.initialRangeKm).trim() === ""
        ) {
          body.initialRangeKm = ev.wltpRangeKm;
        }
        body.evModelName = `${ev.brand} ${ev.modelName}`;
      }
    }

    const result = calculateBatteryDegradation(body);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] ||
        "Parameter proyeksi degradasi baterai tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 18 (KEL2-80 / KEL2-165): Daftar Parameter Harga Penggantian Baterai EV (Publik / Guest)
calculationsRouter.get(
  "/calculations/battery-replacement/presets",
  (_req: Request, res: Response) => {
    res.json({
      success: true,
      count: BATTERY_REPLACEMENT_PRICE_PRESETS.length,
      data: BATTERY_REPLACEMENT_PRICE_PRESETS,
      timestamp: new Date().toISOString(),
    });
  }
);

// PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV (Publik / Guest)
calculationsRouter.post(
  "/calculations/battery-replacement",
  (req: Request, res: Response) => {
    const body = { ...(req.body ?? {}) };
    if (body.evModelId) {
      const ev = evModelRepository.getById(String(body.evModelId));
      if (ev) {
        if (
          body.batteryCapacityKwh === undefined ||
          body.batteryCapacityKwh === null ||
          String(body.batteryCapacityKwh).trim() === ""
        ) {
          body.batteryCapacityKwh = ev.batteryKwh;
        }
        body.evModelName = `${ev.brand} ${ev.modelName}`;
      }
    }

    const result = calculateBatteryReplacementCost(body);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] ||
        "Parameter perhitungan biaya penggantian baterai tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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

// PBI 21: Perbandingan Total Biaya Kepemilikan (TCO) Multi-Tahun
calculationsRouter.post("/calculations/tco", (req: Request, res: Response) => {
  const result = calculateTco(req.body ?? {});
  if (!result.ok || !result.data) {
    const firstErr =
      Object.values(result.errors ?? {})[0] || "Parameter perhitungan TCO tidak valid.";
    res.status(400).json({
      success: false,
      error: firstErr,
      errors: result.errors,
    });
    return;
  }

  res.json({
    success: true,
    data: result.data,
    timestamp: new Date().toISOString(),
  });
});

// PBI 22: Analisis Waktu Balik Modal (Payback Period / BEP) EV
calculationsRouter.post("/calculations/payback", (req: Request, res: Response) => {
  const result = calculatePaybackPeriod(req.body ?? {});
  if (!result.ok || !result.data) {
    const firstErr =
      Object.values(result.errors ?? {})[0] ||
      "Parameter perhitungan waktu balik modal tidak valid.";
    res.status(400).json({
      success: false,
      error: firstErr,
      errors: result.errors,
    });
    return;
  }

  res.json({
    success: true,
    data: result.data,
    timestamp: new Date().toISOString(),
  });
});

// PBI 16: Estimasi Kebutuhan Dana Awal & Cicilan Pembelian EV (Publik / Guest)
calculationsRouter.post(
  "/calculations/vehicle-financing",
  (req: Request, res: Response) => {
    const body = { ...(req.body ?? {}) };

    // Jika harga tidak diisi manual tetapi unit katalog dipilih, ambil Harga OTR dari katalog aktif
    if (body.evModelId) {
      const ev = evModelRepository.getById(String(body.evModelId));
      if (!ev || !ev.isActive) {
        res.status(404).json({
          success: false,
          error: "Kendaraan EV aktif tidak ditemukan di katalog.",
          errors: { evModelId: "Kendaraan EV aktif tidak ditemukan di katalog." },
        });
        return;
      }
      body.evModelName = `${ev.brand} ${ev.modelName}`;
      if (body.vehiclePriceIdr === undefined || String(body.vehiclePriceIdr).trim() === "") {
        body.vehiclePriceIdr = ev.otrPriceIdr;
      }
    }

    const result = calculateVehicleFinancing(body);
    if (!result.ok || !result.data) {
      const firstErr =
        Object.values(result.errors ?? {})[0] || "Parameter simulasi pembayaran tidak valid.";
      res.status(400).json({
        success: false,
        error: firstErr,
        errors: result.errors,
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
