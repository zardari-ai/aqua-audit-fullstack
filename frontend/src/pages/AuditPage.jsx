import { useDashboard } from "../context/DashboardContext.jsx";
import { fmtInt, n1, n2, pct1 } from "../lib/format.js";

export default function AuditPage() {
  const { dashboard } = useDashboard();
  const model = dashboard.overview.model;
  const selectedName = model.selectedAlgorithm || model.algorithm;
  const selected =
    (model.modelComparison || []).find((row) => row.algorithm === selectedName) || {};
  const cv = selected.cv || {};
  const noRain = selected.no_rainfall || {};
  const grouped = selected.grouped || {};
  const baselines = model.baselines || [];
  const provinceBaseline = baselines.find(
    (row) => row.algorithm === "Province mean baseline"
  );

  let auditCallout = "Model selection uses repeated cross-validation; the fixed holdout is a reference check only.";
  if (provinceBaseline) {
    const lift = provinceBaseline.cv.rmse_mean - cv.rmse_mean;
    auditCallout = `A province-mean baseline scores ${n2(
      provinceBaseline.cv.rmse_mean
    )} CV RMSE. ${selectedName} is ${n2(Math.abs(lift))} RMSE ${
      lift >= 0 ? "better" : "worse"
    }. The fixed 19-district holdout is shown only as an independent reference check and is not used to choose the model.`;
  }

  const allMethods = [
    ...(model.modelComparison || []).map((row) => ({
      name: row.algorithm,
      value: row.cv.rmse_mean,
      selected: row.selected,
    })),
    ...baselines.map((row) => ({
      name: row.algorithm,
      value: row.cv.rmse_mean,
      selected: false,
    })),
  ].sort((a, b) => a.value - b.value);
  const maxRmse = Math.max(...allMethods.map((row) => row.value), 1);

  const sensitivity = [
    ["R² with rainfall inputs", pct1(cv.r2_mean), "Province-level rainfall included"],
    ["R² without rainfall", pct1(noRain.r2_mean), "Rainfall inputs removed"],
    ["Rank correlation with rainfall", n1(cv.spearman), "Spearman on out-of-fold predictions"],
    [
      "Rank correlation without rainfall",
      n1(noRain.spearman),
      "Shows how much the province signal matters",
    ],
    ["Province-grouped R²", n1(grouped.r2_mean), "Whole provinces held out; deliberately hard"],
    ["Fixed holdout rows", fmtInt.format(model.testRows), "Reference check only, not selection"],
  ];

  const rowsWithScores = (model.modelComparison || []).filter(
    (row) => row.cv && row.fixed
  );
  const byFixed = [...rowsWithScores].sort((a, b) => a.fixed.rmse - b.fixed.rmse);
  const byCv = [...rowsWithScores].sort((a, b) => a.cv.rmse_mean - b.cv.rmse_mean);
  const biasList = (items, value) =>
    items.map((row, index) => (
      <div className={`bias-row ${index === 0 ? "winner" : ""}`} key={row.algorithm}>
        <span>{row.algorithm}</span>
        <b>{n2(value(row))}</b>
      </div>
    ));
  const biasNote =
    byFixed[0] && byCv[0]
      ? `Ranked on the 19-district holdout, ${byFixed[0].algorithm} wins at ${n2(
          byFixed[0].fixed.rmse
        )} RMSE. Ranked by repeated CV, ${byCv[0].algorithm} wins at ${n2(
          byCv[0].cv.rmse_mean
        )}. Selecting on the holdout would flatter the score, because those rows then stop being unseen. This dashboard selects by CV and keeps the holdout as a reference check only.`
      : "";

  return (
    <section className="page active" id="page-audit">
      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Honest scoreboard</h3>
            <p>Every model and baseline on the same folds.</p>
          </div>
          <span className="chip">{selectedName}</span>
        </header>
        <div className="table-wrap scoreboard">
          <div className="t-head">
            <span>Method</span>
            <span>CV RMSE</span>
            <span>CV R²</span>
            <span>Grouped RMSE</span>
            <span>No-rain RMSE</span>
            <span>Fixed RMSE</span>
            <span>Spearman</span>
          </div>
          {(model.modelComparison || []).map((row) => (
            <div className={`t-row ${row.selected ? "selected" : ""}`} key={row.algorithm}>
              <div>
                <strong>{row.algorithm}</strong>
                <small>{row.selected ? "selected by CV" : "same folds"}</small>
              </div>
              <strong>{n2(row.cv.rmse_mean)}</strong>
              <strong>{pct1(row.cv.r2_mean)}</strong>
              <strong>{n2((row.grouped || {}).rmse_mean)}</strong>
              <strong>{n2((row.no_rainfall || {}).rmse_mean)}</strong>
              <strong>{n2((row.fixed || {}).rmse)}</strong>
              <strong>{n1(row.cv.spearman)}</strong>
            </div>
          ))}
          {baselines.map((row) => (
            <div className="t-row baseline" key={row.algorithm}>
              <div>
                <strong>{row.algorithm}</strong>
                <small>{row.note || ""}</small>
              </div>
              <strong>{n2(row.cv.rmse_mean)}</strong>
              <strong>{pct1(row.cv.r2_mean)}</strong>
              <span>—</span>
              <span>—</span>
              <strong>{n2(row.fixed.rmse)}</strong>
              <strong>{n1(row.cv.spearman)}</strong>
            </div>
          ))}
        </div>
        <p className="note">{auditCallout}</p>
      </article>

      <article className="card wide-card">
        <header className="card-head">
          <div>
            <h3>Selection bias check</h3>
            <p>Why this dashboard selects with cross-validation, not the 19-district holdout.</p>
          </div>
          <span className="chip">Method upgrade</span>
        </header>
        <div className="bias-grid">
          <div className="bias-col">
            <h4>Ranked on the 19-district holdout</h4>
            <small>The earlier method picked the lowest fixed-holdout RMSE.</small>
            <div className="bias-list">{biasList(byFixed, (row) => row.fixed.rmse)}</div>
          </div>
          <div className="bias-col">
            <h4>Ranked by 5×5 repeated CV</h4>
            <small>This dashboard picks the lowest cross-validated RMSE.</small>
            <div className="bias-list">{biasList(byCv, (row) => row.cv.rmse_mean)}</div>
          </div>
        </div>
        <p className="note">{biasNote}</p>
      </article>

      <div className="grid two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>CV error by method</h3>
              <p>Lower is better; baselines included.</p>
            </div>
          </header>
          <div className="rank-list compact-list">
            {allMethods.map((row) => {
              const width = Math.max(3, (row.value / maxRmse) * 100);
              return (
                <div className={`rank-row ${row.selected ? "warm" : ""}`} key={row.name}>
                  <div className="rank-name">
                    {row.name}
                    <small>{row.selected ? "selected" : "method"}</small>
                  </div>
                  <div className="rank-track">
                    <i style={{ width: `${width}%` }} />
                  </div>
                  <div className="rank-value">{n1(row.value)}</div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Sensitivity checks</h3>
              <p>What changes when assumptions are removed.</p>
            </div>
          </header>
          <div className="quality-list">
            {sensitivity.map(([label, value, note]) => (
              <div className="quality-row" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </div>
            ))}
          </div>
        </article>
      </div>

      <div className="grid two">
        <article className="card">
          <header className="card-head">
            <div>
              <h3>Per-province error</h3>
              <p>Out-of-fold errors by province.</p>
            </div>
          </header>
          <div className="table-wrap" id="provinceErrors">
            <div className="t-head">
              <span>Province</span>
              <span>Districts</span>
              <span>RMSE</span>
              <span>MAE</span>
              <span>Bias</span>
              <span>Spearman</span>
            </div>
            {(model.perProvince || []).map((row) => (
              <div className="t-row" key={row.province}>
                <strong>{row.province}</strong>
                <span>{row.districts}</span>
                <strong>{n2(row.rmse)}</strong>
                <strong>{n2(row.mae)}</strong>
                <span>{n2(row.bias)}</span>
                <span>{row.spearman === null ? "—" : n2(row.spearman)}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="card">
          <header className="card-head">
            <div>
              <h3>Target construction</h3>
              <p>The index is engineered, not observed.</p>
            </div>
          </header>
          <div className="chips">
            {(model.targetFormula || []).map((item) => (
              <span
                className={`formula-chip ${item.usedByModel ? "" : "excluded"}`}
                key={item.component}
                title={
                  item.usedByModel
                    ? "This component is also a model input"
                    : "This component is excluded from model inputs"
                }
              >
                <b>{Math.round(item.weight * 100)}%</b> {item.component}
                {item.usedByModel ? " · input" : " · excluded"}
              </span>
            ))}
          </div>
          <ul className="caveats">
            {(model.caveats || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
