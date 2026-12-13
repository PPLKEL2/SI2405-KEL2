import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { calculateVehicleFinancing } from "../calculations/sprint1-calculators.js";
import { FINANCING_TENOR_OPTIONS_MONTHS } from "../data/reference-presets.js";

const valid = {
  vehiclePriceIdr: 300_000_000,
  downPaymentIdr: 60_000_000,
  tenorMonths: 36,
  annualInterestRatePct: 6,
};

describe("PBI 16: Estimasi Dana Awal & Cicilan Pembelian EV", () => {
  test("Form input: menerima harga & uang muka angka, string, dan format Rupiah", () => {
    for (const price of [300000000, "300000000", "300.000.000", "Rp 300.000.000"]) {
      const res = calculateVehicleFinancing({ ...valid, vehiclePriceIdr: price as any });
      assert.equal(res.ok, true);
      assert.equal(res.data?.vehiclePriceIdr, 300_000_000);
    }
  });

  test("Tenor: tersedia pilihan 12, 24, 36, 48, 60 bulan dan hanya itu yang diterima", () => {
    assert.deepEqual([...FINANCING_TENOR_OPTIONS_MONTHS], [12, 24, 36, 48, 60]);
    for (const t of FINANCING_TENOR_OPTIONS_MONTHS) {
      assert.equal(calculateVehicleFinancing({ ...valid, tenorMonths: t }).ok, true);
    }
    for (const bad of [undefined, "", 0, 6, 30, 72, -12, "abc", "36abc"]) {
      const res = calculateVehicleFinancing({ ...valid, tenorMonths: bad as any });
      assert.equal(res.ok, false);
      assert.ok(res.errors?.tenorMonths);
    }
  });

  test("Validasi harga: kosong, huruf, notasi ilmiah, nol, negatif, di bawah minimum, di atas maksimum", () => {
    for (const bad of [undefined, "", "abc", "1e8", 0, -5, 999_999, 5_000_000_001]) {
      const res = calculateVehicleFinancing({ ...valid, vehiclePriceIdr: bad as any });
      assert.equal(res.ok, false, `harga ${String(bad)} harus ditolak`);
      assert.ok(res.errors?.vehiclePriceIdr);
    }
  });

  test("Validasi uang muka: kosong, huruf, negatif, sama dengan atau melebihi harga ditolak; 0 diterima", () => {
    for (const bad of [undefined, "", "abc", -1, 300_000_000, 350_000_000]) {
      const res = calculateVehicleFinancing({ ...valid, downPaymentIdr: bad as any });
      assert.equal(res.ok, false, `uang muka ${String(bad)} harus ditolak`);
      assert.ok(res.errors?.downPaymentIdr);
    }
    const zero = calculateVehicleFinancing({ ...valid, downPaymentIdr: 0 });
    assert.equal(zero.ok, true);
    assert.equal(zero.data?.initialFundsIdr, 0);
    assert.equal(zero.data?.loanPrincipalIdr, 300_000_000);
  });

  test("Validasi bunga: di luar 0-30% atau bukan angka ditolak; kosong memakai default 7%", () => {
    for (const bad of [-1, 31, "abc"]) {
      const res = calculateVehicleFinancing({ ...valid, annualInterestRatePct: bad as any });
      assert.equal(res.ok, false);
      assert.ok(res.errors?.annualInterestRatePct);
    }
    const def = calculateVehicleFinancing({ ...valid, annualInterestRatePct: undefined });
    assert.equal(def.data?.annualInterestRatePct, 7);
  });

  test("Perhitungan cicilan bunga flat: 300 jt, DP 60 jt, 36 bulan, 6%/tahun", () => {
    const res = calculateVehicleFinancing(valid);
    assert.equal(res.ok, true);
    const d = res.data!;
    // pokok = 240.000.000; bunga = 240jt x 6% x 3 = 43.200.000; total = 283.200.000; /36 = 7.866.666,67 -> 7.866.667
    assert.equal(d.loanPrincipalIdr, 240_000_000);
    assert.equal(d.monthlyInstallmentIdr, 7_866_667);
    assert.equal(d.totalLoanPaymentIdr, 7_866_667 * 36);
    assert.equal(d.totalInterestIdr, d.totalLoanPaymentIdr - 240_000_000);
    assert.equal(d.initialFundsIdr, 60_000_000);
    assert.equal(d.downPaymentPercentage, 20);
    assert.equal(d.totalPaidIdr, 60_000_000 + d.totalLoanPaymentIdr);
  });

  test("Bunga 0% menghasilkan cicilan = pokok / tenor tanpa bunga", () => {
    const res = calculateVehicleFinancing({ ...valid, annualInterestRatePct: 0, tenorMonths: 24 });
    assert.equal(res.data?.monthlyInstallmentIdr, 10_000_000);
    assert.equal(res.data?.totalInterestIdr, 0);
  });

  test("Tenor lebih panjang menurunkan cicilan bulanan tetapi menaikkan total bunga", () => {
    const short = calculateVehicleFinancing({ ...valid, tenorMonths: 12 }).data!;
    const long = calculateVehicleFinancing({ ...valid, tenorMonths: 60 }).data!;
    assert.ok(long.monthlyInstallmentIdr < short.monthlyInstallmentIdr);
    assert.ok(long.totalInterestIdr > short.totalInterestIdr);
  });

  test("Uang muka lebih besar menurunkan cicilan", () => {
    const small = calculateVehicleFinancing({ ...valid, downPaymentIdr: 30_000_000 }).data!;
    const big = calculateVehicleFinancing({ ...valid, downPaymentIdr: 120_000_000 }).data!;
    assert.ok(big.monthlyInstallmentIdr < small.monthlyInstallmentIdr);
  });
});
