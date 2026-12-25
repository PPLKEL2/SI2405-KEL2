"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiHttpError, formatNumberId, formatRupiah } from "@/lib/api";

interface EvCatalogItem {
  id: string;
  brand: string;
  modelName: string;
  category: "Motor" | "Mobil";
  otrPriceIdr?: number;
  isActive: boolean;
}

interface VehicleFinancingResult {
  evModelId?: string;
  evModelName?: string;
  vehiclePriceIdr: number;
  downPaymentIdr: number;
  downPaymentPercentage: number;
  loanPrincipalIdr: number;
  tenorMonths: number;
  tenorYears: number;
  annualInterestRatePct: number;
  interestMethodLabel: string;
  totalInterestIdr: number;
  totalLoanPaymentIdr: number;
  monthlyInstallmentIdr: number;
  initialFundsIdr: number;
  totalPaidIdr: number;
  assumptionLabel: string;
  explanation: string;
}

// Batas validasi (disamakan dengan backend)
const TENOR_OPTIONS = [12, 24, 36, 48, 60] as const;
const MIN_PRICE = 1_000_000;
const MAX_PRICE = 5_000_000_000;
const MAX_RATE = 30;
const DP_QUICK_PERCENTS = [10, 20, 30, 40];

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function formatThousands(digits: string): string {
  return digits === "" ? "" : Number(digits).toLocaleString("id-ID");
}

export default function CicilanEvPage() {
  const [evModels, setEvModels] = useState<EvCatalogItem[]>([]);
  const [selectedEvId, setSelectedEvId] = useState<string>("");

  // Subtask 1: input harga kendaraan & uang muka (disimpan sebagai digit mentah)
  const [priceDigits, setPriceDigits] = useState<string>("");
  const [dpDigits, setDpDigits] = useState<string>("");
  // Subtask 2: tenor pembayaran
  const [tenor, setTenor] = useState<number>(36);
  const [rateInput, setRateInput] = useState<string>("7");

  const [calculating, setCalculating] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<VehicleFinancingResult | null>(null);
  const [touched, setTouched] = useState<boolean>(false);
  const requestSeqRef = useRef<number>(0);

  // Daftar unit EV aktif dari katalog (opsional, untuk mengisi harga OTR otomatis)
  useEffect(() => {
    apiFetch<{ data: EvCatalogItem[] }>("/ev-models?activeOnly=true")
      .then((res) =>
        setEvModels(
          (res.data || []).filter(
            (m) => m && m.isActive !== false && Number(m.otrPriceIdr) > 0
          )
        )
      )
      .catch(() => setEvModels([]));
  }, []);

  const handleSelectEv = (id: string) => {
    setSelectedEvId(id);
    setServerError(null);
    const ev = evModels.find((m) => m.id === id);
    if (ev && ev.otrPriceIdr) {
      const price = String(Math.round(ev.otrPriceIdr));
      setPriceDigits(price);
      setDpDigits(String(Math.round(ev.otrPriceIdr * 0.2)));
    }
  };

  const applyDpPercent = (pct: number) => {
    const price = Number(priceDigits);
    if (!price) return;
    setDpDigits(String(Math.round((price * pct) / 100)));
    setServerError(null);
  };

  // Subtask 3: validasi harga, uang muka, tenor, dan bunga
  const price = priceDigits === "" ? NaN : Number(priceDigits);
  const dp = dpDigits === "" ? NaN : Number(dpDigits);
  const rateText = rateInput.trim().replace(",", ".");
  const rate = rateText === "" ? NaN : Number(rateText);

  const priceError: string | null =
    priceDigits === ""
      ? "Harga kendaraan wajib diisi."
      : price < MIN_PRICE
      ? `Harga kendaraan minimal ${formatRupiah(MIN_PRICE)}.`
      : price > MAX_PRICE
      ? `Harga kendaraan maksimal ${formatRupiah(MAX_PRICE)}.`
      : null;

  const dpError: string | null =
    dpDigits === ""
      ? "Uang muka wajib diisi (isi 0 jika tanpa uang muka)."
      : !priceError && dp >= price
      ? "Uang muka harus lebih kecil dari harga kendaraan."
      : null;

  const tenorError: string | null = (TENOR_OPTIONS as readonly number[]).includes(tenor)
    ? null
    : "Tenor pembayaran wajib dipilih.";

  const rateError: string | null =
    rateText === "" || !/^\d+(\.\d+)?$/.test(rateText) || !Number.isFinite(rate)
      ? "Bunga per tahun harus berupa angka (contoh: 7 atau 7,5)."
      : rate > MAX_RATE
      ? `Bunga per tahun maksimal ${MAX_RATE}%.`
      : null;

  const validationErrors = [priceError, dpError, tenorError, rateError].filter(
    (e): e is string => e !== null
  );
  const hasClientError = validationErrors.length > 0;

  // Subtask 4: perhitungan dilakukan di backend dan dijalankan ulang saat input berubah
  const runCalculation = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setCalculating(true);
    setServerError(null);
    try {
      const res = await apiFetch<{ data: VehicleFinancingResult }>(
        "/calculations/vehicle-financing",
        {
          method: "POST",
          body: JSON.stringify({
            evModelId: selectedEvId || undefined,
            vehiclePriceIdr: price,
            downPaymentIdr: dp,
            tenorMonths: tenor,
            annualInterestRatePct: rate,
          }),
        }
      );
      if (seq === requestSeqRef.current) setResult(res.data);
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setResult(null);
        setServerError(
          err instanceof ApiHttpError
            ? err.message
            : "Gagal menghitung estimasi cicilan. Periksa koneksi backend."
        );
      }
    } finally {
      if (seq === requestSeqRef.current) setCalculating(false);
    }
  }, [selectedEvId, price, dp, tenor, rate]);

  useEffect(() => {
    if (hasClientError) {
      requestSeqRef.current += 1;
      setResult(null);
      setCalculating(false);
      return;
    }
    runCalculation();
  }, [hasClientError, runCalculation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!hasClientError) runCalculation();
  };

  // Pesan error baru tampil setelah pengguna mulai mengisi / menekan hitung
  const interacted = touched || priceDigits !== "" || dpDigits !== "";
  const activeError = interacted ? validationErrors[0] || serverError : serverError;
  const showResults = !hasClientError && !serverError && result !== null;

  const inputCls = (hasError: boolean) =>
    `h-10 w-full rounded-xl border bg-white px-3 text-xs font-medium text-slate-900 focus:outline-none ${
      hasError && interacted
        ? "border-red-300 focus:border-red-500"
        : "border-slate-200 focus:border-[#2563EB]"
    }`;

  return (
    <AppShell>
      <div className="max-w-[1180px]">
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Simulasi Dana Awal &amp; Cicilan EV
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Perkirakan uang muka dan cicilan bulanan pembelian kendaraan listrik agar Anda tahu beban
            finansialnya sebelum membeli.
          </p>
        </div>

        <div
          data-testid="assumption-banner"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-[#EEF5FF] px-4 py-3 text-xs text-slate-700"
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2563EB] text-[11px] font-bold text-white">
            i
          </span>
          <p className="leading-relaxed">
            <strong className="text-slate-900">Asumsi:</strong> bunga <strong>flat</strong> per tahun,
            belum termasuk biaya administrasi, asuransi, dan pajak. Hasil merupakan{" "}
            <strong>estimasi</strong>; angka resmi mengikuti penawaran lembaga pembiayaan.
          </p>
        </div>

        {activeError && (
          <div
            data-testid="validation-message"
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700"
          >
            {activeError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
          {/* Subtask 1 & 2: Form harga, uang muka, tenor */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            {evModels.length > 0 && (
              <div className="mb-4">
                <label htmlFor="ev-model-select" className="mb-1.5 block text-xs font-bold text-slate-800">
                  Pilih unit dari katalog (opsional)
                </label>
                <select
                  id="ev-model-select"
                  data-testid="ev-model-select"
                  value={selectedEvId}
                  onChange={(e) => handleSelectEv(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">Isi harga secara manual</option>
                  {evModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.brand} {m.modelName} · {formatRupiah(m.otrPriceIdr)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-4">
              <label htmlFor="vehicle-price" className="mb-1.5 block text-xs font-bold text-slate-800">
                1. Harga kendaraan (Rp)
              </label>
              <input
                id="vehicle-price"
                data-testid="vehicle-price-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="contoh: 300.000.000"
                value={formatThousands(priceDigits)}
                onChange={(e) => {
                  setPriceDigits(digitsOnly(e.target.value));
                  setServerError(null);
                }}
                className={inputCls(priceError !== null)}
              />
            </div>

            <div className="mb-4">
              <label htmlFor="down-payment" className="mb-1.5 block text-xs font-bold text-slate-800">
                2. Uang muka / DP (Rp)
              </label>
              <input
                id="down-payment"
                data-testid="down-payment-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="contoh: 60.000.000"
                value={formatThousands(dpDigits)}
                onChange={(e) => {
                  setDpDigits(digitsOnly(e.target.value));
                  setServerError(null);
                }}
                className={inputCls(dpError !== null)}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {DP_QUICK_PERCENTS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    data-testid={`dp-percent-${pct}`}
                    disabled={!priceDigits}
                    onClick={() => applyDpPercent(pct)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <span className="mb-1.5 block text-xs font-bold text-slate-800">3. Tenor pembayaran</span>
              <div role="radiogroup" aria-label="Tenor pembayaran" className="grid grid-cols-5 gap-2">
                {TENOR_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={tenor === t}
                    data-testid={`tenor-${t}`}
                    onClick={() => {
                      setTenor(t);
                      setServerError(null);
                    }}
                    className={`rounded-xl border px-1 py-2 text-center text-xs font-bold transition ${
                      tenor === t
                        ? "border-[#2563EB] bg-[#2563EB] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB]"
                    }`}
                  >
                    {t}
                    <span className="block text-[10px] font-medium opacity-80">bulan</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-5">
              <label htmlFor="interest-rate" className="mb-1.5 block text-xs font-bold text-slate-800">
                4. Bunga flat per tahun (%)
              </label>
              <input
                id="interest-rate"
                data-testid="interest-rate-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={rateInput}
                onChange={(e) => {
                  setRateInput(e.target.value.replace(/[^0-9.,]/g, ""));
                  setServerError(null);
                }}
                className={inputCls(rateError !== null)}
              />
              <p className="mt-1 text-[11px] text-slate-500">Isi 0 untuk cicilan tanpa bunga.</p>
            </div>

            <button
              type="submit"
              data-testid="calculate-button"
              disabled={calculating}
              className="h-10 w-full rounded-xl bg-[#2563EB] text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {calculating ? "Menghitung..." : "Hitung Estimasi"}
            </button>
          </form>

          {/* Subtask 5: tampilan hasil */}
          <div>
            {!showResults ? (
              <div
                data-testid="result-placeholder"
                className="grid min-h-[280px] place-items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500"
              >
                {calculating
                  ? "Menghitung estimasi..."
                  : "Isi harga kendaraan, uang muka, dan pilih tenor untuk melihat estimasi dana awal dan cicilan bulanan."}
              </div>
            ) : (
              <div data-testid="result-panel" className="space-y-4">
                {result.evModelName && (
                  <p className="text-xs font-semibold text-slate-600">
                    Unit: <span className="text-slate-900">{result.evModelName}</span>
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-blue-200 bg-[#EEF5FF] p-5">
                    <p className="text-xs font-semibold text-slate-600">Dana awal (uang muka)</p>
                    <p data-testid="result-initial-funds" className="num mt-1 text-2xl font-extrabold text-slate-900">
                      {formatRupiah(result.initialFundsIdr)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {formatNumberId(result.downPaymentPercentage, 1)}% dari harga kendaraan
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                    <p className="text-xs font-semibold text-slate-600">Estimasi cicilan per bulan</p>
                    <p data-testid="result-monthly" className="num mt-1 text-2xl font-extrabold text-slate-900">
                      {formatRupiah(result.monthlyInstallmentIdr)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">selama {result.tenorMonths} bulan</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
                  <h2 className="mb-3 text-sm font-bold text-slate-900">Rincian pembayaran</h2>
                  <dl className="divide-y divide-slate-100">
                    {[
                      ["Harga kendaraan", result.vehiclePriceIdr, "result-price"],
                      ["Uang muka", result.downPaymentIdr, "result-dp"],
                      ["Pokok pembiayaan", result.loanPrincipalIdr, "result-principal"],
                      [
                        `Total bunga (${formatNumberId(result.annualInterestRatePct, 2)}% flat/tahun)`,
                        result.totalInterestIdr,
                        "result-interest",
                      ],
                      ["Total cicilan", result.totalLoanPaymentIdr, "result-total-loan"],
                    ].map(([label, value, testId]) => (
                      <div key={String(testId)} className="flex items-center justify-between py-2">
                        <dt className="text-slate-500">{label}</dt>
                        <dd data-testid={String(testId)} className="num font-bold text-slate-900">
                          {formatRupiah(Number(value))}
                        </dd>
                      </div>
                    ))}
                    <div className="flex items-center justify-between py-2">
                      <dt className="font-bold text-slate-900">Total seluruh pengeluaran</dt>
                      <dd data-testid="result-total-paid" className="num font-extrabold text-[#2563EB]">
                        {formatRupiah(result.totalPaidIdr)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <p data-testid="result-explanation" className="text-xs leading-relaxed text-slate-600">
                  {result.explanation}
                </p>
                <p className="text-[11px] leading-relaxed text-slate-500">{result.assumptionLabel}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
