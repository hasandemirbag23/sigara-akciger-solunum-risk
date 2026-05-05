import {
  CLASS_COLORS,
  classDistributionRows,
  matrixMax,
  metricsReportMeta,
  modelComparisonRows,
  pct,
  perClassFromConfusion,
} from "../../../src/metricsView.js";
import ModelCompareLineChart from "./ModelCompareLineChart.jsx";

function ConfusionMatrix({ title, matrix, labels, accent }) {
  const maxVal = matrixMax(matrix);
  const derived = perClassFromConfusion(matrix);

  return (
    <div className="cm-block">
      <h3 className="cm-title" style={{ color: accent }}>
        {title}
      </h3>
      <p className="cm-hint">Satir = gercek sinif, Sutun = model tahmini</p>
      <div className="cm-wrap">
        <table className="cm-table">
          <thead>
            <tr>
              <th className="cm-corner" />
              {labels.map((l) => (
                <th key={l} className="cm-th">
                  {l.replace(" Risk", "")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={labels[i]}>
                <th className="cm-th cm-row-label">{labels[i].replace(" Risk", "")}</th>
                {row.map((val, j) => {
                  const intensity = val / maxVal;
                  const bg =
                    val === 0
                      ? "#f8fafc"
                      : `rgba(37, 99, 235, ${0.12 + intensity * 0.78})`;
                  const isDiag = i === j;
                  return (
                    <td
                      key={`${i}-${j}`}
                      className={`cm-cell ${isDiag ? "cm-diag" : ""}`}
                      style={{ backgroundColor: bg }}
                      title={`Gercek ${labels[i]}, Tahmin ${labels[j]}: ${val}`}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <table className="data-table data-table-compact">
        <thead>
          <tr>
            <th>Sinif</th>
            <th>Recall</th>
            <th>Precision</th>
            <th>Destek (n)</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, i) => (
            <tr key={label}>
              <td>
                <span className="class-dot" style={{ backgroundColor: CLASS_COLORS[i] }} />
                {label}
              </td>
              <td>{pct(derived[i].recall)}</td>
              <td>{pct(derived[i].precision)}</td>
              <td>{derived[i].support}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BarChart({ title, rows, valueKey = "share", labelKey = "label" }) {
  const max = Math.max(...rows.map((r) => r[valueKey]), 0.001);
  return (
    <div className="chart-block">
      <h3>{title}</h3>
      {rows.map((row) => (
        <div key={row[labelKey]} className="chart-row">
          <div className="chart-row-head">
            <span>{row[labelKey]}</span>
            <span className="chart-val">
              {valueKey === "share"
                ? `${(row.share * 100).toFixed(1)}% (${row.count})`
                : row[valueKey]}
            </span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${(row[valueKey] / max) * 100}%`,
                backgroundColor: row.color || "#3b82f6",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function RocCompare({ metrics }) {
  const labels = metrics.roc_auc.labels;
  return (
    <div className="chart-block">
      <h3>ROC-AUC (sinif bazli)</h3>
      {labels.map((label, i) => (
        <div key={label} className="roc-group">
          <div className="chart-row-head">
            <span>{label}</span>
          </div>
          <div className="roc-bars">
            <div className="roc-bar-item">
              <span className="roc-tag">RF</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${metrics.roc_auc.rf[i] * 100}%`,
                    backgroundColor: "#16a34a",
                  }}
                />
              </div>
              <span>{metrics.roc_auc.rf[i].toFixed(3)}</span>
            </div>
            <div className="roc-bar-item">
              <span className="roc-tag">XGB</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${metrics.roc_auc.xgb[i] * 100}%`,
                    backgroundColor: "#ea580c",
                  }}
                />
              </div>
              <span>{metrics.roc_auc.xgb[i].toFixed(3)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function MetricsPanels({ metrics, metricsTime }) {
  const labels = metrics.confusion_matrix?.labels || metrics.roc_auc?.labels || [];
  const distRows = classDistributionRows(metrics.class_distribution_test);
  const models = modelComparisonRows(metrics);
  const reportMeta = metricsReportMeta(metrics);

  return (
    <>
      <section className="card">
        <h2>Model Performans Tablosu</h2>
        <div className="badge">
          Kaynak: API (/metrics) · Test n={metrics.test_size}
          {metricsTime ? ` · ${metricsTime.toLocaleTimeString("tr-TR")}` : ""}
        </div>
        <p className="note">
          Karar: {reportMeta.decisionRule} · Cogunluk baseline (hep dusuk):{" "}
          {pct(metrics.majority_baseline_accuracy)}
        </p>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Accuracy</th>
                <th>Balanced Acc.</th>
                <th>Macro F1</th>
                <th>F1 Dusuk</th>
                <th>F1 Orta</th>
                <th>F1 Yuksek</th>
              </tr>
            </thead>
            <tbody>
              {models.map((m) => (
                <tr key={m.key}>
                  <td>{m.label}</td>
                  <td>{pct(m.accuracy, 2)}</td>
                  <td>{pct(m.balanced_accuracy, 2)}</td>
                  <td>{pct(m.macro_f1, 2)}</td>
                  {m.f1.map((f, i) => (
                    <td key={i}>{pct(f, 1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <ModelCompareLineChart metrics={metrics} />
      </section>

      <section className="card">
        <BarChart title="Test Seti Sinif Dagilimi" rows={distRows} />
      </section>

      <section className="card">
        <h2>Karisiklik Matrisi</h2>
        <p className="note">
          Koyu hucre = daha fazla ornek. Capraz (dogru tahmin) vurgulu.
        </p>
        <ConfusionMatrix
          title="Random Forest"
          matrix={metrics.confusion_matrix.rf}
          labels={labels}
          accent="#16a34a"
        />
        <ConfusionMatrix
          title="XGBoost + SMOTE"
          matrix={metrics.confusion_matrix.xgb}
          labels={labels}
          accent="#ea580c"
        />
      </section>

      <section className="card">
        <RocCompare metrics={metrics} />
      </section>

      <section className="card">
        <h2>Feature Importance (Random Forest)</h2>
        {[...metrics.feature_importance]
          .sort((a, b) => b.value - a.value)
          .map((item) => (
            <div key={item.label} className="fi-row">
              <div className="fi-label">
                <span>{item.label}</span>
                <span>{(item.value * 100).toFixed(1)}%</span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${item.value * 100}%`,
                    backgroundColor: "#3b82f6",
                  }}
                />
              </div>
            </div>
          ))}
      </section>
    </>
  );
}
