import { describe, it } from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "../index.js";
import {
  calculateComparison,
  calculateFuelCost,
  calculateEvEnergy,
  calculateIceMaintenance,
} from "../calculations/sprint1-calculators.js";
import {
  ALL_REPORT_SECTIONS,
  compileSimulationReport,
} from "../calculations/report-compiler.js";
import { generateSimulationReportPdfBuffer } from "../calculations/pdf-generator.js";
import type { StoredSimulationRecord } from "../types/domain.js";

/**
 * Helper to extract printable text streams from a PDFKit binary buffer
 * (decompressing FlateDecode streams) so tests can assert actual PDF text content.
 */
function extractPdfReadableText(pdfBuffer: Buffer): string {
  const raw = pdfBuffer.toString("latin1");
  const pieces: string[] = [raw];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    try {
      const compressed = Buffer.from(match[1], "latin1");
      const inflated = zlib.inflateSync(compressed).toString("latin1");
      pieces.push(inflated);
      // Decode PDFKit TJ kerning arrays like [<52> 15 <5054>] TJ into clean text
      const tjRegex = /\[([\s\S]*?)\]\s*TJ/g;
      let tjMatch: RegExpExecArray | null;
      const decodedLines: string[] = [];
      while ((tjMatch = tjRegex.exec(inflated)) !== null) {
        const inner = tjMatch[1];
        const hexParts = inner.match(/<([0-9a-fA-F]+)>/g) ?? [];
        const line = hexParts
          .map((h) => Buffer.from(h.slice(1, -1), "hex").toString("latin1"))
          .join("");
        if (line) decodedLines.push(line);
      }
      pieces.push(decodedLines.join("\n"));
    } catch {
      // Non-compressed stream; already included in raw
    }
  }
  return pieces.join("\n");
}

describe("PBI 24: Mengunduh Laporan Hasil Simulasi dalam Bentuk PDF", () => {
  it("Menolak kompilasi laporan jika tidak ada bagian laporan yang dipilih (0 checkbox)", () => {
    const res = compileSimulationReport({
      selectedSections: [],
    });
    assert.equal(res.ok, false);
    assert.ok(res.error && res.error.includes("minimal satu"));
  });

  it("Menyusun hanya bagian laporan yang dipilih pengguna via checkbox (subset selection)", () => {
    const res = compileSimulationReport({
      selectedSections: ["ringkasan", "estimasi_emisi"],
      scenarioParams: {
        evModelId: "ev-polytron-fox-r",
        icePresetId: "ice-vario-125",
        dailyDistanceKm: 50,
        ownershipYears: 5,
      },
    });

    assert.equal(res.ok, true);
    assert.ok(res.data);
    assert.deepEqual(res.data.selectedSections, ["ringkasan", "estimasi_emisi"]);
    assert.ok(res.data.sections.ringkasan);
    assert.ok(res.data.sections.estimasi_emisi);
    assert.equal(res.data.sections.penghematan_biaya, undefined);
    assert.equal(res.data.sections.perbandingan_biaya, undefined);
    assert.equal(res.data.sections.konsumsi_energi, undefined);
    assert.equal(res.data.sections.tco, undefined);
    assert.equal(res.data.sections.rekomendasi, undefined);
    assert.equal(res.data.sections.fasilitas_ev, undefined);
  });

  it("Nilai laporan cocok 100% dengan hasil simulasi asli pengguna (bukan data dummy)", () => {
    // Jalankan kalkulator asli MobilitiQ
    const compInput = {
      dailyDistanceKm: 75,
      iceKmPerLiter: 42,
      fuelPricePerLiter: 12950,
      evConsumptionKwh100km: 3.1,
      homeTariffPerKwh: 1444.7,
      spkluTariffPerKwh: 2466,
      homeChargingPercentage: 80,
    };
    const compResult = calculateComparison(compInput);
    assert.equal(compResult.ok, true);
    assert.ok(compResult.data);

    const fuelResult = calculateFuelCost({
      vehicleCategory: "Motor",
      vehiclePresetName: "Honda Vario 125",
      fuelTypeCode: "BBM_PERTAMAX_RON92",
      fuelPricePerLiter: 12950,
      kmPerLiter: 42,
      distanceInputKm: 75,
      distancePeriod: "DAILY",
    });
    assert.equal(fuelResult.ok, true);

    const evResult = calculateEvEnergy({
      evModelId: "ev-alva-one",
      consumptionKwh100km: 3.1,
      dailyDistanceKm: 75,
      homeChargingPercentage: 80,
      homeTariffPerKwh: 1444.7,
      spkluTariffPerKwh: 2466,
    });
    assert.equal(evResult.ok, true);

    const maintResult = calculateIceMaintenance({
      vehicleCategory: "Motor",
      vehiclePresetId: "ice-vario-125",
      dailyDistanceKm: 75,
      ownershipYears: 4,
    });
    assert.equal(maintResult.ok, true);

    const userRecords: StoredSimulationRecord[] = [
      {
        id: "SIM-20261211-TEST",
        module: "comparison",
        scenarioName: "Komparasi Vario 125 vs Alva One XP (75 km/hari)",
        createdAt: "2026-12-11T15:00:00.000Z",
        vehicleSummary: {
          iceName: "Honda Vario 125",
          evName: "Alva One XP",
          category: "Motor",
        },
        inputs: compInput,
        result: compResult.data as unknown as Record<string, unknown>,
      },
      {
        id: "SIM-20261211-FUEL",
        module: "fuel_cost",
        scenarioName: "Biaya BBM Honda Vario 125",
        createdAt: "2026-12-11T15:01:00.000Z",
        inputs: { fuelPricePerLiter: 12950, kmPerLiter: 42 },
        result: fuelResult.data as unknown as Record<string, unknown>,
      },
      {
        id: "SIM-20261211-EV",
        module: "ev_energy",
        scenarioName: "Energi EV Alva One XP",
        createdAt: "2026-12-11T15:02:00.000Z",
        vehicleSummary: { evName: "Alva One XP", category: "Motor" },
        inputs: { evModelId: "ev-alva-one", homeTariffPerKwh: 1444.7, spkluTariffPerKwh: 2466 },
        result: evResult.data as unknown as Record<string, unknown>,
      },
      {
        id: "SIM-20261211-MNT",
        module: "ice_maintenance",
        scenarioName: "Perawatan Vario 125 (4 tahun)",
        createdAt: "2026-12-11T15:03:00.000Z",
        inputs: { vehiclePresetId: "ice-vario-125", ownershipYears: 4 },
        result: maintResult.data as unknown as Record<string, unknown>,
      },
    ];

    const compiled = compileSimulationReport({
      selectedSections: ALL_REPORT_SECTIONS,
      simulationRecords: userRecords,
      preparedFor: {
        name: "Budi Santoso",
        city: "Jakarta Selatan",
      },
    });

    assert.equal(compiled.ok, true);
    assert.ok(compiled.data);

    const r = compiled.data;
    // Identitas simulasi & waktu pembuatan nyata
    assert.equal(r.meta.simulationId, "SIM-20261211-TEST");
    assert.match(r.meta.reportId, /^RPT-\d{8}-[A-F0-9]{4}$/);
    assert.ok(r.meta.generatedAtFormatted.includes("WIB"));
    assert.equal(r.meta.preparedFor.name, "Budi Santoso");
    assert.equal(r.meta.preparedFor.city, "Jakarta Selatan");

    // Verifikasi akurasi 1:1 terhadap hasil simulasi asli
    assert.equal(r.sections.perbandingan_biaya?.bbmEnergyMonthlyIdr, compResult.data!.bbmMonthlyCost);
    assert.equal(r.sections.perbandingan_biaya?.evEnergyMonthlyIdr, compResult.data!.evMonthlyCost);
    assert.equal(r.sections.perbandingan_biaya?.bbmMaintenanceMonthlyIdr, maintResult.data!.monthlyMaintenanceIdr);
    assert.equal(
      r.sections.perbandingan_biaya?.evMaintenanceMonthlyIdr,
      maintResult.data!.evComparison!.evMonthlyMaintenanceIdr
    );
    assert.equal(r.sections.konsumsi_energi?.monthlyKwh, evResult.data!.monthlyKwh);
    assert.equal(r.sections.konsumsi_energi?.totalEnergyCostMonthlyIdr, evResult.data!.totalCostMonthly);
    assert.equal(r.sections.tco?.ownershipYears, 4);
    assert.ok((r.sections.estimasi_emisi?.annualCo2SavedKg ?? 0) > 0);
    assert.ok((r.sections.fasilitas_ev?.nearbyFacilities.length ?? 0) > 0);
  });

  it("Menghasilkan file binary PDF valid yang dapat dibuka dan memuat seluruh identitas & data laporan", async () => {
    const compiled = compileSimulationReport({
      selectedSections: ALL_REPORT_SECTIONS,
      scenarioParams: {
        evModelId: "ev-wuling-binguo",
        icePresetId: "ice-avanza-15",
        dailyDistanceKm: 60,
        ownershipYears: 5,
        homeChargingPercentage: 85,
      },
      preparedFor: {
        name: "Siti Rahma",
        city: "Bandung",
      },
    });

    assert.equal(compiled.ok, true);
    assert.ok(compiled.data);

    const pdfBuffer = await generateSimulationReportPdfBuffer(compiled.data);
    assert.ok(Buffer.isBuffer(pdfBuffer));
    assert.ok(pdfBuffer.length > 3000, "Ukuran PDF harus valid dan tidak kosong");

    // Header & EOF standar PDF
    const header = pdfBuffer.subarray(0, 5).toString("ascii");
    assert.equal(header, "%PDF-");
    const tail = pdfBuffer.subarray(pdfBuffer.length - 32).toString("ascii");
    assert.ok(tail.includes("%%EOF"));

    // Pastikan isi PDF memuat identitas MobilitiQ, ID simulasi, tanggal WIB, kendaraan, dan judul bagian
    const extracted = extractPdfReadableText(pdfBuffer);
    assert.ok(extracted.includes("Mobiliti"));
    assert.ok(extracted.includes(compiled.data.meta.simulationId));
    assert.ok(extracted.includes(compiled.data.meta.reportId));
    assert.ok(extracted.includes("WIB"));
    assert.ok(extracted.includes("Toyota Avanza 1.5 G"));
    assert.ok(extracted.includes("Wuling BinguoEV"));
    assert.ok(extracted.includes("Ringkasan Hasil Simulasi"));
    assert.ok(extracted.includes("Estimasi Penghematan Biaya"));
    assert.ok(extracted.includes("Total Cost of Ownership"));
    assert.ok(extracted.includes("Halaman 1 dari"));
  });

  it("API REST: POST /api/v1/reports/simulations, /compile, dan /pdf mengembalikan PDF binary dengan header unduhan valid", async () => {
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;

    try {
      // 1. Tolak /compile tanpa bagian terpilih
      const badRes = await fetch(`${baseUrl}/reports/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedSections: [] }),
      });
      assert.equal(badRes.status, 400);

      // 2. Kompilasi laporan dengan subset bagian
      const compileRes = await fetch(`${baseUrl}/reports/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedSections: ["ringkasan", "perbandingan_biaya", "rekomendasi", "fasilitas_ev"],
          scenarioParams: {
            evModelId: "ev-polytron-fox-r",
            icePresetId: "ice-vario-125",
            dailyDistanceKm: 60,
            ownershipYears: 5,
          },
        }),
      });
      assert.equal(compileRes.status, 200);
      const compileJson = (await compileRes.json()) as any;
      assert.equal(compileJson.success, true);
      assert.equal(compileJson.data.selectedSections.length, 4);

      // 3. Unduh PDF binary dari hasil kompilasi
      const pdfRes = await fetch(`${baseUrl}/reports/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: compileJson.data }),
      });
      assert.equal(pdfRes.status, 200);
      assert.ok(pdfRes.headers.get("content-type")?.includes("application/pdf"));
      const disposition = pdfRes.headers.get("content-disposition") || "";
      assert.ok(disposition.includes("attachment;"));
      assert.ok(disposition.includes("Laporan_Simulasi_MobilitiQ_"));
      assert.ok(disposition.includes(".pdf"));

      const arrBuf = await pdfRes.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      assert.ok(buf.length > 2500);
      assert.equal(buf.subarray(0, 5).toString("ascii"), "%PDF-");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
