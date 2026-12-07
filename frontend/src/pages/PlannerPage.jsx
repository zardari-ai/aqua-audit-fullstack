import { useState } from "react";
import { useDashboard } from "../context/DashboardContext.jsx";
import { PROVINCE_COLORS, clamp, fmtInt, m3, pct1 } from "../lib/format.js";

export default function PlannerPage() {
  const { rows } = useDashboard();
  const [coverage, setCoverage] = useState(10);
  const delta = coverage;

  const totalDeficit = rows.reduce((sum, row) => sum + (row.annual_deficit_m3 || 0), 0);
  let reduction = 0;
  let people = 0;
  const byProvince = {};

  rows.forEach((row) => {
    const population = row.Population_2023 || 0;
    const access = clamp(row.pct_improved_drinking_water || 0, 0, 100);
    const unserved = population * (1 - access / 100);
    const reached = Math.min(unserved, (population * delta) / 100);
    const water = (reached * 50 * 365) / 1000;
    const saved = Math.min(row.annual_deficit_m3 || 0, water);
    reduction += saved;
    people += reached;
    byProvince[row.Province] = (byProvince[row.Province] || 0) + saved;
  });

  const entries = Object.entries(byProvince).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, value]) => value), 1);

  return (
    <section className="page active" id="page-planner">
      <div className="grid one-two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Coverage planner</h3>
              <p>Estimate the effect of raising improved-water access.</p>
            </div>
            <span className="chip">Scenario</span>
          </header>
          <label className="range-label">
            Improved-water access increase
            <strong>
              <span>{coverage}</span> percentage points
            </strong>
            <input
              type="range"
              min="0"
              max="30"
              value={coverage}
              step="1"
              onChange={(event) => setCoverage(Number(event.target.value))}
            />
          </label>
          <div className="plan-results">
            <div>
              <span>Shortfall reduced per year</span>
              <strong>{m3(reduction)}</strong>
            </div>
            <div>
              <span>People reached</span>
              <strong>{fmtInt.format(Math.round(people))}</strong>
            </div>
            <div>
              <span>Current shortfall avoided</span>
              <strong>{pct1(totalDeficit ? reduction / totalDeficit : 0)}</strong>
            </div>
          </div>
          <p className="note">
            Assumes 50 litres per person per day and that new access reaches currently
            unserved people. Savings are capped by each district's estimated shortfall, so
            this is a planning estimate, not a measured supply volume.
          </p>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Reduction by province</h3>
              <p>At the selected coverage increase.</p>
            </div>
          </header>
          <div className="rank-list">
            {entries.length ? (
              entries.map(([province, value]) => (
                <div className="rank-row" key={province}>
                  <div className="rank-name">
                    {province}
                    <small>{pct1(totalDeficit ? value / totalDeficit : 0)} of total</small>
                  </div>
                  <div className="rank-track">
                    <i
                      style={{
                        width: `${Math.max(3, (value / max) * 100)}%`,
                        background: PROVINCE_COLORS[province] || "#2fb8a6",
                      }}
                    />
                  </div>
                  <div className="rank-value">{m3(value)}</div>
                </div>
              ))
            ) : (
              <div className="empty">No districts in this view.</div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
