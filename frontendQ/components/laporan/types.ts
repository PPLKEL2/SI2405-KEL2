import type { ReportSectionKey, SimulationModuleType } from "@/lib/simulation-store";

export interface ReportSectionDefinition {
  key: ReportSectionKey;
  title: string;
  description: string;
}

export const REPORT_SECTION_DEFINITIONS: ReportSectionDefinition[] = [
  {
    key: "ringkasan",
    title: "Ringkasan Hasil Simulasi",
    description: "KPI utama penghematan, biaya per km, dan kesimpulan transisi EV.",
  },
  {
    key: "penghematan_biaya",
    title: "Estimasi Penghematan Biaya",
    description: "Proyeksi hemat harian hingga 5 tahun & estimasi balik modal.",
  },
  {
    key: "perbandingan_biaya",
    title: "Perbandingan Biaya Kendaraan",
    description: "Rincian komparasi energi & perawatan rutin BBM vs Listrik.",
  },
  {
    key: "konsumsi_energi",
    title: "Konsumsi Energi & Pengisian Daya",
    description: "Kebutuhan kWh, porsi rumah vs SPKLU, kelayakan daya & jarak baterai.",
  },
  {
    key: "tco",
    title: "Total Cost of Ownership (TCO)",
    description: "Biaya kepemilikan menyeluruh, insentif aktif & proyeksi baterai.",
  },
  {
    key: "rekomendasi",
    title: "Rekomendasi Kendaraan",
    description: "Unit EV paling sesuai dari katalog aktif beserta alternatifnya.",
  },
  {
    key: "estimasi_emisi",
    title: "Estimasi Emisi (CO₂)",
    description: "Perbandingan emisi karbon tahunan & ekuivalen penyerapan pohon.",
  },
  {
    key: "fasilitas_ev",
    title: "Informasi Fasilitas EV",
    description: "Hasil rute SPKLU/SPBKLU & daftar fasilitas pengisian aktif.",
  },
];

export interface CompiledPdfReport {
  meta: {
    reportId: string;
    simulationId: string;
    scenarioName: string;
    generatedAt: string;
    generatedAtFormatted: string;
    preparedFor: {
      name: string;
      email?: string;
      city?: string;
    };
    comparedVehicles: {
      iceName: string;
      evName: string;
      category: "Motor" | "Mobil";
      fuelTypeLabel: string;
    };
    includedSources: Array<{
      module: SimulationModuleType;
      moduleLabel: string;
      simulationId: string;
      scenarioName: string;
      createdAt: string;
      isFromUserHistory: boolean;
    }>;
  };
  selectedSections: ReportSectionKey[];
  sections: {
    ringkasan?: {
      dailyDistanceKm: number;
      monthlyDistanceKm: number;
      annualDistanceKm: number;
      bbmMonthlyOperationalIdr: number;
      evMonthlyOperationalIdr: number;
      monthlySavingsIdr: number;
      annualSavingsIdr: number;
      savingsPercentage: number;
      bbmCostPerKmIdr: number;
      evCostPerKmIdr: number;
      status: "SAVING" | "MORE_EXPENSIVE" | "EQUAL";
      headlineConclusion: string;
      sourceLabel: string;
    };
    penghematan_biaya?: {
      energySavingsDailyIdr: number;
      energySavingsMonthlyIdr: number;
      energySavingsAnnualIdr: number;
      maintenanceSavingsMonthlyIdr: number;
      maintenanceSavingsAnnualIdr: number;
      totalSavingsDailyIdr: number;
      totalSavingsMonthlyIdr: number;
      totalSavingsAnnualIdr: number;
      threeYearSavingsIdr: number;
      fiveYearSavingsIdr: number;
      savingsPercentage: number;
      otrPriceDifferenceIdr: number;
      activeIncentiveDiscountIdr: number;
      netPriceDifferenceIdr: number;
      paybackMonths: number | null;
      paybackLabel: string;
      sourceLabel: string;
    };
    perbandingan_biaya?: {
      iceVehicleName: string;
      evVehicleName: string;
      fuelTypeLabel: string;
      fuelPricePerLiter: number;
      iceKmPerLiter: number;
      evConsumptionKwh100km: number;
      bbmDailyLiters: number;
      bbmMonthlyLiters: number;
      bbmAnnualLiters: number;
      bbmEnergyMonthlyIdr: number;
      bbmEnergyAnnualIdr: number;
      evEnergyMonthlyIdr: number;
      evEnergyAnnualIdr: number;
      bbmMaintenanceMonthlyIdr: number;
      bbmMaintenanceAnnualIdr: number;
      evMaintenanceMonthlyIdr: number;
      evMaintenanceAnnualIdr: number;
      bbmTotalMonthlyIdr: number;
      evTotalMonthlyIdr: number;
      bbmTotalAnnualIdr: number;
      evTotalAnnualIdr: number;
      bbmCostPerKmIdr: number;
      evCostPerKmIdr: number;
      iceMaintenanceComponents: Array<{
        name: string;
        monthlyCostIdr: number;
        annualCostIdr: number;
      }>;
      evMaintenanceComponents: Array<{
        name: string;
        monthlyCostIdr: number;
        annualCostIdr: number;
      }>;
      sourceLabel: string;
    };
    konsumsi_energi?: {
      consumptionKwh100km: number;
      dailyKwh: number;
      monthlyKwh: number;
      annualKwh: number;
      homeChargingPercentage: number;
      spkluChargingPercentage: number;
      homeMonthlyKwh: number;
      spkluMonthlyKwh: number;
      homeTariffPerKwh: number;
      spkluTariffPerKwh: number;
      weightedTariffPerKwh: number;
      homeCostMonthlyIdr: number;
      spkluCostMonthlyIdr: number;
      totalEnergyCostMonthlyIdr: number;
      totalEnergyCostAnnualIdr: number;
      homeChargingFeasibility?: {
        homePowerVa: number;
        chargerPowerKw: number;
        status: "CUKUP" | "CUKUP_BERISIKO" | "TIDAK_CUKUP";
        statusLabel: string;
        durationFormatted: string;
        utilizationPercentage: number;
        recommendedPlnVa: number;
        estimatedChargingCostIdr: number;
        overloadWarning: string | null;
      };
      batteryRangeFeasibility?: {
        evModelName: string;
        tripDistanceKm: number;
        batteryKwh: number;
        estimatedMaxRangeKm: number;
        energyNeededKwh: number;
        batteryUsedPercentage: number;
        estimatedRemainingRangeKm: number;
        status: "CUKUP" | "TIDAK_CUKUP";
        statusLabel: string;
        explanation: string;
      };
      sourceLabel: string;
    };
    tco?: {
      ownershipYears: number;
      icePurchasePriceIdr: number;
      iceTotalFuelIdr: number;
      iceTotalMaintenanceIdr: number;
      iceTotalTcoIdr: number;
      evOtrPriceIdr: number;
      evIncentiveDiscountIdr: number;
      evEffectivePurchasePriceIdr: number;
      evTotalEnergyIdr: number;
      evTotalMaintenanceIdr: number;
      evTotalTcoIdr: number;
      tcoDifferenceIdr: number;
      tcoWinner: "EV" | "ICE" | "EQUAL";
      appliedIncentives: Array<{
        name: string;
        calculationBasis: string;
        estimatedBenefitIdr: number;
      }>;
      batteryDegradation?: {
        projectionYears: number;
        initialCapacityKwh: number;
        projectedCapacityKwh: number;
        projectedSohPercentage: number;
        totalDegradationPercentage: number;
        degradationModelName: string;
        healthStatusLabel: string;
      };
      batteryReplacement?: {
        batteryCapacityKwh: number;
        pricePresetName: string;
        totalEstimatedCostIdr: number;
        horizonYears: number;
        annualReserveCostIdr: number;
        monthlyReserveCostIdr: number;
      };
      sourceLabel: string;
    };
    rekomendasi?: {
      recommendedEv: {
        id: string;
        brand: string;
        modelName: string;
        category: "Motor" | "Mobil";
        otrPriceIdr: number;
        batteryKwh: number;
        consumptionKwh100km: number;
        wltpRangeKm: number;
        motorPowerKw: number;
        chargerType: string;
        warrantyLabel: string;
        promoLabel?: string;
      };
      suitabilityLabel: string;
      suitabilityReason: string;
      chargeCycleDays: number;
      alternativeEvs: Array<{
        id: string;
        brand: string;
        modelName: string;
        otrPriceIdr: number;
        wltpRangeKm: number;
        batteryKwh: number;
        consumptionKwh100km: number;
        promoLabel?: string;
      }>;
      sourceLabel: string;
    };
    estimasi_emisi?: {
      iceEmissionFactorKgPerLiter: number;
      evGridEmissionFactorKgPerKwh: number;
      annualIceLiters: number;
      annualEvKwh: number;
      annualIceCo2Kg: number;
      annualEvCo2Kg: number;
      annualCo2SavedKg: number;
      fiveYearCo2SavedKg: number;
      reductionPercentage: number;
      equivalentTreesPerYear: number;
      sourceLabel: string;
    };
    fasilitas_ev?: {
      routeSimulation?: {
        originLabel: string;
        destinationName: string;
        travelMode: "Motor" | "Mobil";
        distanceFormatted: string;
        durationFormatted: string;
        facilityCategory?: string;
        facilityAddress?: string;
        activeTariffLabel?: string;
      };
      nearbyFacilities: Array<{
        id: number;
        name: string;
        category: "Showroom" | "SPKLU" | "SPBKLU";
        city: string;
        address: string;
        operator: string;
        powerSpec: string;
        operatingHours: string;
        activeTariffLabel?: string;
      }>;
      totalActiveFacilities: number;
      sourceLabel: string;
    };
  };
}

