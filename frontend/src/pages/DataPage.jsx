import { useState } from "react";
import { useDashboard } from "../context/DashboardContext.jsx";
import {
  PROVINCE_COLORS,
  fmtInt,
  m3,
  n1,
} from "../lib/format.js";
import { exportAlgorithmCsv } from "../lib/csv.js";

export default function DataPage() {
  const { dashboard, rows } = useDashboard();
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("All");
  const [sort, setSort] = useState("stress");

  const audit = dashboard.overview.model.dataAudit || {};
  const holdout = audit.fixedHoldoutDistrictsPerProvince || {};
  const testSet = new Set(
    (dashboard.overview.model.fixedSplit || {}).testDistricts || []
  );
  const isTest = (row) => testSet.has(row.District) || row.model_split === "test";

  const splitRows = [...dashboard.districts].sort(
    (a, b) =>
      a.Province.localeCompare(b.Province) || a.District.localeCompare(b.District)
  );
  const testCount = splitRows.filter(isTest).length;
  const trainCount = splitRows.length - testCount;
  const provinceCounts = Object.fromEntries(
    dashboard.provinces.map((row) => [row.Province, row.districts])
  );

  const term = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matchesSearch =
      !term ||
      row.District.toLowerCase().includes(term) ||
      row.Province.toLowerCase().includes(term);
    const matchesPriority = priority === "All" || row.priority === priority;
    return matchesSearch && matchesPriority;
  });
  if (sort === "shortfall") filtered.sort((a, b) => b.annual_deficit_m3 - a.annual_deficit_m3);
  else if (sort === "population") filtered.sort((a, b) => b.Population_2023 - a.Population_2023);
  else if (sort === "name") filtered.sort((a, b) => a.District.localeCompare(b.District));
  else filtered.sort((a, b) => b.stress_score - a.stress_score);

  return (
    <section className="page active" id="page-data">
      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Train / holdout composition</h3>
            <p>
              83 districts; filled dots are training rows, rings are the fixed 19-district
              holdout.
            </p>
          </div>
          <span className="chip">83 districts</span>
        </header>
        <div className="split-map">
          {splitRows.map((row) => (
            <span
              className={`split-cell ${isTest(row) ? "test" : "train"}`}
              style={{ "--dot": PROVINCE_COLORS[row.Province] || "#8fa3ad" }}
              title={`${row.District} · ${row.Province} · ${
                isTest(row) ? "fixed holdout" : "training"
              }`}
              key={row.District}
            />
          ))}
        </div>
        <div className="split-legend">
          <span>
            <i className="split-swatch train" />
            Training rows · {trainCount}
          </span>
          <span>
            <i className="split-swatch test" />
            Fixed holdout · {testCount}
          </span>
          {Object.entries(holdout).map(([province, count]) => (
            <span key={province}>
              <i
                className="split-swatch test"
                style={{ borderColor: PROVINCE_COLORS[province] || "#8fa3ad" }}
              />
              {province} · {count} of {provinceCounts[province] || "?"} held out
            </span>
          ))}
        </div>
      </article>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>District dataset</h3>
            <p>Search, filter, sort, and export all 83 records.</p>
          </div>
          <div className="tools-inline">
            <input
              className="search"
              type="search"
              placeholder="Search district..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value="All">All priorities</option>
              <option>Critical</option>
              <option>High</option>
              <option>Moderate</option>
              <option>Lower</option>
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="stress">Highest stress</option>
              <option value="shortfall">Largest shortfall</option>
              <option value="population">Largest population</option>
              <option value="name">District name</option>
            </select>
            <span className="chip">{filtered.length} rows</span>
            <button
              className="btn btn-ghost btn-small"
              type="button"
              onClick={() => exportAlgorithmCsv(dashboard)}
            >
              Algorithm predictions CSV
            </button>
          </div>
        </header>
        <div className="table-wrap data-table">
          <div className="t-head">
            <span>District</span>
            <span>Province</span>
            <span>Priority</span>
            <span>Stress</span>
            <span>Model estimate &amp; 80% interval</span>
            <span>Population</span>
            <span>Shortfall</span>
            <span>Access</span>
          </div>
          {filtered.length ? (
            filtered.map((row) => (
              <div className="t-row" key={row.District}>
                <strong>{row.District}</strong>
                <span>{row.Province}</span>
                <span>
                  <span className={`pill ${row.priority}`}>{row.priority}</span>
                </span>
                <strong>{n1(row.stress_score)}</strong>
                <div>
                  <strong>{n1(row.model_predicted_stress_score)}</strong>
                  <small>
                    {n1(row.model_interval_lower_80)} –{" "}
                    {n1(row.model_interval_upper_80)}
                  </small>
                </div>
                <span>{fmtInt.format(row.Population_2023 || 0)}</span>
                <span>{m3(row.annual_deficit_m3)}</span>
                <span>{n1(row.pct_improved_drinking_water)}%</span>
              </div>
            ))
          ) : (
            <div className="empty">No districts match the current filters.</div>
          )}
        </div>
      </article>
    </section>
  );
}
