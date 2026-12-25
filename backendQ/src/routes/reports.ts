import { Router, type Request, type Response } from "express";
import { getSessionFromRequest } from "../auth/security.js";
import {
  ALL_REPORT_SECTIONS,
  compileSimulationReport,
} from "../calculations/report-compiler.js";
import { generateSimulationReportPdfBuffer } from "../calculations/pdf-generator.js";
import { simulationRepository } from "../storage/simulation-repository.js";
import type {
  CompiledPdfReport,
  ReportCompileInput,
  SimulationModuleType,
} from "../types/domain.js";

export const reportsRouter = Router();

// Daftar riwayat simulasi nyata yang tersimpan (per-user jika login, atau guest jika belum login)
reportsRouter.get("/reports/simulations", (req: Request, res: Response) => {
  const session = getSessionFromRequest(req);
  const moduleParam = req.query.module
    ? (String(req.query.module) as SimulationModuleType)
    : undefined;
  const records = simulationRepository.list(moduleParam, session?.userId);

  res.json({
    success: true,
    count: records.length,
    data: records,
    availableSections: ALL_REPORT_SECTIONS,
    timestamp: new Date().toISOString(),
  });
});

// Simpan hasil simulasi nyata dari kalkulator/konsultasi (terkait user login jika ada)
reportsRouter.post("/reports/simulations", (req: Request, res: Response) => {
  const session = getSessionFromRequest(req);
  const body = req.body ?? {};
  const saved = simulationRepository.record({
    id: body.id,
    userId: session?.userId,
    module: body.module,
    scenarioName: body.scenarioName,
    createdAt: body.createdAt,
    vehicleSummary: body.vehicleSummary,
    inputs: body.inputs,
    result: body.result,
  });

  if (!saved.ok || !saved.data) {
    res.status(400).json({
      success: false,
      error: saved.error || "Gagal menyimpan data hasil simulasi.",
    });
    return;
  }

  res.status(201).json({
    success: true,
    data: saved.data,
    timestamp: new Date().toISOString(),
  });
});

// Hapus satu riwayat simulasi tersimpan milik user/guest aktif
reportsRouter.delete("/reports/simulations/:id", (req: Request, res: Response) => {
  const session = getSessionFromRequest(req);
  const deleted = simulationRepository.delete(String(req.params.id), session?.userId);
  if (!deleted) {
    res.status(404).json({
      success: false,
      error: "Riwayat simulasi tidak ditemukan.",
    });
    return;
  }
  res.json({
    success: true,
    message: "Riwayat simulasi berhasil dihapus.",
    timestamp: new Date().toISOString(),
  });
});

// PBI 24: Menyusun & mengompilasi data laporan hasil simulasi untuk Preview
reportsRouter.post("/reports/compile", (req: Request, res: Response) => {
  const body = (req.body ?? {}) as ReportCompileInput;
  const compiled = compileSimulationReport(body);

  if (!compiled.ok || !compiled.data) {
    res.status(400).json({
      success: false,
      error:
        compiled.error ||
        "Gagal menyusun laporan simulasi. Pastikan minimal satu bagian laporan dipilih.",
    });
    return;
  }

  res.json({
    success: true,
    data: compiled.data,
    timestamp: new Date().toISOString(),
  });
});

// PBI 24: Menghasilkan dan mengunduh file PDF asli dari hasil simulasi
reportsRouter.post("/reports/pdf", async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    let report: CompiledPdfReport | undefined;

    // Dapat menerima objek report yang sudah dikompilasi (agar 100% identik dengan Preview)
    // atau langsung mengompilasi dari parameter pilihan
    if (
      body.report &&
      typeof body.report === "object" &&
      body.report.meta &&
      Array.isArray(body.report.selectedSections) &&
      body.report.selectedSections.length > 0
    ) {
      report = body.report as CompiledPdfReport;
    } else {
      const compiled = compileSimulationReport(body as ReportCompileInput);
      if (!compiled.ok || !compiled.data) {
        res.status(400).json({
          success: false,
          error:
            compiled.error ||
            "Pilih minimal satu bagian laporan sebelum mengunduh PDF.",
        });
        return;
      }
      report = compiled.data;
    }

    const pdfBuffer = await generateSimulationReportPdfBuffer(report);
    const safeSimId = String(report.meta.simulationId || "MobilitiQ").replace(
      /[^A-Za-z0-9_-]/g,
      ""
    );
    const filename = `Laporan_Simulasi_MobilitiQ_${safeSimId}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.setHeader("Content-Length", String(pdfBuffer.length));
    res.setHeader("X-Report-Id", report.meta.reportId);
    res.setHeader("X-Simulation-Id", report.meta.simulationId);
    res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, X-Report-Id, X-Simulation-Id");
    res.send(pdfBuffer);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal menghasilkan file PDF laporan simulasi.";
    res.status(500).json({ success: false, error: message });
  }
});

