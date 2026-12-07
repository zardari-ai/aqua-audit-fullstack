import { useEffect, useMemo, useState } from "react";
import { useDashboard } from "../context/DashboardContext.jsx";
import {
  PROVINCE_COLORS,
  clamp,
  fmtInt,
  m3,
  n1,
  signed,
  stressColor,
} from "../lib/format.js";

function MetricRow({ label, value, width, display, color }) {
  return (
    <div className="metric-row">
      <span>{label}</span>
      <div className="metric-track">
        <i
          style={{
            width: `${clamp(width, 2, 100)}%`,
            ...(color ? { background: color } : {}),
          }}
        />
      </div>
      <strong>{display}</strong>
    </div>
  );
}

export default function DistrictsPage() {
  const { dashboard, rows, province } = useDashboard();
  const [districtName, setDistrictName] = useState(null);
  const [compareName, setCompareName] = useState(null);

  useEffect(() => {
    setDistrictName(null);
    setCompareName(null);
  }, [province]);

  const names = useMemo(
    () => [...rows].sort((a, b) => a.District.localeCompare(b.District)),
    [rows]
  );

  const district =
    rows.find((row) => row.District === districtName) ||
    [...rows].sort((a, b) => b.stress_score - a.stress_score)[0] ||
    rows[0];
  const other =
    rows.find((row) => row.District === compareName && row.District !== district?.District) ||
    names.find((row) => row.District !== district?.District) ||
    district;

  if (!district) return null;

  const color = stressColor(district.stress_score);
  const circumference = 2 * Math.PI * 56;
  const dash = (clamp(district.stress_score, 0, 100) / 100) * circumference;

  const pop2017 = district.Population_2017 || 0;
  const pop2023 = district.Population_2023 || 0;
  const maxPop = Math.max(pop2017, pop2023, 1);
  const growth = pop2017 ? ((pop2023 - pop2017) / pop2017) * 100 : 0;

  const compareRows = [
    ["Stress index", n1(district.stress_score), n1(other.stress_score)],
    ["Model estimate", n1(district.model_predicted_stress_score), n1(other.model_predicted_stress_score)],
    [
      "80% interval",
      `${n1(district.model_interval_lower_80)} – ${n1(district.model_interval_upper_80)}`,
      `${n1(other.model_interval_lower_80)} – ${n1(other.model_interval_upper_80)}`,
    ],
    [
      "Population 2023",
      fmtInt.format(district.Population_2023 || 0),
      fmtInt.format(other.Population_2023 || 0),
    ],
    [
      "Improved access",
      `${n1(district.pct_improved_drinking_water)}%`,
      `${n1(other.pct_improved_drinking_water)}%`,
    ],
    [
      "Growth 2017–23",
      `${n1(district.Growth_Rate_pct)}%`,
      `${n1(other.Growth_Rate_pct)}%`,
    ],
    ["Annual shortfall", m3(district.annual_deficit_m3), m3(other.annual_deficit_m3)],
    [
      "Rain vs normal",
      signed(district.Rainfall_Anomaly_2023_pct),
      signed(other.Rainfall_Anomaly_2023_pct),
    ],
    ["Priority", district.priority, other.priority],
  ];

  const lowerBetter = new Set(["Stress index", "Annual shortfall"]);
  const higherBetter = new Set(["Improved access"]);
  const cellClass = (label, mine, theirs) => {
    const a = parseFloat(mine);
    const b = parseFloat(theirs);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return "";
    if (lowerBetter.has(label)) return a < b ? "better" : "";
    if (higherBetter.has(label)) return a > b ? "better" : "";
    return "";
  };

  return (
    <section className="page active" id="page-districts">
      <div className="grid two-one">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>District profile</h3>
              <p>Stress, access, and the suggested response.</p>
            </div>
            <div className="head-tools">
              <label className="select compact">
                District
                <select
                  value={district.District}
                  onChange={(event) => setDistrictName(event.target.value)}
                >
                  {names.map((row) => (
                    <option key={row.District} value={row.District}>
                      {row.District} — {row.Province}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="btn btn-ghost btn-small"
                type="button"
                onClick={() => window.print()}
              >
                Print dossier
              </button>
            </div>
          </header>
          <div className="profile-top">
            <div className="ring-slot">
              <div className="ring">
                <svg viewBox="0 0 132 132">
                  <circle
                    cx="66"
                    cy="66"
                    r="56"
                    fill="none"
                    stroke="#edf2f0"
                    strokeWidth="10"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r="56"
                    fill="none"
                    stroke={color}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                  />
                </svg>
                <div className="ring-center">
                  <strong>{n1(district.stress_score)}</strong>
                  <span>stress index</span>
                </div>
              </div>
            </div>
            <div className="profile-scores">
              <div>
                <span>Water stress index</span>
                <strong>{n1(district.stress_score)}</strong>
                <small>{district.priority} priority</small>
              </div>
              <div>
                <span>Model estimate</span>
                <strong>{n1(district.model_predicted_stress_score)}</strong>
                <small>
                  80% interval {n1(district.model_interval_lower_80)} –{" "}
                  {n1(district.model_interval_upper_80)}
                </small>
              </div>
            </div>
          </div>
          <div className="stat-grid">
            <div>
              <span>People in 2023</span>
              <strong>{fmtInt.format(district.Population_2023 || 0)}</strong>
            </div>
            <div>
              <span>Water needed</span>
              <strong>{m3(district.annual_need_m3)}</strong>
            </div>
            <div>
              <span>Annual shortfall</span>
              <strong>{m3(district.annual_deficit_m3)}</strong>
            </div>
            <div>
              <span>Improved access</span>
              <strong>{n1(district.pct_improved_drinking_water)}%</strong>
            </div>
            <div>
              <span>Growth 2017–23</span>
              <strong>{n1(district.Growth_Rate_pct)}%</strong>
            </div>
            <div>
              <span>Rain vs normal</span>
              <strong>{signed(district.Rainfall_Anomaly_2023_pct)}</strong>
            </div>
          </div>
          <div className="action-strip">
            <div>
              <span>Suggested cost-effective action</span>
              <p>{district.recommended_action || "—"}</p>
            </div>
            <b>
              <span className={`pill ${district.priority}`}>{district.priority}</span>
            </b>
          </div>
          <div className="metric-bars">
            <MetricRow
              label="Stress index"
              value={district.stress_score}
              width={district.stress_score}
              display={n1(district.stress_score)}
              color={color}
            />
            <MetricRow
              label="Improved access"
              value={district.pct_improved_drinking_water}
              width={district.pct_improved_drinking_water}
              display={`${n1(district.pct_improved_drinking_water)}%`}
            />
            <MetricRow
              label="Rain vs normal"
              value={district.Rainfall_Anomaly_2023_pct}
              width={((district.Rainfall_Anomaly_2023_pct + 20) / 60) * 100}
              display={signed(district.Rainfall_Anomaly_2023_pct)}
            />
            <MetricRow
              label="Population growth"
              value={district.Growth_Rate_pct}
              width={(district.Growth_Rate_pct / 6) * 100}
              display={`${n1(district.Growth_Rate_pct)}%`}
            />
            <MetricRow
              label="Dry observations"
              value={district.dry_point_pct}
              width={district.dry_point_pct}
              display={`${n1(district.dry_point_pct)}%`}
            />
          </div>
          <p className="note">
            Model estimate and its 80% interval come from the CV-selected model (Gradient
            Boosting), calibrated on out-of-fold residuals.
          </p>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Province pressure</h3>
              <p>Average stress and shortfall by province.</p>
            </div>
          </header>
          <div className="province-tiles">
            {dashboard.provinces.map((row) => (
              <div
                className={`province-tile${row.Province === province ? " active" : ""}`}
                style={{
                  borderLeftColor: PROVINCE_COLORS[row.Province] || "#8fa3ad",
                }}
                key={row.Province}
              >
                <span>{row.Province}</span>
                <strong>{n1(row.avg_stress_score)} avg stress</strong>
                <small>
                  {row.districts} districts · {m3(row.annual_deficit_m3)} shortfall
                </small>
              </div>
            ))}
          </div>
          <div className="growth-block">
            <span>Population change</span>
            <strong>
              {growth >= 0 ? "+" : ""}
              {n1(growth)}% from 2017 to 2023
            </strong>
            <div className="growth-row">
              <span>2017</span>
              <div className="growth-track">
                <i style={{ width: `${(pop2017 / maxPop) * 100}%` }} />
              </div>
              <strong>{fmtInt.format(pop2017)}</strong>
            </div>
            <div className="growth-row">
              <span>2023</span>
              <div className="growth-track">
                <i className="later" style={{ width: `${(pop2023 / maxPop) * 100}%` }} />
              </div>
              <strong>{fmtInt.format(pop2023)}</strong>
            </div>
          </div>
        </article>
      </div>

      <div className="grid one-two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Compare districts</h3>
              <p>Same indicators, side by side.</p>
            </div>
            <label className="select compact">
              Compare with
              <select
                value={other.District}
                onChange={(event) => setCompareName(event.target.value)}
              >
                {names
                  .filter((row) => row.District !== district.District)
                  .map((row) => (
                    <option key={row.District} value={row.District}>
                      {row.District} — {row.Province}
                    </option>
                  ))}
              </select>
            </label>
          </header>
          <div className="compare-grid">
            <div className="compare-row head">
              <span>Indicator</span>
              <strong>{district.District}</strong>
              <strong>{other.District}</strong>
            </div>
            {compareRows.map(([label, mine, theirs]) => (
              <div className="compare-row" key={label}>
                <span>{label}</span>
                <strong className={cellClass(label, mine, theirs)}>{mine}</strong>
                <strong className={cellClass(label, theirs, mine)}>{theirs}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Priority worklist</h3>
              <p>Top five in the current view.</p>
            </div>
            <span className="chip">Top 5</span>
          </header>
          <div className="queue">
            {[...rows]
              .sort((a, b) => b.stress_score - a.stress_score)
              .slice(0, 5)
              .map((row, index) => (
                <div className="queue-item" key={row.District}>
                  <div className="queue-rank">{index + 1}</div>
                  <div className="queue-copy">
                    <strong>{row.District}</strong>
                    <small>
                      {row.Province} · {m3(row.annual_deficit_m3)} shortfall
                    </small>
                  </div>
                  <div className="queue-value">
                    <strong>{n1(row.stress_score)}</strong>
                    <small>{row.priority}</small>
                  </div>
                </div>
              ))}
          </div>
        </article>
      </div>
    </section>
  );
}
