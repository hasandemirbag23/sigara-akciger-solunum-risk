import { MODEL_LINE_COLORS, modelCompareLineChartData } from "../../../src/metricsView.js";

const W = 640;
const H = 280;
const PAD = { top: 28, right: 20, bottom: 52, left: 44 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function toXY(values, index, total) {
  const x = PAD.left + (total <= 1 ? 0 : (index / (total - 1)) * PLOT_W);
  const v = Math.max(0, Math.min(1, values[index] ?? 0));
  const y = PAD.top + (1 - v) * PLOT_H;
  return { x, y, v };
}

function polylinePoints(values) {
  const n = values.length;
  return values.map((_, i) => {
    const { x, y } = toXY(values, i, n);
    return `${x},${y}`;
  }).join(" ");
}

export default function ModelCompareLineChart({ metrics }) {
  const data = modelCompareLineChartData(metrics);
  if (!data) return null;

  const { points, rf, xgb } = data;
  const n = points.length;
  const gridSteps = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="line-chart-block">
      <h3>Random Forest vs XGBoost (cizgi)</h3>
      <p className="note">Y ekseni: 0–100%. Metrikler test seti uzerinden.</p>
      <div className="line-chart-legend">
        <span className="legend-line legend-rf">Random Forest</span>
        <span className="legend-line legend-xgb">XGBoost + SMOTE</span>
      </div>
      <div className="line-chart-svg-wrap">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="line-chart-svg"
          role="img"
          aria-label="Random Forest ve XGBoost metrik karsilastirmasi"
        >
          {gridSteps.map((g) => {
            const y = PAD.top + (1 - g) * PLOT_H;
            return (
              <g key={g}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={W - PAD.right}
                  y2={y}
                  className="line-chart-grid"
                />
                <text x={PAD.left - 8} y={y + 4} className="line-chart-y-label" textAnchor="end">
                  {(g * 100).toFixed(0)}
                </text>
              </g>
            );
          })}
          <polyline
            points={polylinePoints(rf)}
            fill="none"
            stroke={MODEL_LINE_COLORS.rf}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={polylinePoints(xgb)}
            fill="none"
            stroke={MODEL_LINE_COLORS.xgb}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray="6 4"
          />
          {rf.map((v, i) => {
            const p = toXY(rf, i, n);
            return (
              <circle
                key={`rf-${points[i].id}`}
                cx={p.x}
                cy={p.y}
                r="4"
                fill={MODEL_LINE_COLORS.rf}
              >
                <title>
                  RF · {points[i].label}: {(v * 100).toFixed(1)}%
                </title>
              </circle>
            );
          })}
          {xgb.map((v, i) => {
            const p = toXY(xgb, i, n);
            return (
              <circle
                key={`xgb-${points[i].id}`}
                cx={p.x}
                cy={p.y}
                r="4"
                fill="#fff"
                stroke={MODEL_LINE_COLORS.xgb}
                strokeWidth="2"
              >
                <title>
                  XGB · {points[i].label}: {(v * 100).toFixed(1)}%
                </title>
              </circle>
            );
          })}
          {points.map((pt, i) => {
            const { x } = toXY(rf, i, n);
            return (
              <text
                key={pt.id}
                x={x}
                y={H - 14}
                className="line-chart-x-label"
                textAnchor="middle"
              >
                {pt.label}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
