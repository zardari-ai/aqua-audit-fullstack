import { useState } from "react";
import { useDashboard } from "../context/DashboardContext.jsx";
import {
  PROVINCE_COLORS,
  FEATURE_DESCRIPTIONS,
  FEATURE_GROUPS,
  FEATURE_LABELS,
  algorithmPredictions,
  clamp,
  fmtInt,
  n1,
  n2,
  pct1,
} from "../lib/format.js";

function scatterSvg(points) {
  const width = 640;
  const height = 380;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 42;
  const x = (value) => padL + (clamp(value, 0, 100) / 100) * (width - padL - padR);
  const y = (value) => height - padB - (clamp(value, 0, 100) / 100) * (height - padT - padB);
  const ticks = [0, 25, 50, 75, 100];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Calculated versus predicted stress score">
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={x(tick)}
            y1={padT}
            x2={x(tick)}
            y2={height - padB}
            stroke="#efece2"
          />
          <line
            x1={padL}
            y1={y(tick)}
            x2={width - padR}
            y2={y(tick)}
            stroke="#efece2"
          />
          <text
            x={x(tick)}
            y={height - padB + 16}
            textAnchor="middle"
            fontSize="10"
            fill="#8a8578"
          >
            {tick}
          </text>
          <text
            x={padL - 8}
            y={y(tick) + 3}
            textAnchor="end"
            fontSize="10"
            fill="#8a8578"
          >
            {tick}
          </text>
        </g>
      ))}
      <line
        x1={x(0)}
        y1={y(0)}
        x2={x(100)}
        y2={y(100)}
        stroke="#1f9d8b"
        strokeWidth="1.6"
        strokeDasharray="5 5"
      />
      {points.map((point) => (
        <circle
          key={point.District}
          cx={x(point.actual_stress_score)}
          cy={y(point.predicted_stress_score)}
          r="4.5"
          fill={PROVINCE_COLORS[point.Province] || "#8fa3ad"}
          fillOpacity="0.88"
          stroke="#fff"
          strokeWidth="1"
        >
          <title>
            {point.District}: actual {n1(point.actual_stress_score)}, predicted{" "}
            {n1(point.predicted_stress_score)}
          </title>
        </circle>
      ))}
      <text
        x={width / 2}
        y={height - 8}
        textAnchor="middle"
        fontSize="11"
        fill="#68767d"
      >
        Calculated water stress index
      </text>
      <text
        x="14"
        y={height / 2}
        textAnchor="middle"
        fontSize="11"
        fill="#68767d"
        transform={`rotate(-90 14 ${height / 2})`}
      >
        Model estimate
      </text>
    </svg>
  );
}

export default function ModelPage() {
  const { dashboard } = useDashboard();
  const model = dashboard.overview.model;
  const [algorithm, setAlgorithm] = useState(
    model.selectedAlgorithm || model.algorithm
  );
  const [modelDistrict, setModelDistrict] = useState(
    () => [...dashboard.districts].sort((a, b) => b.stress_score - a.stress_score)[0]?.District
  );

  const selected =
    (model.modelComparison || []).find((row) => row.algorithm === algorithm) || {};
  const name = selected.algorithm || "";
  const cv = selected.cv || {};
  const fixed = selected.fixed || {};
  const grouped = selected.grouped || {};
  const noRain = selected.no_rainfall || {};
  const conformal =
    (model.conformalByAlgorithm || {})[name] || cv.conformal || model.conformal || {};
  const spec = (model.modelSpecs || {})[name] || model.selectedModelSpec || {};

  const summaryCards = [
    ["CV RMSE", n2(cv.rmse_mean), `±${n2(cv.rmse_sd)} over ${model.cvRepeats || 5}×${model.cvFolds || 5} folds`],
    ["CV MAE", n2(cv.mae_mean), `±${n2(cv.mae_sd)} stress points`],
    ["CV R²", pct1(cv.r2_mean), `±${n1((cv.r2_sd || 0) * 100)} points`],
    ["Spearman", n1(cv.spearman), "out-of-fold rank correlation"],
    ["Fixed holdout", n2(fixed.rmse), `RMSE · ${model.testRows} districts`],
    ["Training rows", fmtInt.format(model.trainRows), `${model.features.length} inputs`],
  ];

  const pipeline = [
    ["1", "Inputs", "83 district aggregates, 9 clean signals"],
    ["2", "Split", "64 training / 19 stratified holdout rows"],
    ["3", "Candidates", "5 algorithms with fixed specifications"],
    ["4", "Selection", "5×5 repeated CV, lowest RMSE wins"],
    ["5", "Uncertainty", "Split-conformal 80 / 95 intervals"],
  ];

  const params = Object.entries(spec.hyperparameters || {});
  const excluded = model.excludedFeatures || [];

  const ci = (values) => (Array.isArray(values) ? `${n2(values[0])} – ${n2(values[1])}` : "—");
  const calibrationCards = [
    ["CV RMSE", n2(cv.rmse_mean), `95% CI ${ci(cv.rmse_ci)}; SD ${n2(cv.rmse_sd)}`],
    ["CV MAE", n2(cv.mae_mean), `95% CI ${ci(cv.mae_ci)}; SD ${n2(cv.mae_sd)}`],
    [
      "CV R²",
      pct1(cv.r2_mean),
      `95% CI ${
        Array.isArray(cv.r2_ci)
          ? `${n1(cv.r2_ci[0] * 100)}% – ${n1(cv.r2_ci[1] * 100)}%`
          : "—"
      }`,
    ],
    [
      "Fixed holdout",
      `RMSE ${n2(fixed.rmse)}`,
      `MAE ${n2(fixed.mae)}; R² ${n1((fixed.r2 || 0) * 100)}%; reference only`,
    ],
    ["Province-grouped CV", `RMSE ${n2(grouped.rmse_mean)}`, "Whole provinces held out"],
    ["No-rainfall CV", `RMSE ${n2(noRain.rmse_mean)}`, "Province-level rainfall removed"],
    [
      "80% interval coverage",
      pct1(conformal.coverage80),
      "Nominal 80%; calibrated on OOF residuals",
    ],
    [
      "95% interval coverage",
      pct1(conformal.coverage95),
      "Nominal 95%; calibrated on OOF residuals",
    ],
  ];

  const statsByFeature = {};
  (model.featureSummary || []).forEach((row) => {
    statsByFeature[row.feature] = row;
  });
  const importance = [...(selected.importance || model.featureImportance || [])].sort(
    (a, b) => (b.importance ?? 0) - (a.importance ?? 0)
  );
  const maxImportance = Math.max(
    ...importance.map((row) => Math.max(0, row.importance ?? 0)),
    0.001
  );

  const configs = model.modelComparison || [];
  const predictions =
    (model.testPredictionsByAlgorithm || {})[name] || model.testPredictions || [];

  const provinceBaseline = (model.baselines || []).find(
    (row) => row.algorithm === "Province mean baseline"
  );
  const lift = provinceBaseline ? provinceBaseline.cv.rmse_mean - cv.rmse_mean : 0;
  const modelNote = [
    ["Selection rule", model.selectionRule],
    [
      "Baseline check",
      provinceBaseline
        ? `A province-mean baseline scores ${n2(
            provinceBaseline.cv.rmse_mean
          )} CV RMSE. This model is ${n2(Math.abs(lift))} ${
            lift >= 0 ? "better" : "worse"
          }, so the feature-based lift is modest.`
        : "Baselines use the same folds.",
    ],
    [
      "Circularity caveat",
      "Five of the nine inputs are components of the engineered target index, representing about 52% of its weight. The model partly reconstructs the formula.",
    ],
    [
      "Rainfall caveat",
      "Rainfall exists only at province level (four unique values), so it can act as a province identifier. The no-rainfall check shows the effect.",
    ],
  ];

  const district =
    dashboard.districts.find((row) => row.District === modelDistrict) ||
    dashboard.districts[0];
  const districtPredictions = algorithmPredictions(district);
  const activeName = algorithm || model.selectedAlgorithm || model.algorithm;
  const spreadEntries = configs
    .map((row) => ({
      name: row.algorithm,
      value: Number(districtPredictions[row.algorithm]),
      cv: row.cv?.rmse_mean,
    }))
    .filter((row) => Number.isFinite(row.value))
    .sort((a, b) => b.value - a.value);
  const actual = Number(district.stress_score) || 0;
  const spreadValues = spreadEntries.map((row) => row.value);
  const spread = spreadValues.length
    ? Math.max(...spreadValues) - Math.min(...spreadValues)
    : 0;
  const spreadSd = Number(district.model_prediction_sd);

  return (
    <section className="page active" id="page-model">
      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Trained model results</h3>
            <p>Exact configuration and measured accuracy on unseen districts.</p>
          </div>
          <label className="select compact">
            Algorithm
            <select value={algorithm} onChange={(event) => setAlgorithm(event.target.value)}>
              {configs.map((row) => (
                <option key={row.algorithm}>{row.algorithm}</option>
              ))}
            </select>
          </label>
        </header>
        <div className="summary-cards">
          {summaryCards.map(([label, value, note]) => (
            <div className="summary-card" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          ))}
        </div>
      </article>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>How this run was built</h3>
            <p>One clean pipeline, identical for every candidate model.</p>
          </div>
          <span className="chip">Protocol</span>
        </header>
        <div className="pipeline">
          {pipeline.map(([num, title, note]) => (
            <div className="pipeline-step" key={num}>
              <div className="pipeline-num">{num}</div>
              <strong>{title}</strong>
              <small>{note}</small>
            </div>
          ))}
        </div>
      </article>

      <div className="grid two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Training setup</h3>
              <p>Hyperparameters, inputs, and exclusions.</p>
            </div>
          </header>
          <div className="setup-list">
            <div className="setup-item">
              <span>Algorithm</span>
              <strong>{name}</strong>
            </div>
            <div className="setup-item">
              <span>Model family</span>
              <strong>{spec.family || "—"}</strong>
            </div>
            <div className="setup-item">
              <span>Hyperparameters</span>
              <div className="chips">
                {params.length ? (
                  params.map(([key, value]) => (
                    <span className="spec-chip" key={key}>
                      <b>{key}</b> {value}
                    </span>
                  ))
                ) : (
                  <span className="spec-chip">library defaults</span>
                )}
              </div>
            </div>
            <div className="setup-item">
              <span>Target</span>
              <strong>{model.target}</strong>
              <small>{model.targetDescription}</small>
            </div>
            <div className="setup-item">
              <span>Inputs used ({model.features.length})</span>
              <small>{model.features.join(", ")}</small>
            </div>
            <div className="setup-item">
              <span>Excluded inputs ({excluded.length})</span>
              <div className="chips">
                {excluded.map((feature) => (
                  <span className="spec-chip excluded" key={feature}>
                    {feature}
                  </span>
                ))}
              </div>
            </div>
            <div className="setup-item">
              <span>Validation</span>
              <strong>
                {model.cvRepeats || 5}×{model.cvFolds || 5} repeated CV +{" "}
                {model.testRows}-district fixed holdout
              </strong>
              <small>{model.selectionRule}</small>
            </div>
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Prediction quality</h3>
              <p>Cross-validation, holdout, and calibration coverage.</p>
            </div>
          </header>
          <div className="quality-list">
            {calibrationCards.map(([label, value, note]) => (
              <div className="quality-row" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </div>
            ))}
          </div>
        </article>
      </div>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Complete feature set</h3>
            <p>
              All inputs used in training, ranked by permutation importance for the
              selected algorithm.
            </p>
          </div>
          <span className="chip">{importance.length} inputs</span>
        </header>
        <div className="table-wrap feature-table">
          <div className="t-head">
            <span>#</span>
            <span>Input column</span>
            <span>Group</span>
            <span>District range</span>
            <span>Permutation importance</span>
            <span>Share</span>
            <span>Target role</span>
          </div>
          {importance.map((row, index) => {
            const stats = statsByFeature[row.feature] || {};
            const width = Math.max(3, ((row.importance ?? 0) / maxImportance) * 100);
            const range =
              stats.min === undefined ? "—" : `${n1(stats.min)} – ${n1(stats.max)}`;
            const role = stats.direct
              ? `Direct · ${Math.round((stats.targetWeight || 0) * 100)}%`
              : "Indirect";
            return (
              <div className="t-row" key={row.feature}>
                <span>{index + 1}</span>
                <div>
                  <code>{row.feature}</code>
                  <small>
                    {FEATURE_DESCRIPTIONS[row.feature] || FEATURE_LABELS[row.feature] || ""}
                  </small>
                </div>
                <span>{FEATURE_GROUPS[row.feature] || "—"}</span>
                <span>{range}</span>
                <div>
                  <div className="mini-track">
                    <i style={{ width: `${width}%` }} />
                  </div>
                  <small>
                    +{n2(row.raw_rmse_increase ?? 0)} RMSE (±{n2(row.sd ?? 0)})
                  </small>
                </div>
                <strong>{n1((row.importance ?? 0) * 100)}%</strong>
                <span className={stats.direct ? "role-direct" : ""}>{role}</span>
              </div>
            );
          })}
        </div>
      </article>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>All five configurations</h3>
            <p>Same inputs and folds; fixed holdout shown for reference only.</p>
          </div>
          <span className="chip">{configs.length} models</span>
        </header>
        <div className="table-wrap config-table">
          <div className="t-head">
            <span>Algorithm</span>
            <span>Family &amp; settings</span>
            <span>CV RMSE</span>
            <span>Grouped</span>
            <span>No-rain</span>
            <span>Fixed</span>
            <span>CV R²</span>
            <span>Status</span>
          </div>
          {configs.map((row) => {
            const rowSpec = (model.modelSpecs || {})[row.algorithm] || {};
            const rowParams = Object.entries(rowSpec.hyperparameters || {})
              .map(([key, value]) => `${key}=${value}`)
              .join(", ");
            return (
              <div className={`t-row ${row.selected ? "selected" : ""}`} key={row.algorithm}>
                <strong>{row.algorithm}</strong>
                <div>
                  <span>{rowSpec.family || "—"}</span>
                  <small>{rowParams || "library defaults"}</small>
                </div>
                <strong>{n2(row.cv.rmse_mean)}</strong>
                <strong>{n2((row.grouped || {}).rmse_mean)}</strong>
                <strong>{n2((row.no_rainfall || {}).rmse_mean)}</strong>
                <strong>{n2((row.fixed || {}).rmse)}</strong>
                <strong>{pct1(row.cv.r2_mean)}</strong>
                <span>{row.selected ? "Selected" : "Compared"}</span>
              </div>
            );
          })}
        </div>
      </article>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Where the five models disagree</h3>
            <p>One district, five algorithms, identical inputs. The gap is a second view of uncertainty.</p>
          </div>
          <label className="select compact">
            District
            <select
              value={district.District}
              onChange={(event) => setModelDistrict(event.target.value)}
            >
              {[...dashboard.districts]
                .sort((a, b) => a.District.localeCompare(b.District))
                .map((row) => (
                  <option key={row.District} value={row.District}>
                    {row.District} — {row.Province}
                  </option>
                ))}
            </select>
          </label>
        </header>
        <div className="spread-head">
          <span className="chip">Calculated index {n1(actual)}</span>
          <span className="chip chip-accent">
            Spread {n1(spread)} pts · model sd {n1(spreadSd)}
          </span>
        </div>
        <div className="spread-list">
          {spreadEntries.length ? (
            spreadEntries.map((row) => (
              <div
                className={`spread-row ${row.name === activeName ? "selected" : ""}`}
                key={row.name}
              >
                <div className="spread-name">
                  <strong>{row.name}</strong>
                  <small>{row.cv === undefined ? "—" : `${n2(row.cv)} CV RMSE`}</small>
                </div>
                <div className="spread-track">
                  <i
                    className="spread-fill"
                    style={{ width: `${clamp(row.value, 0, 100)}%` }}
                  />
                  <b
                    className="spread-actual"
                    style={{ left: `${clamp(actual, 0, 100)}%` }}
                    title={`Calculated index ${n1(actual)}`}
                  />
                </div>
                <div className="spread-value">{n1(row.value)}</div>
              </div>
            ))
          ) : (
            <div className="empty">No per-algorithm predictions for this district.</div>
          )}
        </div>
        <p className="note">
          The dark marker is the calculated stress index ({n1(actual)}). The five estimates
          span {n1(spread)} points for this district; wide disagreement marks rows where the
          algorithms extrapolate differently. The CV-selected model is{" "}
          {model.selectedAlgorithm}.
        </p>
      </article>

      <div className="grid two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Calculated vs model estimate</h3>
              <p>Fixed-holdout districts only.</p>
            </div>
            <span className="chip">{predictions.length} held out</span>
          </header>
          <div className="scatter">{scatterSvg(predictions)}</div>
        </article>
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Reading the results</h3>
              <p>What the numbers do and do not prove.</p>
            </div>
          </header>
          <div className="note-stack">
            {modelNote.map(([title, text]) => (
              <div key={title}>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
