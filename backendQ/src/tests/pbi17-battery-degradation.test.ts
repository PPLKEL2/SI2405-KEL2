import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { calculateBatteryDegradation } from "../calculations/sprint1-calculators.js";
import { BATTERY_DEGRADATION_MODELS } from "../data/reference-presets.js";
import {
  validateFacilityInput,
  facilityRepository,
} from "../storage/facility-repository.js";

describe("PBI 17 (KEL2-81): Estimasi Penurunan Kapasitas Baterai EV Suite", () => {
  test("KEL2-160: Menyediakan minimal 4 model parameter degradasi baterai yang valid", () => {
    assert.ok(BATTERY_DEGRADATION_MODELS.length >= 4);
    const ids = BATTERY_DEGRADATION_MODELS.map((m) => m.id);
    assert.ok(ids.includes("lfp_standard"));
    assert.ok(ids.includes("nmc_standard"));
    assert.ok(ids.includes("fast_charging_intensive"));
    assert.ok(ids.includes("eco_home_charging"));
  });

  test("KEL2-159: Menolak input kapasitas awal baterai kosong, nol, negatif, < 1 kWh, atau > 500 kWh", () => {
    for (const invalidCap of [undefined, "", 0, -15, 0.5, 501]) {
      const res = calculateBatteryDegradation({
        initialCapacityKwh: invalidCap as any,
        degradationModelId: "lfp_standard",
        projectionYears: 5,
      });
      assert.equal(res.ok, false);
      assert.ok(res.errors?.initialCapacityKwh);
    }
  });

  test("KEL2-161: Menolak input periode proyeksi kosong, nol, negatif, desimal, atau > 20 tahun", () => {
    for (const invalidYears of [undefined, "", 0, -3, 2.5, 21]) {
      const res = calculateBatteryDegradation({
        initialCapacityKwh: 40,
        degradationModelId: "lfp_standard",
        projectionYears: invalidYears as any,
      });
      assert.equal(res.ok, false);
      assert.ok(res.errors?.projectionYears);
    }
  });

  test("KEL2-162: Menghitung proyeksi kapasitas baterai, SoH, jarak tempuh, dan status OPTIMAL / MODERATE / BELOW_WARRANTY secara akurat", () => {
    // 1. Kondisi OPTIMAL (SoH >= 85%): 40 kWh, LFP (1.5%/thn), 5 tahun -> SoH 92.5%, 37 kWh
    const optimal = calculateBatteryDegradation({
      initialCapacityKwh: 40,
      degradationModelId: "lfp_standard",
      projectionYears: 5,
      initialRangeKm: 400,
    });
    assert.equal(optimal.ok, true);
    assert.equal(optimal.data?.initialCapacityKwh, 40);
    assert.equal(optimal.data?.projectedCapacityKwh, 37);
    assert.equal(optimal.data?.capacityLossKwh, 3);
    assert.equal(optimal.data?.projectedSohPercentage, 92.5);
    assert.equal(optimal.data?.projectedRangeKm, 370);
    assert.equal(optimal.data?.healthStatus, "OPTIMAL");
    assert.equal(optimal.data?.yearlyProjections.length, 6);

    // 2. Kondisi MODERATE (70% <= SoH < 85%): 50 kWh, NMC (2.0%/thn), 10 tahun -> SoH 80%, 40 kWh
    const moderate = calculateBatteryDegradation({
      initialCapacityKwh: 50,
      degradationModelId: "nmc_standard",
      projectionYears: 10,
    });
    assert.equal(moderate.ok, true);
    assert.equal(moderate.data?.projectedSohPercentage, 80);
    assert.equal(moderate.data?.projectedCapacityKwh, 40);
    assert.equal(moderate.data?.healthStatus, "MODERATE");

    // 3. Kondisi BELOW_WARRANTY (SoH < 70%): 60 kWh, Intensif (3.0%/thn), 12 tahun -> SoH 64%, 38.4 kWh
    const belowWarranty = calculateBatteryDegradation({
      initialCapacityKwh: 60,
      degradationModelId: "fast_charging_intensive",
      projectionYears: 12,
    });
    assert.equal(belowWarranty.ok, true);
    assert.equal(belowWarranty.data?.projectedSohPercentage, 64);
    assert.equal(belowWarranty.data?.projectedCapacityKwh, 38.4);
    assert.equal(belowWarranty.data?.healthStatus, "BELOW_WARRANTY");
  });

  test("KEL2-163: Menyertakan flag isEstimate dan teks keterangan estimasi (disclaimer)", () => {
    const res = calculateBatteryDegradation({
      initialCapacityKwh: 3.74,
      degradationModelId: "lfp_standard",
      projectionYears: 5,
    });
    assert.equal(res.ok, true);
    assert.equal(res.data?.isEstimate, true);
    assert.ok(res.data?.estimationDisclaimer.toLowerCase().includes("estimasi"));
  });

  test("Revisi Validasi Input 'abcd': Menolak kontak layanan, koordinat, harga layanan, dan input degradasi baterai jika diisi huruf 'abcd'", () => {
    // 1. Kontak layanan diisi 'abcd' atau '021-abcd'
    const badContact = validateFacilityInput({
      name: "SPKLU Test",
      category: "SPKLU",
      city: "Jakarta",
      address: "Jl. Test",
      latitude: -6.2,
      longitude: 106.8,
      operatingHours: "24 Jam",
      contact: "abcd",
    });
    assert.equal(badContact.valid, false);
    assert.ok(badContact.errors.contact);

    const badContactMixed = validateFacilityInput({
      name: "SPKLU Test",
      category: "SPKLU",
      city: "Jakarta",
      address: "Jl. Test",
      latitude: -6.2,
      longitude: 106.8,
      operatingHours: "24 Jam",
      contact: "021-123abcd",
    });
    assert.equal(badContactMixed.valid, false);
    assert.ok(badContactMixed.errors.contact);

    // 2. Latitude & Longitude diisi 'abcd' atau kosong ''
    const badCoords = validateFacilityInput({
      name: "SPKLU Test",
      category: "SPKLU",
      city: "Jakarta",
      address: "Jl. Test",
      latitude: "abcd",
      longitude: "",
      operatingHours: "24 Jam",
      contact: "021-5551234",
    });
    assert.equal(badCoords.valid, false);
    assert.ok(badCoords.errors.latitude);
    assert.ok(badCoords.errors.longitude);

    // 3. Harga layanan diisi 'abcd'
    const badTariff = facilityRepository.validateAndSaveServiceTariff({
      facilityId: 1,
      serviceType: "CHARGING",
      priceIdr: "abcd",
      validFrom: "2027-01-01",
    });
    assert.equal(badTariff.ok, false);
    assert.ok(badTariff.errors?.priceIdr);

    // 4. Degradasi baterai diisi 'abcd'
    const badDeg = calculateBatteryDegradation({
      initialCapacityKwh: "abcd" as any,
      degradationModelId: "lfp_standard",
      projectionYears: "abcd" as any,
      initialRangeKm: "abcd" as any,
    });
    assert.equal(badDeg.ok, false);
    assert.ok(badDeg.errors?.initialCapacityKwh);
    assert.ok(badDeg.errors?.projectionYears);
    assert.ok(badDeg.errors?.initialRangeKm);
  });
});
