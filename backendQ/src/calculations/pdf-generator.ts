import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import type { CompiledPdfReport } from "../types/domain.js";

const LOGO_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../assets/mobilitiq-logo.png"
);

const COLORS = {
  brand: "#1E40AF",
  electric: "#2563EB",
  tint: "#EEF5FF",
  tintBorder: "#BFDBFE",
  ink: "#0F172A",
  body: "#334155",
  mute: "#64748B",
  line: "#E2E8F0",
  bgLight: "#F8FAFC",
  white: "#FFFFFF",
  ok: "#059669",
  okBg: "#ECFDF5",
  okBorder: "#A7F3D0",
  warn: "#D97706",
  warnBg: "#FFFBEB",
  bad: "#DC2626",
  badBg: "#FEF2F2",
};

const PAGE_MARGIN = 44;
const CONTENT_WIDTH = 595.28 - PAGE_MARGIN * 2; // A4 width = 595.28 pt
const PAGE_BOTTOM_LIMIT = 782; // Leave room for footer

function cleanText(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "-";
  return String(raw)
    .replace(/₂/g, "2")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/→/g, "->")
    .replace(/×/g, "x")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, "");
}

function fmtRp(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "Rp 0";
  const sign = n < 0 ? "-" : "";
  return `${sign}Rp ${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
}

function fmtNum(value: number | null | undefined, decimals = 0): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number): void {
  if (doc.y + neededHeight > PAGE_BOTTOM_LIMIT) {
    doc.addPage();
    doc.y = PAGE_MARGIN;
  }
}

function drawMobilitiqLogo(doc: PDFKit.PDFDocument, x: number, y: number): void {
  doc.save();
  // ponytail: embed official trimmed PNG directly, fallback to text if asset missing
  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, x, y, { height: 26 });
  } else {
    doc
      .font("Helvetica-Bold")
      .fontSize(19)
      .fillColor(COLORS.ink)
      .text("Mobiliti", x, y + 4, { continued: true })
      .fillColor(COLORS.electric)
      .text("Q");
  }
  doc.restore();
}

function drawSectionHeader(
  doc: PDFKit.PDFDocument,
  indexNumber: number,
  title: string,
  sourceLabel?: string
): void {
  ensureSpace(doc, 54);
  const y = doc.y + 8;

  // Number pill
  const numStr = String(indexNumber).padStart(2, "0");
  doc.save();
  doc.roundedRect(PAGE_MARGIN, y, 24, 18, 4).fill(COLORS.electric);
  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor(COLORS.white)
    .text(numStr, PAGE_MARGIN, y + 4, { width: 24, align: "center" });

  // Title
  doc
    .font("Helvetica-Bold")
    .fontSize(12.5)
    .fillColor(COLORS.ink)
    .text(cleanText(title), PAGE_MARGIN + 32, y + 2, {
      width: CONTENT_WIDTH - 32,
    });

  // Optional source subtitle
  let lineY = y + 23;
  if (sourceLabel) {
    doc
      .font("Helvetica")
      .fontSize(7.8)
      .fillColor(COLORS.mute)
      .text(cleanText(`Sumber data: ${sourceLabel}`), PAGE_MARGIN + 32, y + 17, {
        width: CONTENT_WIDTH - 32,
      });
    lineY = y + 29;
  }

  doc
    .moveTo(PAGE_MARGIN, lineY)
    .lineTo(PAGE_MARGIN + CONTENT_WIDTH, lineY)
    .lineWidth(0.8)
    .strokeColor(COLORS.line)
    .stroke();
  doc.restore();

  doc.y = lineY + 10;
}

interface KpiBoxItem {
  label: string;
  value: string;
  sub?: string;
  accent?: "blue" | "green" | "slate" | "amber";
}

function drawKpiRow(doc: PDFKit.PDFDocument, items: KpiBoxItem[]): void {
  const gap = 8;
  const count = items.length;
  const boxW = (CONTENT_WIDTH - gap * (count - 1)) / count;
  const boxH = 58;

  ensureSpace(doc, boxH + 10);
  const startY = doc.y;

  items.forEach((item, i) => {
    const x = PAGE_MARGIN + i * (boxW + gap);
    const bg =
      item.accent === "green"
        ? COLORS.okBg
        : item.accent === "blue"
        ? COLORS.tint
        : item.accent === "amber"
        ? COLORS.warnBg
        : COLORS.bgLight;
    const border =
      item.accent === "green"
        ? COLORS.okBorder
        : item.accent === "blue"
        ? COLORS.tintBorder
        : COLORS.line;
    const valColor =
      item.accent === "green"
        ? COLORS.ok
        : item.accent === "blue"
        ? COLORS.electric
        : item.accent === "amber"
        ? COLORS.warn
        : COLORS.ink;

    doc.save();
    doc
      .roundedRect(x, startY, boxW, boxH, 6)
      .fillAndStroke(bg, border);

    doc
      .font("Helvetica-Bold")
      .fontSize(7.3)
      .fillColor(COLORS.mute)
      .text(cleanText(item.label.toUpperCase()), x + 8, startY + 8, {
        width: boxW - 16,
        lineBreak: false,
        ellipsis: true,
      });

    doc
      .font("Helvetica-Bold")
      .fontSize(12)
      .fillColor(valColor)
      .text(cleanText(item.value), x + 8, startY + 21, {
        width: boxW - 16,
        lineBreak: false,
        ellipsis: true,
      });

    if (item.sub) {
      doc
        .font("Helvetica")
        .fontSize(7.4)
        .fillColor(COLORS.body)
        .text(cleanText(item.sub), x + 8, startY + 40, {
          width: boxW - 16,
          lineBreak: false,
          ellipsis: true,
        });
    }
    doc.restore();
  });

  doc.y = startY + boxH + 10;
}

interface TableColumn {
  header: string;
  width: number;
  align?: "left" | "right" | "center";
}

function drawTable(
  doc: PDFKit.PDFDocument,
  columns: TableColumn[],
  rows: string[][],
  highlightLastRow = false
): void {
  const headerH = 22;
  const rowH = 20;

  ensureSpace(doc, headerH + rowH * Math.min(rows.length, 3) + 6);

  const drawHeaderRow = () => {
    const y = doc.y;
    doc.save();
    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, headerH).fill(COLORS.ink);
    let cx = PAGE_MARGIN;
    columns.forEach((col) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor(COLORS.white)
        .text(cleanText(col.header), cx + 6, y + 7, {
          width: col.width - 12,
          align: col.align ?? "left",
          lineBreak: false,
          ellipsis: true,
        });
      cx += col.width;
    });
    doc.restore();
    doc.y = y + headerH;
  };

  drawHeaderRow();

  rows.forEach((row, idx) => {
    if (doc.y + rowH > PAGE_BOTTOM_LIMIT) {
      doc.addPage();
      doc.y = PAGE_MARGIN;
      drawHeaderRow();
    }

    const y = doc.y;
    const isLast = highlightLastRow && idx === rows.length - 1;
    const fill = isLast
      ? COLORS.tint
      : idx % 2 === 1
      ? COLORS.bgLight
      : COLORS.white;

    doc.save();
    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, rowH).fill(fill);
    doc
      .moveTo(PAGE_MARGIN, y + rowH)
      .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y + rowH)
      .lineWidth(0.5)
      .strokeColor(COLORS.line)
      .stroke();

    let cx = PAGE_MARGIN;
    columns.forEach((col, cIdx) => {
      doc
        .font(isLast ? "Helvetica-Bold" : "Helvetica")
        .fontSize(8.2)
        .fillColor(isLast ? COLORS.brand : COLORS.ink)
        .text(cleanText(row[cIdx] ?? "-"), cx + 6, y + 6, {
          width: col.width - 12,
          align: col.align ?? "left",
          lineBreak: false,
          ellipsis: true,
        });
      cx += col.width;
    });
    doc.restore();
    doc.y = y + rowH;
  });

  doc.y += 10;
}

function drawHorizontalBarPair(
  doc: PDFKit.PDFDocument,
  title: string,
  leftLabel: string,
  leftValue: number,
  leftValueText: string,
  leftColor: string,
  rightLabel: string,
  rightValue: number,
  rightValueText: string,
  rightColor: string
): void {
  ensureSpace(doc, 66);
  const startY = doc.y;
  const maxVal = Math.max(leftValue, rightValue, 1);
  const barMaxW = CONTENT_WIDTH - 220;

  doc.save();
  doc
    .roundedRect(PAGE_MARGIN, startY, CONTENT_WIDTH, 58, 6)
    .fillAndStroke(COLORS.bgLight, COLORS.line);

  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .fillColor(COLORS.mute)
    .text(cleanText(title), PAGE_MARGIN + 10, startY + 7);

  // Bar 1
  const b1Y = startY + 23;
  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .fillColor(COLORS.ink)
    .text(cleanText(leftLabel), PAGE_MARGIN + 10, b1Y, {
      width: 110,
      lineBreak: false,
      ellipsis: true,
    });
  const w1 = Math.max(8, Math.round((leftValue / maxVal) * barMaxW));
  doc.roundedRect(PAGE_MARGIN + 122, b1Y + 1, w1, 9, 3).fill(leftColor);
  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .fillColor(COLORS.ink)
    .text(cleanText(leftValueText), PAGE_MARGIN + CONTENT_WIDTH - 92, b1Y, {
      width: 82,
      align: "right",
      lineBreak: false,
    });

  // Bar 2
  const b2Y = startY + 39;
  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .fillColor(COLORS.ink)
    .text(cleanText(rightLabel), PAGE_MARGIN + 10, b2Y, {
      width: 110,
      lineBreak: false,
      ellipsis: true,
    });
  const w2 = Math.max(8, Math.round((rightValue / maxVal) * barMaxW));
  doc.roundedRect(PAGE_MARGIN + 122, b2Y + 1, w2, 9, 3).fill(rightColor);
  doc
    .font("Helvetica-Bold")
    .fontSize(8.2)
    .fillColor(rightColor)
    .text(cleanText(rightValueText), PAGE_MARGIN + CONTENT_WIDTH - 92, b2Y, {
      width: 82,
      align: "right",
      lineBreak: false,
    });

  doc.restore();
  doc.y = startY + 66;
}

function drawCalloutBox(
  doc: PDFKit.PDFDocument,
  title: string,
  body: string,
  tone: "blue" | "green" | "amber" = "blue"
): void {
  const cleanBody = cleanText(body);
  const textHeight = doc
    .font("Helvetica")
    .fontSize(8.5)
    .heightOfString(cleanBody, { width: CONTENT_WIDTH - 24 });
  const boxH = Math.max(40, textHeight + 28);

  ensureSpace(doc, boxH + 10);
  const y = doc.y;
  const bg =
    tone === "green" ? COLORS.okBg : tone === "amber" ? COLORS.warnBg : COLORS.tint;
  const border =
    tone === "green"
      ? COLORS.okBorder
      : tone === "amber"
      ? "#FDE68A"
      : COLORS.tintBorder;
  const accent =
    tone === "green"
      ? COLORS.ok
      : tone === "amber"
      ? COLORS.warn
      : COLORS.electric;

  doc.save();
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, boxH, 6).fillAndStroke(bg, border);
  doc.rect(PAGE_MARGIN, y, 4, boxH).fill(accent);

  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor(accent)
    .text(cleanText(title), PAGE_MARGIN + 12, y + 8, { width: CONTENT_WIDTH - 24 });

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(COLORS.ink)
    .text(cleanBody, PAGE_MARGIN + 12, y + 21, { width: CONTENT_WIDTH - 24 });
  doc.restore();

  doc.y = y + boxH + 10;
}

export async function generateSimulationReportPdfBuffer(
  report: CompiledPdfReport
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE_MARGIN,
      bufferPages: true,
      info: {
        Title: cleanText(`Laporan Simulasi MobilitiQ - ${report.meta.simulationId}`),
        Author: "MobilitiQ Platform",
        Subject: cleanText(report.meta.scenarioName),
        Creator: "MobilitiQ PDF Report Engine (PBI 24)",
        CreationDate: new Date(report.meta.generatedAt),
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // =========================================================================
    // TOP BRAND HEADER & DOCUMENT METADATA
    // =========================================================================
    // Top blue accent bar
    doc.rect(0, 0, 595.28, 6).fill(COLORS.electric);

    drawMobilitiqLogo(doc, PAGE_MARGIN, 24);

    // Right badge
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(COLORS.electric)
      .text("LAPORAN RESMI HASIL SIMULASI", PAGE_MARGIN + 220, 26, {
        width: CONTENT_WIDTH - 220,
        align: "right",
      });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(COLORS.mute)
      .text(
        cleanText(`Platform Analisis & Transisi Kendaraan Listrik`),
        PAGE_MARGIN + 220,
        38,
        { width: CONTENT_WIDTH - 220, align: "right" }
      );

    // Main title
    doc.y = 64;
    doc
      .font("Helvetica-Bold")
      .fontSize(17)
      .fillColor(COLORS.ink)
      .text("Laporan Ringkasan Hasil Simulasi EV", PAGE_MARGIN, doc.y);

    doc
      .font("Helvetica")
      .fontSize(9.5)
      .fillColor(COLORS.body)
      .text(cleanText(report.meta.scenarioName), PAGE_MARGIN, doc.y + 3, {
        width: CONTENT_WIDTH,
      });

    // Metadata Card (Requirement 3D: Waktu Pembuatan & Identitas Simulasi)
    const metaY = doc.y + 10;
    const metaH = 74;
    doc.save();
    doc
      .roundedRect(PAGE_MARGIN, metaY, CONTENT_WIDTH, metaH, 8)
      .fillAndStroke(COLORS.bgLight, COLORS.line);

    const colLeftX = PAGE_MARGIN + 12;
    const colMidX = PAGE_MARGIN + 185;
    const colRightX = PAGE_MARGIN + 345;

    // Row 1
    doc.font("Helvetica-Bold").fontSize(7.2).fillColor(COLORS.mute);
    doc.text("ID SIMULASI", colLeftX, metaY + 10);
    doc.text("ID LAPORAN", colMidX, metaY + 10);
    doc.text("TANGGAL & WAKTU DIBUAT", colRightX, metaY + 10);

    doc.font("Helvetica-Bold").fontSize(8.8).fillColor(COLORS.ink);
    doc.text(cleanText(report.meta.simulationId), colLeftX, metaY + 20, { width: 165 });
    doc.text(cleanText(report.meta.reportId), colMidX, metaY + 20, { width: 150 });
    doc
      .fillColor(COLORS.electric)
      .text(cleanText(report.meta.generatedAtFormatted), colRightX, metaY + 20, {
        width: 155,
      });

    // Divider inside meta box
    doc
      .moveTo(PAGE_MARGIN + 12, metaY + 37)
      .lineTo(PAGE_MARGIN + CONTENT_WIDTH - 12, metaY + 37)
      .lineWidth(0.5)
      .strokeColor(COLORS.line)
      .stroke();

    // Row 2
    doc.font("Helvetica-Bold").fontSize(7.2).fillColor(COLORS.mute);
    doc.text("KENDARAAN DIBANDINGKAN", colLeftX, metaY + 43);
    doc.text("KATEGORI / BBM ACUAN", colMidX, metaY + 43);
    doc.text("DISUSUN UNTUK", colRightX, metaY + 43);

    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.ink);
    doc.text(
      cleanText(
        `${report.meta.comparedVehicles.iceName} vs ${report.meta.comparedVehicles.evName}`
      ),
      colLeftX,
      metaY + 53,
      { width: 165, lineBreak: false, ellipsis: true }
    );
    doc.font("Helvetica").fontSize(8.3).fillColor(COLORS.body);
    doc.text(
      cleanText(
        `${report.meta.comparedVehicles.category} - ${report.meta.comparedVehicles.fuelTypeLabel}`
      ),
      colMidX,
      metaY + 53,
      { width: 150, lineBreak: false, ellipsis: true }
    );
    doc.text(
      cleanText(
        report.meta.preparedFor.city
          ? `${report.meta.preparedFor.name} (${report.meta.preparedFor.city})`
          : report.meta.preparedFor.name
      ),
      colRightX,
      metaY + 53,
      { width: 155, lineBreak: false, ellipsis: true }
    );
    doc.restore();

    doc.y = metaY + metaH + 10;

    let sectionNumber = 0;

    // =========================================================================
    // SECTION 1: RINGKASAN HASIL SIMULASI
    // =========================================================================
    if (report.sections.ringkasan) {
      sectionNumber += 1;
      const r = report.sections.ringkasan;
      drawSectionHeader(doc, sectionNumber, "Ringkasan Hasil Simulasi", r.sourceLabel);

      drawKpiRow(doc, [
        {
          label: "Potensi Hemat / Bulan",
          value: fmtRp(r.monthlySavingsIdr),
          sub: `${r.savingsPercentage >= 0 ? "Hemat" : "Selisih"} ${Math.abs(r.savingsPercentage)}% dari BBM`,
          accent: r.monthlySavingsIdr >= 0 ? "green" : "amber",
        },
        {
          label: "Potensi Hemat / Tahun",
          value: fmtRp(r.annualSavingsIdr),
          sub: `Rute ${fmtNum(r.annualDistanceKm)} km/tahun`,
          accent: "blue",
        },
        {
          label: "Biaya Operasional BBM",
          value: `${fmtRp(r.bbmMonthlyOperationalIdr)}/bln`,
          sub: `${fmtRp(r.bbmCostPerKmIdr)} / km`,
          accent: "slate",
        },
        {
          label: "Biaya Operasional EV",
          value: `${fmtRp(r.evMonthlyOperationalIdr)}/bln`,
          sub: `${fmtRp(r.evCostPerKmIdr)} / km`,
          accent: "blue",
        },
      ]);

      drawCalloutBox(
        doc,
        "Kesimpulan Utama Simulasi",
        r.headlineConclusion,
        r.status === "SAVING" ? "green" : "blue"
      );
    }

    // =========================================================================
    // SECTION 2: ESTIMASI PENGHEMATAN BIAYA
    // =========================================================================
    if (report.sections.penghematan_biaya) {
      sectionNumber += 1;
      const s = report.sections.penghematan_biaya;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Estimasi Penghematan Biaya",
        s.sourceLabel
      );

      drawTable(
        doc,
        [
          { header: "Periode Proyeksi", width: 175 },
          { header: "Penghematan Energi", width: 110, align: "right" },
          { header: "Penghematan Perawatan", width: 112, align: "right" },
          { header: "Total Penghematan", width: 110, align: "right" },
        ],
        [
          [
            "Harian",
            fmtRp(s.energySavingsDailyIdr),
            fmtRp(Math.round(s.maintenanceSavingsMonthlyIdr / 30)),
            fmtRp(s.totalSavingsDailyIdr),
          ],
          [
            "Bulanan (30 hari)",
            fmtRp(s.energySavingsMonthlyIdr),
            fmtRp(s.maintenanceSavingsMonthlyIdr),
            fmtRp(s.totalSavingsMonthlyIdr),
          ],
          [
            "Tahunan (1 tahun)",
            fmtRp(s.energySavingsAnnualIdr),
            fmtRp(s.maintenanceSavingsAnnualIdr),
            fmtRp(s.totalSavingsAnnualIdr),
          ],
          [
            "Jangka Menengah (3 tahun)",
            fmtRp(s.energySavingsAnnualIdr * 3),
            fmtRp(s.maintenanceSavingsAnnualIdr * 3),
            fmtRp(s.threeYearSavingsIdr),
          ],
          [
            "Jangka Panjang (5 tahun)",
            fmtRp(s.energySavingsAnnualIdr * 5),
            fmtRp(s.maintenanceSavingsAnnualIdr * 5),
            fmtRp(s.fiveYearSavingsIdr),
          ],
        ],
        true
      );

      drawCalloutBox(
        doc,
        "Estimasi Titik Balik Modal (Payback Period)",
        `Estimasi balik modal: ${s.paybackLabel}. Selisih harga OTR awal ${fmtRp(s.otrPriceDifferenceIdr)} dengan estimasi insentif/subsidi aktif ${fmtRp(s.activeIncentiveDiscountIdr)} menghasilkan selisih investasi bersih ${fmtRp(s.netPriceDifferenceIdr)}.`,
        "blue"
      );
    }

    // =========================================================================
    // SECTION 3: PERBANDINGAN BIAYA KENDARAAN (BBM vs EV)
    // =========================================================================
    if (report.sections.perbandingan_biaya) {
      sectionNumber += 1;
      const c = report.sections.perbandingan_biaya;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Perbandingan Biaya Kendaraan (BBM vs Listrik)",
        c.sourceLabel
      );

      drawHorizontalBarPair(
        doc,
        "PERBANDINGAN TOTAL BIAYA OPERASIONAL BULANAN (ENERGI + PERAWATAN)",
        c.iceVehicleName,
        c.bbmTotalMonthlyIdr,
        `${fmtRp(c.bbmTotalMonthlyIdr)}/bln`,
        "#64748B",
        c.evVehicleName,
        c.evTotalMonthlyIdr,
        `${fmtRp(c.evTotalMonthlyIdr)}/bln`,
        COLORS.electric
      );

      drawTable(
        doc,
        [
          { header: "Komponen Biaya", width: 207 },
          { header: `BBM (${c.iceVehicleName})`, width: 150, align: "right" },
          { header: `EV (${c.evVehicleName})`, width: 150, align: "right" },
        ],
        [
          [
            "Efisiensi / Konsumsi Energi",
            `${fmtNum(c.iceKmPerLiter, 1)} km/liter (${fmtNum(c.bbmMonthlyLiters, 1)} L/bln)`,
            `${fmtNum(c.evConsumptionKwh100km, 1)} kWh/100 km`,
          ],
          [
            "Biaya Energi / Bulan",
            fmtRp(c.bbmEnergyMonthlyIdr),
            fmtRp(c.evEnergyMonthlyIdr),
          ],
          [
            "Biaya Perawatan & STNK / Bulan",
            fmtRp(c.bbmMaintenanceMonthlyIdr),
            fmtRp(c.evMaintenanceMonthlyIdr),
          ],
          [
            "Total Operasional / Bulan",
            fmtRp(c.bbmTotalMonthlyIdr),
            fmtRp(c.evTotalMonthlyIdr),
          ],
          [
            "Total Operasional / Tahun",
            fmtRp(c.bbmTotalAnnualIdr),
            fmtRp(c.evTotalAnnualIdr),
          ],
          [
            "Biaya Efektif per Kilometer",
            `${fmtRp(c.bbmCostPerKmIdr)}/km`,
            `${fmtRp(c.evCostPerKmIdr)}/km`,
          ],
        ],
        true
      );
    }

    // =========================================================================
    // SECTION 4: KONSUMSI ENERGI & PENGISIAN DAYA
    // =========================================================================
    if (report.sections.konsumsi_energi) {
      sectionNumber += 1;
      const e = report.sections.konsumsi_energi;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Konsumsi Energi & Pengisian Daya EV",
        e.sourceLabel
      );

      drawKpiRow(doc, [
        {
          label: "Konsumsi Bulanan",
          value: `${fmtNum(e.monthlyKwh, 1)} kWh`,
          sub: `${fmtNum(e.dailyKwh, 2)} kWh/hari`,
          accent: "blue",
        },
        {
          label: "Tarif Tertimbang",
          value: `${fmtRp(e.weightedTariffPerKwh)}/kWh`,
          sub: `Rumah ${e.homeChargingPercentage}% / SPKLU ${e.spkluChargingPercentage}%`,
          accent: "slate",
        },
        {
          label: "Biaya Listrik / Bulan",
          value: fmtRp(e.totalEnergyCostMonthlyIdr),
          sub: `${fmtRp(e.totalEnergyCostAnnualIdr)}/tahun`,
          accent: "green",
        },
      ]);

      drawTable(
        doc,
        [
          { header: "Sumber Pengisian Daya", width: 177 },
          { header: "Porsi", width: 70, align: "right" },
          { header: "Energi / Bulan", width: 90, align: "right" },
          { header: "Tarif / kWh", width: 85, align: "right" },
          { header: "Biaya / Bulan", width: 85, align: "right" },
        ],
        [
          [
            "Charging Rumah (PLN)",
            `${e.homeChargingPercentage}%`,
            `${fmtNum(e.homeMonthlyKwh, 1)} kWh`,
            fmtRp(e.homeTariffPerKwh),
            fmtRp(e.homeCostMonthlyIdr),
          ],
          [
            "SPKLU Publik",
            `${e.spkluChargingPercentage}%`,
            `${fmtNum(e.spkluMonthlyKwh, 1)} kWh`,
            fmtRp(e.spkluTariffPerKwh),
            fmtRp(e.spkluCostMonthlyIdr),
          ],
          [
            "Total Konsumsi Listrik EV",
            "100%",
            `${fmtNum(e.monthlyKwh, 1)} kWh`,
            fmtRp(e.weightedTariffPerKwh),
            fmtRp(e.totalEnergyCostMonthlyIdr),
          ],
        ],
        true
      );

      if (e.homeChargingFeasibility) {
        const hc = e.homeChargingFeasibility;
        drawCalloutBox(
          doc,
          `Kelayakan Charging Rumah: ${hc.statusLabel}`,
          `Daya rumah ${fmtNum(hc.homePowerVa)} VA | Charger ${fmtNum(hc.chargerPowerKw, 2)} kW | Utilisasi ${fmtNum(hc.utilizationPercentage, 1)}% | Estimasi durasi: ${hc.durationFormatted} (${fmtRp(hc.estimatedChargingCostIdr)}/sesi). Rekomendasi daya PLN minimal: ${fmtNum(hc.recommendedPlnVa)} VA.`,
          hc.status === "CUKUP" ? "green" : "amber"
        );
      }

      if (e.batteryRangeFeasibility) {
        const bf = e.batteryRangeFeasibility;
        drawCalloutBox(
          doc,
          `Kecukupan Kapasitas Baterai (${bf.statusLabel})`,
          `Kapasitas ${fmtNum(bf.batteryKwh, 1)} kWh (est. jarak maks ${fmtNum(bf.estimatedMaxRangeKm, 1)} km). Untuk perjalanan ${fmtNum(bf.tripDistanceKm, 1)} km dibutuhkan ${fmtNum(bf.energyNeededKwh, 2)} kWh (${fmtNum(bf.batteryUsedPercentage, 1)}% baterai), sisa estimasi jarak ${fmtNum(bf.estimatedRemainingRangeKm, 1)} km.`,
          bf.status === "CUKUP" ? "blue" : "amber"
        );
      }
    }

    // =========================================================================
    // SECTION 5: TOTAL COST OF OWNERSHIP (TCO) & BATERAI
    // =========================================================================
    if (report.sections.tco) {
      sectionNumber += 1;
      const t = report.sections.tco;
      drawSectionHeader(
        doc,
        sectionNumber,
        `Total Cost of Ownership (TCO ${t.ownershipYears} Tahun) & Baterai`,
        t.sourceLabel
      );

      drawTable(
        doc,
        [
          { header: `Komponen TCO (${t.ownershipYears} Tahun)`, width: 207 },
          { header: "Kendaraan BBM (ICE)", width: 150, align: "right" },
          { header: "Kendaraan Listrik (EV)", width: 150, align: "right" },
        ],
        [
          [
            "Harga Pembelian Awal (OTR)",
            fmtRp(t.icePurchasePriceIdr),
            fmtRp(t.evOtrPriceIdr),
          ],
          [
            "Potongan Insentif / Subsidi Aktif",
            "Rp 0",
            `- ${fmtRp(t.evIncentiveDiscountIdr)}`,
          ],
          [
            "Harga Akuisisi Efektif",
            fmtRp(t.icePurchasePriceIdr),
            fmtRp(t.evEffectivePurchasePriceIdr),
          ],
          [
            `Total Biaya Energi (${t.ownershipYears} Tahun)`,
            fmtRp(t.iceTotalFuelIdr),
            fmtRp(t.evTotalEnergyIdr),
          ],
          [
            `Total Perawatan & STNK (${t.ownershipYears} Tahun)`,
            fmtRp(t.iceTotalMaintenanceIdr),
            fmtRp(t.evTotalMaintenanceIdr),
          ],
          [
            `Total Cost of Ownership (${t.ownershipYears} Tahun)`,
            fmtRp(t.iceTotalTcoIdr),
            fmtRp(t.evTotalTcoIdr),
          ],
        ],
        true
      );

      const tcoText =
        t.tcoWinner === "EV"
          ? `Dalam periode ${t.ownershipYears} tahun, Total Cost of Ownership (TCO) EV lebih hemat ${fmtRp(t.tcoDifferenceIdr)} dibandingkan kendaraan BBM.`
          : t.tcoWinner === "ICE"
          ? `Dalam periode ${t.ownershipYears} tahun, selisih TCO EV masih lebih tinggi ${fmtRp(Math.abs(t.tcoDifferenceIdr))} dibanding BBM karena selisih harga OTR awal.`
          : `Dalam periode ${t.ownershipYears} tahun, TCO kendaraan BBM dan EV relatif setara.`;
      drawCalloutBox(
        doc,
        `Analisis TCO ${t.ownershipYears} Tahun`,
        tcoText,
        t.tcoWinner === "EV" ? "green" : "blue"
      );

      if (t.batteryDegradation || t.batteryReplacement) {
        const batteryRows: string[][] = [];
        if (t.batteryDegradation) {
          const bd = t.batteryDegradation;
          batteryRows.push([
            `Proyeksi Degradasi Baterai (${bd.projectionYears} thn)`,
            `SoH ${fmtNum(bd.projectedSohPercentage, 1)}% (${fmtNum(bd.projectedCapacityKwh, 1)} / ${fmtNum(bd.initialCapacityKwh, 1)} kWh)`,
            bd.healthStatusLabel,
          ]);
        }
        if (t.batteryReplacement) {
          const br = t.batteryReplacement;
          batteryRows.push([
            `Estimasi Penggantian Baterai (${br.horizonYears} thn)`,
            fmtRp(br.totalEstimatedCostIdr),
            `Cadangan ${fmtRp(br.monthlyReserveCostIdr)}/bln (${br.pricePresetName})`,
          ]);
        }
        drawTable(
          doc,
          [
            { header: "Analisis Baterai Jangka Panjang (Estimasi)", width: 187 },
            { header: "Proyeksi / Nilai", width: 140, align: "right" },
            { header: "Keterangan", width: 180 },
          ],
          batteryRows
        );
      }
    }

    // =========================================================================
    // SECTION 6: REKOMENDASI KENDARAAN LISTRIK
    // =========================================================================
    if (report.sections.rekomendasi) {
      sectionNumber += 1;
      const rec = report.sections.rekomendasi;
      const ev = rec.recommendedEv;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Rekomendasi Kendaraan Listrik",
        rec.sourceLabel
      );

      // Highlight card for top recommended EV
      ensureSpace(doc, 92);
      const cardY = doc.y;
      doc.save();
      doc
        .roundedRect(PAGE_MARGIN, cardY, CONTENT_WIDTH, 84, 8)
        .fillAndStroke(COLORS.tint, COLORS.tintBorder);

      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(COLORS.electric)
        .text(
          cleanText(`REKOMENDASI UTAMA - ${rec.suitabilityLabel.toUpperCase()}`),
          PAGE_MARGIN + 12,
          cardY + 10
        );

      doc
        .font("Helvetica-Bold")
        .fontSize(14)
        .fillColor(COLORS.ink)
        .text(cleanText(`${ev.brand} ${ev.modelName}`), PAGE_MARGIN + 12, cardY + 23);

      doc
        .font("Helvetica-Bold")
        .fontSize(13)
        .fillColor(COLORS.electric)
        .text(fmtRp(ev.otrPriceIdr), PAGE_MARGIN + 320, cardY + 22, {
          width: CONTENT_WIDTH - 332,
          align: "right",
        });

      doc
        .font("Helvetica")
        .fontSize(8.2)
        .fillColor(COLORS.body)
        .text(
          cleanText(
            `Jarak Tempuh WLTP: ${ev.wltpRangeKm} km | Baterai: ${fmtNum(ev.batteryKwh, 1)} kWh | Motor: ${fmtNum(ev.motorPowerKw, 1)} kW | Siklus Charge: 1x tiap ~${rec.chargeCycleDays} hari`
          ),
          PAGE_MARGIN + 12,
          cardY + 44,
          { width: CONTENT_WIDTH - 24 }
        );

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(COLORS.mute)
        .text(
          cleanText(
            `Charger: ${ev.chargerType} | Garansi: ${ev.warrantyLabel}${ev.promoLabel ? ` | Promo: ${ev.promoLabel}` : ""}`
          ),
          PAGE_MARGIN + 12,
          cardY + 60,
          { width: CONTENT_WIDTH - 24 }
        );
      doc.restore();
      doc.y = cardY + 94;

      drawCalloutBox(doc, "Alasan Rekomendasi", rec.suitabilityReason, "blue");

      if (rec.alternativeEvs.length > 0) {
        drawTable(
          doc,
          [
            { header: "Alternatif Unit EV Katalog", width: 167 },
            { header: "Harga OTR", width: 100, align: "right" },
            { header: "Jarak WLTP", width: 75, align: "right" },
            { header: "Baterai", width: 70, align: "right" },
            { header: "Konsumsi", width: 95, align: "right" },
          ],
          rec.alternativeEvs.map((alt) => [
            `${alt.brand} ${alt.modelName}`,
            fmtRp(alt.otrPriceIdr),
            `${alt.wltpRangeKm} km`,
            `${fmtNum(alt.batteryKwh, 1)} kWh`,
            `${fmtNum(alt.consumptionKwh100km, 1)} kWh/100km`,
          ])
        );
      }
    }

    // =========================================================================
    // SECTION 7: ESTIMASI EMISI & DAMPAK LINGKUNGAN
    // =========================================================================
    if (report.sections.estimasi_emisi) {
      sectionNumber += 1;
      const em = report.sections.estimasi_emisi;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Estimasi Emisi Karbon (CO2) & Dampak Lingkungan",
        em.sourceLabel
      );

      drawKpiRow(doc, [
        {
          label: "Reduksi Emisi / Tahun",
          value: `${fmtNum(em.annualCo2SavedKg)} kg CO2`,
          sub: `Turun ${em.reductionPercentage}% dibanding BBM`,
          accent: "green",
        },
        {
          label: "Reduksi Emisi (5 Tahun)",
          value: `${fmtNum(em.fiveYearCo2SavedKg)} kg CO2`,
          sub: `${fmtNum(em.fiveYearCo2SavedKg / 1000, 2)} ton CO2 dihemat`,
          accent: "green",
        },
        {
          label: "Ekuivalen Penyerapan",
          value: `${fmtNum(em.equivalentTreesPerYear)} Pohon/thn`,
          sub: "Asumsi 21 kg CO2/pohon/tahun",
          accent: "blue",
        },
      ]);

      drawHorizontalBarPair(
        doc,
        "PERBANDINGAN ESTIMASI EMISI CO2 TAHUNAN (KG CO2 / TAHUN)",
        `BBM (${fmtNum(em.annualIceLiters, 0)} L/thn)`,
        em.annualIceCo2Kg,
        `${fmtNum(em.annualIceCo2Kg)} kg CO2`,
        "#64748B",
        `EV (${fmtNum(em.annualEvKwh, 0)} kWh/thn)`,
        em.annualEvCo2Kg,
        `${fmtNum(em.annualEvCo2Kg)} kg CO2`,
        COLORS.ok
      );
    }

    // =========================================================================
    // SECTION 8: INFORMASI FASILITAS EV & RUTE
    // =========================================================================
    if (report.sections.fasilitas_ev) {
      sectionNumber += 1;
      const fac = report.sections.fasilitas_ev;
      drawSectionHeader(
        doc,
        sectionNumber,
        "Informasi Fasilitas EV & Akses Rute",
        fac.sourceLabel
      );

      if (fac.routeSimulation) {
        const rs = fac.routeSimulation;
        drawCalloutBox(
          doc,
          `Simulasi Rute Fasilitas EV (${rs.travelMode})`,
          `Asal: ${rs.originLabel} -> Tujuan: ${rs.destinationName}${rs.facilityCategory ? ` (${rs.facilityCategory})` : ""}. Estimasi jarak tempuh ${rs.distanceFormatted} dengan waktu perjalanan ${rs.durationFormatted}.${rs.activeTariffLabel ? ` Tarif aktif: ${rs.activeTariffLabel}.` : ""}`,
          "blue"
        );
      }

      if (fac.nearbyFacilities.length > 0) {
        drawTable(
          doc,
          [
            { header: "Nama Fasilitas EV", width: 145 },
            { header: "Tipe", width: 58 },
            { header: "Kota", width: 82 },
            { header: "Spesifikasi Daya", width: 112 },
            { header: "Tarif / Jam Operasional", width: 110 },
          ],
          fac.nearbyFacilities.map((f) => [
            f.name,
            f.category,
            f.city,
            f.powerSpec || "-",
            f.activeTariffLabel || f.operatingHours || "-",
          ])
        );
      }
    }

    // =========================================================================
    // DISCLAIMER & FOOTER ON ALL PAGES
    // =========================================================================
    ensureSpace(doc, 40);
    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(COLORS.mute)
      .text(
        cleanText(
          "Catatan: Seluruh angka dalam laporan ini disusun langsung dari hasil simulasi, katalog kendaraan listrik aktif, tarif energi resmi, dan kebijakan insentif pada platform MobilitiQ saat laporan dibuat. Nilai proyeksi jangka panjang (TCO, degradasi & penggantian baterai, emisi) bersifat estimasi sebagai bahan pertimbangan keputusan."
        ),
        PAGE_MARGIN,
        doc.y + 4,
        { width: CONTENT_WIDTH }
      );

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const pageNum = i - range.start + 1;
      const footerY = 804;

      doc.save();
      doc
        .moveTo(PAGE_MARGIN, footerY - 6)
        .lineTo(PAGE_MARGIN + CONTENT_WIDTH, footerY - 6)
        .lineWidth(0.6)
        .strokeColor(COLORS.line)
        .stroke();

      doc
        .font("Helvetica")
        .fontSize(7.5)
        .fillColor(COLORS.mute)
        .text(
          cleanText(
            `MobilitiQ - Laporan Hasil Simulasi | ID: ${report.meta.simulationId} | Dibuat: ${report.meta.generatedAtFormatted}`
          ),
          PAGE_MARGIN,
          footerY,
          { width: CONTENT_WIDTH - 90, lineBreak: false }
        );

      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(COLORS.body)
        .text(
          `Halaman ${pageNum} dari ${range.count}`,
          PAGE_MARGIN + CONTENT_WIDTH - 85,
          footerY,
          { width: 85, align: "right", lineBreak: false }
        );
      doc.restore();
    }

    doc.end();
  });
}

