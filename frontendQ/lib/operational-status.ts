export type FacilityOperationalStatusValue =
  | "Beroperasi"
  | "Tutup Sementara"
  | "Dalam Perbaikan";

export interface PublicFacilityOperationalStatus {
  id: number;
  facilityId: number;
  status: FacilityOperationalStatusValue;
  notes: string | null;
  updatedAt: string;
}

export interface FacilityOperationalStatusRecord
  extends PublicFacilityOperationalStatus {
  updatedBy: string;
  updatedByName?: string;
  createdAt: string;
  facilityName?: string;
  facilityCategory?: "Showroom" | "SPKLU" | "SPBKLU";
  facilityCity?: string;
  facilityAddress?: string;
  facilityActive?: boolean;
}

export interface ManagedFacilityWithStatus {
  id: number;
  name: string;
  category: "Showroom" | "SPKLU" | "SPBKLU";
  city: string;
  address: string;
  operatingHours: string;
  active: boolean;
  operationalStatus: FacilityOperationalStatusRecord | null;
}

export const OPERATIONAL_STATUS_OPTIONS: FacilityOperationalStatusValue[] = [
  "Beroperasi",
  "Tutup Sementara",
  "Dalam Perbaikan",
];

export const UNSET_OPERATIONAL_STATUS_LABEL = "Status belum diperbarui";

export interface OperationalStatusPresentation {
  label: string;
  isSet: boolean;
  badgeClass: string;
  dotClass: string;
  panelClass: string;
  popupBgHex: string;
  popupBorderHex: string;
  popupTextHex: string;
  popupDotHex: string;
}

export function getOperationalStatusPresentation(
  status?: FacilityOperationalStatusValue | null
): OperationalStatusPresentation {
  switch (status) {
    case "Beroperasi":
      return {
        label: "Beroperasi",
        isSet: true,
        badgeClass:
          "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
        panelClass: "border-emerald-200 bg-emerald-50/70",
        popupBgHex: "#ECFDF5",
        popupBorderHex: "#A7F3D0",
        popupTextHex: "#047857",
        popupDotHex: "#10B981",
      };
    case "Tutup Sementara":
      return {
        label: "Tutup Sementara",
        isSet: true,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        dotClass: "bg-amber-500",
        panelClass: "border-amber-200 bg-amber-50/70",
        popupBgHex: "#FFFBEB",
        popupBorderHex: "#FDE68A",
        popupTextHex: "#B45309",
        popupDotHex: "#F59E0B",
      };
    case "Dalam Perbaikan":
      return {
        label: "Dalam Perbaikan",
        isSet: true,
        badgeClass: "bg-red-50 text-red-700 border-red-200",
        dotClass: "bg-red-500",
        panelClass: "border-red-200 bg-red-50/70",
        popupBgHex: "#FEF2F2",
        popupBorderHex: "#FECACA",
        popupTextHex: "#B91C1C",
        popupDotHex: "#EF4444",
      };
    default:
      return {
        label: UNSET_OPERATIONAL_STATUS_LABEL,
        isSet: false,
        badgeClass: "bg-slate-100 text-slate-600 border-slate-300",
        dotClass: "bg-slate-400",
        panelClass: "border-slate-200 bg-slate-50",
        popupBgHex: "#F1F5F9",
        popupBorderHex: "#CBD5E1",
        popupTextHex: "#475569",
        popupDotHex: "#94A3B8",
      };
  }
}

export function formatOperationalStatusTimestamp(
  isoString?: string | null
): string {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "—";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(parsed);

  return `${formatted} WIB`;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

