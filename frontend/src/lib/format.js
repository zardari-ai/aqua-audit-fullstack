export const PROVINCE_COLORS = {
  Punjab: "#3f7ef7",
  Sindh: "#dd6259",
  "Khyber Pakhtunkhwa": "#2fb8a6",
  Balochistan: "#e9a23b",
};

export const FEATURE_LABELS = {
  avg_NDVI: "Vegetation health (NDVI)",
  avg_NDWI: "Surface moisture (NDWI)",
  avg_NDVI_NDWI_Diff: "Vegetation-moisture gap",
  cropland_share_pct: "Cropland share",
  builtup_share_pct: "Built-up land share",
  dry_point_pct: "Dry observation share",
  Rainfall_mm_Annual_2023: "Annual rainfall in 2023",
  Rainfall_Anomaly_2023_pct: "Rainfall vs long-term average",
  Growth_Rate_pct: "Population growth rate",
};

export const FEATURE_GROUPS = {
  avg_NDVI: "Satellite",
  avg_NDWI: "Satellite",
  avg_NDVI_NDWI_Diff: "Satellite",
  cropland_share_pct: "Land cover",
  builtup_share_pct: "Land cover",
  dry_point_pct: "Dry observations",
  Rainfall_mm_Annual_2023: "Climate",
  Rainfall_Anomaly_2023_pct: "Climate",
  Growth_Rate_pct: "Population",
};

export const FEATURE_DESCRIPTIONS = {
  avg_NDVI: "Satellite vegetation health",
  avg_NDWI: "Satellite surface moisture",
  avg_NDVI_NDWI_Diff: "Vegetation minus moisture signal",
  cropland_share_pct: "Share of area mapped as cropland",
  builtup_share_pct: "Share of area built up",
  dry_point_pct: "Share of points classified dry",
  Rainfall_mm_Annual_2023: "2023 annual rainfall (province level)",
  Rainfall_Anomaly_2023_pct: "2023 rainfall vs long-term average",
  Growth_Rate_pct: "Population growth 2017 to 2023",
};

export const fmtInt = new Intl.NumberFormat("en-US");
export const fmt1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const fmt2 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const n1 = (value) =>
  Number.isFinite(Number(value)) ? fmt1.format(Number(value)) : "—";
export const n2 = (value) =>
  Number.isFinite(Number(value)) ? fmt2.format(Number(value)) : "—";
export const pct1 = (value) => `${n1(Number(value) * 100)}%`;
export const signed = (value) => `${Number(value) >= 0 ? "+" : ""}${n1(value)}%`;

export function m3(value) {
  const amount = Number(value) || 0;
  if (Math.abs(amount) >= 1e9) return `${fmt1.format(amount / 1e9)} B m³`;
  if (Math.abs(amount) >= 1e6) return `${fmt1.format(amount / 1e6)} M m³`;
  if (Math.abs(amount) >= 1e3) return `${fmt1.format(amount / 1e3)} K m³`;
  return `${fmtInt.format(amount)} m³`;
}

export function stressColor(value) {
  if (value >= 60) return "#cf5b52";
  if (value >= 40) return "#d99a35";
  return "#1f9d8b";
}

export function algorithmPredictions(row) {
  try {
    const parsed =
      typeof row.algorithm_predictions === "string"
        ? JSON.parse(row.algorithm_predictions)
        : row.algorithm_predictions;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function initials(name, username) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0].toUpperCase()).join("");
  return letters || String(username || "?").slice(0, 2).toUpperCase();
}

export function formatWhen(iso) {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
