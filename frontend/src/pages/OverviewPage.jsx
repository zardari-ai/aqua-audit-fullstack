import { Link } from "react-router-dom";
import { useDashboard } from "../context/DashboardContext.jsx";
import {
  PROVINCE_COLORS,
  FEATURE_LABELS,
  clamp,
  fmtInt,
  m3,
  n1,
  n2,
  pct1,
} from "../lib/format.js";

export default function OverviewPage() {
  const { dashboard, rows, province, provinceRows } = useDashboard();
  const overview = dashboard.overview;
  const model = overview.model;
  const modelName = model.selectedAlgorithm || model.algorithm;
  const selected =
    (model.modelComparison || []).find((row) => row.algorithm === modelName) || {};
  const cv = selected.cv || {};

  const population = rows.reduce((sum, row) => sum + (row.Population_2023 || 0), 0);
  const observations = rows.reduce((sum, row) => sum + (row.observations || 0), 0);
  const deficit = rows.reduce((sum, row) => sum + (row.annual_deficit_m3 || 0), 0);
  const high = rows.filter(
    (row) => row.priority === "Critical" || row.priority === "High"
  ).length;
  const top = rows.reduce(
    (best, row) => (row.stress_score > best.stress_score ? row : best),
    rows[0]
  );

  const ribbon = [
    { value: overview.districtCount, label: "districts" },
    { value: fmtInt.format(overview.pointObservations), label: "point rows" },
    { value: model.features.length, label: "clean model inputs" },
    { value: model.excludedFeatures.length, label: "excluded accounting fields" },
    { value: `${model.cvRepeats || 5}×${model.cvFolds || 5}`, label: "repeated CV" },
  ];

  const ranked = [...rows]
    .sort((a, b) => b.stress_score - a.stress_score)
    .slice(0, 10);

  const totalDeficit =
    provinceRows.reduce((sum, row) => sum + (row.annual_deficit_m3 || 0), 0) || 1;
  let cursor = 0;
  const stops = provinceRows.map((row) => {
    const start = (cursor / totalDeficit) * 100;
    cursor += row.annual_deficit_m3 || 0;
    const end = (cursor / totalDeficit) * 100;
    return `${PROVINCE_COLORS[row.Province] || "#8fa3ad"} ${start}% ${end}%`;
  });

  const provinceBaseline = (model.baselines || []).find(
    (row) => row.algorithm === "Province mean baseline"
  );
  const lift = provinceBaseline ? provinceBaseline.cv.rmse_mean - cv.rmse_mean : 0;
  const overviewNote = provinceBaseline
    ? `A province-mean baseline scores ${n2(
        provinceBaseline.cv.rmse_mean
      )} CV RMSE; the selected model is ${n2(Math.abs(lift))} ${
        lift >= 0 ? "better" : "worse"
      }. The fixed holdout is a reference check only.`
    : "The fixed holdout is a reference check only; selection uses repeated cross-validation.";

  const topFeature = [...(selected.importance || model.featureImportance || [])].sort(
    (a, b) => (b.importance ?? 0) - (a.importance ?? 0)
  )[0];
  const conf =
    (model.conformalByAlgorithm || {})[model.selectedAlgorithm] ||
    cv.conformal ||
    model.conformal ||
    {};

  const insights = [
    [
      "Driver",
      topFeature ? `${FEATURE_LABELS[topFeature.feature] || topFeature.feature} leads` : "—",
      topFeature
        ? `${n1((topFeature.importance ?? 0) * 100)}% of permutation importance; removing it raises CV RMSE by ${n2(
            topFeature.raw_rmse_increase
          )} points.`
        : "",
    ],
    [
      "Baseline",
      `${n2(Math.abs(lift))} RMSE lift`,
      provinceBaseline
        ? `The province-mean baseline scores ${n2(
            provinceBaseline.cv.rmse_mean
          )} CV RMSE. The feature edge is ${
            lift >= 0 ? "real but modest" : "negative"
          } — the inputs add signal beyond location.`
        : "Baselines use the same folds.",
    ],
    [
      "Calibration",
      `${pct1(conf.coverage80)} / ${pct1(conf.coverage95)}`,
      "Observed coverage of the 80% and 95% conformal intervals on out-of-fold residuals, against nominal 80% / 95%.",
    ],
  ];

  const snapshot = [
    ["CV RMSE", n2(cv.rmse_mean), `±${n2(cv.rmse_sd)}`],
    ["CV MAE", n2(cv.mae_mean), `±${n2(cv.mae_sd)}`],
    ["CV R²", pct1(cv.r2_mean), `±${n1((cv.r2_sd || 0) * 100)} pts`],
    ["Spearman", n1(cv.spearman), "rank correlation"],
    ["Grouped RMSE", n2((selected.grouped || {}).rmse_mean), "hard test"],
    ["No-rain RMSE", n2((selected.no_rainfall || {}).rmse_mean), "sensitivity"],
  ];

  return (
    <section className="page active" id="page-overview">
      <article className="hero">
        <div className="hero-copy">
          <span className="hero-eyebrow">Pakistan water stress intelligence</span>
          <h2>Where water pressure concentrates — and how far the trained model can be trusted.</h2>
          <p>Mapping district-level water stress through satellite data, rainfall, and population insights.</p>
          <div className="hero-tags">
            <span>{province}</span>
            <span>{modelName}</span>
            <span>{model.trainRows} training rows</span>
          </div>
        </div>
        <div className="hero-stats">
          <div>
            <span>Districts in view</span>
            <strong>{fmtInt.format(rows.length)}</strong>
          </div>
          <div>
            <span>Point observations</span>
            <strong>{fmtInt.format(observations)}</strong>
          </div>
          <div>
            <span>People represented</span>
            <strong>{fmtInt.format(population)}</strong>
          </div>
          <div>
            <span>Annual shortfall</span>
            <strong>{m3(deficit)}</strong>
          </div>
        </div>
      </article>

      <div className="data-ribbon">
        {ribbon.map((item) => (
          <span key={item.label}>
            <b>{item.value}</b> {item.label}
          </span>
        ))}
      </div>

      <section className="kpi-row" aria-label="Key indicators">
        <article className="kpi danger">
          <span>High-priority districts</span>
          <strong>{fmtInt.format(high)}</strong>
          <small>Critical or High stress</small>
        </article>
        <article className="kpi">
          <span>Estimated annual shortfall</span>
          <strong>{m3(deficit)}</strong>
          <small>50 L per person per day baseline</small>
        </article>
        <article className="kpi">
          <span>Highest stress district</span>
          <strong>{top.District}</strong>
          <small>
            {top.Province} · stress index {n1(top.stress_score)}
          </small>
        </article>
        <article className="kpi accent">
          <span>Model CV R²</span>
          <strong>{pct1(cv.r2_mean)}</strong>
          <small>{modelName} · 5×5 CV</small>
        </article>
      </section>

      <article className="card wide-card insight-card">
        <header className="card-head">
          <div>
            <h3>What the numbers say</h3>
            <p>Three findings a reviewer can check in the audit.</p>
          </div>
          <span className="chip">Read-out</span>
        </header>
        <div className="insight-grid">
          {insights.map(([label, title, note]) => (
            <div className="insight-item" key={label}>
              <span>{label}</span>
              <strong>{title}</strong>
              <small>{note}</small>
            </div>
          ))}
        </div>
      </article>

      <div className="grid two-one">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Stress leaderboard</h3>
              <p>Highest water-stress districts in the current view.</p>
            </div>
            <span className="chip">Top {Math.min(10, rows.length)}</span>
          </header>
          <div className="rank-list">
            {ranked.map((row) => {
              const width = clamp(row.stress_score, 0, 100);
              const tone =
                row.stress_score >= 60 ? "hot" : row.stress_score >= 40 ? "warm" : "";
              return (
                <div className={`rank-row ${tone}`} key={row.District}>
                  <div className="rank-name">
                    {row.District}
                    <small>{row.Province}</small>
                  </div>
                  <div className="rank-track">
                    <i style={{ width: `${width}%` }} />
                  </div>
                  <div className="rank-value">{n1(row.stress_score)}</div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Shortfall share by province</h3>
              <p>Where the annual deficit is concentrated.</p>
            </div>
          </header>
          <div className="donut-wrap">
            <div className="donut-slot">
              <div
                className="donut"
                style={{ background: `conic-gradient(${stops.join(", ")})` }}
              >
                <div className="donut-center">
                  <span>Annual shortfall</span>
                  <strong>{m3(totalDeficit)}</strong>
                </div>
              </div>
            </div>
            <div className="legend">
              {provinceRows.map((row) => (
                <div className="legend-row" key={row.Province}>
                  <i
                    className="legend-dot"
                    style={{ background: PROVINCE_COLORS[row.Province] || "#8fa3ad" }}
                  />
                  <span>{row.Province}</span>
                  <strong>{n1(((row.annual_deficit_m3 || 0) / totalDeficit) * 100)}%</strong>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>

      <div className="grid one-two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Priority queue</h3>
              <p>The five districts needing the earliest attention.</p>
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
                    <small>{row.recommended_action || row.Province}</small>
                  </div>
                  <div className="queue-value">
                    <strong>{n1(row.stress_score)}</strong>
                    <small>stress</small>
                  </div>
                </div>
              ))}
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Model at a glance</h3>
              <p>Chosen by 5×5 cross-validation, not the fixed holdout.</p>
            </div>
            <div className="head-side">
              <span className="chip chip-accent">{modelName}</span>
              <Link className="jump-link" to="/model">
                Open model lab →
              </Link>
            </div>
          </header>
          <div className="snapshot-grid">
            {snapshot.map(([label, value, note]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small className="note">{note}</small>
              </div>
            ))}
          </div>
          <p className="note">{overviewNote}</p>
        </article>
      </div>
    </section>
  );
}
