import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateEmissionEstimate,
  DEFAULT_EV_EMISSION_UNITS,
  formatDecimalId,
  formatKgCo2e,
} from "./emission-calculator.ts";

const defaultEv = DEFAULT_EV_EMISSION_UNITS[0];

describe("Emission Calculator (PBI 13 / KEL2-74)", () => {
  it("computes default Pertalite 60 km/day, 45 km/L accurately", () => {
    const res = calculateEmissionEstimate({
      fuelTypeId: "pertalite",
      distanceKmPerDayRaw: "60",
      efficiencyKmPerLiterRaw: "45",
      evUnit: defaultEv,
      useSolarRooftop: false,
    });

    assert.equal(res.ok, true);
    assert.ok(res.data);
    assert.equal(formatKgCo2e(res.data.bbmDailyKg), "3,04 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmMonthlyKg), "91,20 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmYearlyKg), "1.109,60 kg CO₂e");
    assert.equal(formatDecimalId(res.data.bbmYearlyTon, 2), "1,11");
    assert.equal(res.data.fuel.source, "Kementerian ESDM / IPCC 2006 Guidelines");
  });

  it("computes 100 km/day with Mobil Standar 12 km/L", () => {
    const res = calculateEmissionEstimate({
      fuelTypeId: "pertalite",
      distanceKmPerDayRaw: "100",
      efficiencyKmPerLiterRaw: "12",
      evUnit: defaultEv,
      useSolarRooftop: false,
    });

    assert.equal(res.ok, true);
    assert.ok(res.data);
    assert.equal(formatKgCo2e(res.data.bbmDailyKg), "19,00 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmMonthlyKg), "570,00 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmYearlyKg), "6.935,00 kg CO₂e");
  });

  it("updates emission factor and source when Solar is selected", () => {
    const res = calculateEmissionEstimate({
      fuelTypeId: "solar",
      distanceKmPerDayRaw: "60",
      efficiencyKmPerLiterRaw: "45",
      evUnit: defaultEv,
      useSolarRooftop: false,
    });

    assert.equal(res.ok, true);
    assert.ok(res.data);
    assert.equal(res.data.fuel.name, "Solar / BioSolar");
    assert.equal(res.data.fuel.kgCo2ePerLiter, 2.68);
    assert.equal(formatKgCo2e(res.data.bbmDailyKg), "3,57 kg CO₂e");
  });

  it("supports solar rooftop charging lower emission factor (0.05 kg CO2e/kWh)", () => {
    const grid = calculateEmissionEstimate({
      fuelTypeId: "pertalite",
      distanceKmPerDayRaw: "60",
      efficiencyKmPerLiterRaw: "45",
      evUnit: defaultEv,
      useSolarRooftop: false,
    });
    const solar = calculateEmissionEstimate({
      fuelTypeId: "pertalite",
      distanceKmPerDayRaw: "60",
      efficiencyKmPerLiterRaw: "45",
      evUnit: defaultEv,
      useSolarRooftop: true,
    });

    assert.ok(grid.data && solar.data);
    assert.equal(solar.data.evEmissionFactorKgPerKwh, 0.05);
    assert.ok(solar.data.evYearlyKg < grid.data.evYearlyKg);
    assert.ok(solar.data.annualReductionKg > grid.data.annualReductionKg);
  });

  it("accepts boundary distance 0 km without NaN or Infinity", () => {
    const res = calculateEmissionEstimate({
      fuelTypeId: "pertalite",
      distanceKmPerDayRaw: "0",
      efficiencyKmPerLiterRaw: "45",
      evUnit: defaultEv,
      useSolarRooftop: false,
    });

    assert.equal(res.ok, true);
    assert.ok(res.data);
    assert.equal(formatKgCo2e(res.data.bbmDailyKg), "0,00 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmMonthlyKg), "0,00 kg CO₂e");
    assert.equal(formatKgCo2e(res.data.bbmYearlyKg), "0,00 kg CO₂e");
    assert.equal(res.data.reductionPercentage, 0);
    assert.equal(Number.isFinite(res.data.annualReductionKg), true);
  });

  it("rejects empty, zero efficiency, and negative inputs", () => {
    const invalidCases = [
      { d: "", e: "45" },
      { d: "-10", e: "45" },
      { d: "60", e: "" },
      { d: "60", e: "0" },
      { d: "60", e: "-5" },
    ];
    for (const c of invalidCases) {
      const res = calculateEmissionEstimate({
        fuelTypeId: "pertalite",
        distanceKmPerDayRaw: c.d,
        efficiencyKmPerLiterRaw: c.e,
        evUnit: defaultEv,
        useSolarRooftop: false,
      });
      assert.equal(res.ok, false);
      assert.equal(res.data, undefined);
      assert.ok(res.error && res.error.length > 0);
    }
  });
});
