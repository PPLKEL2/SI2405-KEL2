import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { calculateBatteryReplacementCost } from "../calculations/sprint1-calculators.js";
import { BATTERY_REPLACEMENT_PRICE_PRESETS } from "../data/reference-presets.js";

describe("PBI 18 (KEL2-80): Estimasi Biaya Penggantian Baterai EV Suite", () => {
  test("KEL2-165: Menyediakan minimal 4 parameter harga penggantian baterai dengan satuan Rp/kWh dan periode acuan jelas", () => {
    assert.ok(BATTERY_REPLACEMENT_PRICE_PRESETS.length >= 4);
    const ids = BATTERY_REPLACEMENT_PRICE_PRESETS.map((p) => p.id);
    assert.ok(ids.includes("lfp_car_standard"));
    assert.ok(ids.includes("nmc_car_performance"));
    assert.ok(ids.includes("lfp_motorcycle_pack"));
    assert.ok(ids.includes("remanufactured_modular"));

    for (const preset of BATTERY_REPLACEMENT_PRICE_PRESETS) {
      assert.ok(preset.pricePerKwhIdr >= 100000);
      assert.equal(preset.unitLabel, "Rp/kWh");
      assert.ok(preset.referencePeriod.length > 0);
    }
  });

  test("KEL2-164 & KEL2-168: Menolak input kapasitas baterai kosong, huruf 'abcd', nol, negatif, < 1 kWh, atau > 500 kWh, serta mendukung desimal koma '37,9'", () => {
    for (const invalidCap of [
      undefined,
      "",
      "abcd",
      "40abcd",
      "1e2",
      0,
      -20,
      0.4,
      501,
    ]) {
      const res = calculateBatteryReplacementCost({
        batteryCapacityKwh: invalidCap as any,
        pricePresetId: "lfp_car_standard",
      });
      assert.equal(res.ok, false);
      assert.ok(res.errors?.batteryCapacityKwh);
    }

    const commaCapRes = calculateBatteryReplacementCost({
      batteryCapacityKwh: "37,9" as any,
      pricePresetId: "lfp_car_standard",
    });
    assert.equal(commaCapRes.ok, true);
    assert.equal(commaCapRes.data?.batteryCapacityKwh, 37.9);
  });

  test("KEL2-168: Menolak parameter harga kustom atau periode perencanaan yang tidak valid", () => {
    const badPrice = calculateBatteryReplacementCost({
      batteryCapacityKwh: 40,
      pricePresetId: "lfp_car_standard",
      customPricePerKwhIdr: -5000,
    });
    assert.equal(badPrice.ok, false);
    assert.ok(badPrice.errors?.customPricePerKwhIdr);

    const badHorizon = calculateBatteryReplacementCost({
      batteryCapacityKwh: 40,
      pricePresetId: "lfp_car_standard",
      horizonYears: 0,
    });
    assert.equal(badHorizon.ok, false);
    assert.ok(badHorizon.errors?.horizonYears);

    const badPreset = calculateBatteryReplacementCost({
      batteryCapacityKwh: 40,
      pricePresetId: "preset_tidak_ada",
    });
    assert.equal(badPreset.ok, false);
    assert.ok(badPreset.errors?.pricePresetId);

    for (const invalidPrice of ["", "abcd", 0, -5000, 50000, 25000000, NaN]) {
      const badPriceItem = calculateBatteryReplacementCost({
        batteryCapacityKwh: 40,
        pricePresetId: "lfp_car_standard",
        customPricePerKwhIdr: invalidPrice as any,
      });
      assert.equal(badPriceItem.ok, false);
      assert.ok(badPriceItem.errors?.customPricePerKwhIdr);
    }

    for (const invalidInstall of ["", "abcd", -100, 60000000, NaN]) {
      const badInstall = calculateBatteryReplacementCost({
        batteryCapacityKwh: 40,
        pricePresetId: "lfp_car_standard",
        customInstallationFeeIdr: invalidInstall as any,
      });
      assert.equal(badInstall.ok, false);
      assert.ok(badInstall.errors?.customInstallationFeeIdr);
    }

    for (const invalidYears of ["", "abcd", 0, -5, 3.5, 25, NaN]) {
      const badYears = calculateBatteryReplacementCost({
        batteryCapacityKwh: 40,
        pricePresetId: "lfp_car_standard",
        horizonYears: invalidYears as any,
      });
      assert.equal(badYears.ok, false);
      assert.ok(badYears.errors?.horizonYears);
    }
  });

  test("KEL2-166 & KEL2-167: Menghitung estimasi biaya penggantian baterai, cadangan tahunan/bulanan, serta menyertakan satuan & periode jelas", () => {
    // 40 kWh, LFP Mobil Standar (Rp 2.200.000/kWh + instalasi Rp 3.500.000), horizon 8 tahun
    // Pack = 40 * 2.200.000 = Rp 88.000.000
    // Total = 88.000.000 + 3.500.000 = Rp 91.500.000
    // Tahunan (8 thn) = 91.500.000 / 8 = Rp 11.437.500
    // Bulanan (96 bln) = 91.500.000 / 96 = Rp 953.125
    const res = calculateBatteryReplacementCost({
      batteryCapacityKwh: 40,
      pricePresetId: "lfp_car_standard",
      horizonYears: 8,
    });
    assert.equal(res.ok, true);
    assert.equal(res.data?.batteryCapacityKwh, 40);
    assert.equal(res.data?.pricePerKwhIdr, 2200000);
    assert.equal(res.data?.packCostIdr, 88000000);
    assert.equal(res.data?.installationFeeIdr, 3500000);
    assert.equal(res.data?.totalEstimatedCostIdr, 91500000);
    assert.equal(res.data?.horizonYears, 8);
    assert.equal(res.data?.annualReserveCostIdr, 11437500);
    assert.equal(res.data?.monthlyReserveCostIdr, 953125);
    assert.equal(res.data?.currencyUnit, "IDR (Rupiah)");
    assert.equal(res.data?.priceUnitLabel, "Rp/kWh");
    assert.ok(res.data?.referencePeriod.includes("2026"));
    assert.ok(res.data?.horizonPeriodLabel.includes("8 Tahun"));
  });

  test("KEL2-168: Hasil perhitungan ditandai sebagai estimasi (isEstimate = true) lengkap dengan label dan disclaimer", () => {
    const res = calculateBatteryReplacementCost({
      batteryCapacityKwh: 3.75,
      pricePresetId: "lfp_motorcycle_pack",
      horizonYears: 5,
    });
    assert.equal(res.ok, true);
    assert.equal(res.data?.isEstimate, true);
    assert.ok(
      res.data?.estimationBadgeLabel.toLowerCase().includes("estimasi")
    );
    assert.ok(
      res.data?.estimationDisclaimer.toLowerCase().includes("estimasi")
    );
  });
});
