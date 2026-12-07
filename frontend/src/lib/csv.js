import { algorithmPredictions } from "./format.js";

const csvRow = (headers, row) =>
  headers.map((header) => JSON.stringify(row[header] ?? "")).join(",");

export function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportDistrictsCsv(rows) {
  const headers = [
    "District",
    "Province",
    "priority",
    "stress_score",
    "model_predicted_stress_score",
    "model_interval_lower_80",
    "model_interval_upper_80",
    "Population_2023",
    "annual_need_m3",
    "annual_deficit_m3",
    "pct_improved_drinking_water",
    "Growth_Rate_pct",
    "Rainfall_Anomaly_2023_pct",
  ];
  const csv = [headers.join(",")]
    .concat(rows.map((row) => csvRow(headers, row)))
    .join("\n");
  downloadCsv("pakistan_water_stress_districts.csv", csv);
}

export function exportAlgorithmCsv(dashboard) {
  const model = dashboard.overview.model;
  const names = (model.modelComparison || []).map((row) => row.algorithm);
  const headers = [
    "District",
    "Province",
    "model_split",
    "stress_score",
    "model_predicted_stress_score",
    "model_prediction_sd",
    ...names,
  ];
  const rows = [...dashboard.districts].sort((a, b) =>
    a.District.localeCompare(b.District)
  );
  const csv = [headers.join(",")]
    .concat(
      rows.map((row) => {
        const predictions = algorithmPredictions(row);
        return headers
          .map((header) => {
            const value = header in row ? row[header] : predictions[header];
            return JSON.stringify(value ?? "");
          })
          .join(",");
      })
    )
    .join("\n");
  downloadCsv("pakistan_water_algorithm_predictions.csv", csv);
}
