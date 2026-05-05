/** metrics.json icin ortak hesaplamalar (web + mobil) */

export const CLASS_COLORS = ["#2ecc71", "#f39c12", "#e74c3c"];

export function pct(value, digits = 1) {
  return `%${(value * 100).toFixed(digits)}`;
}

export function matrixMax(matrix) {
  if (!matrix?.length) return 1;
  return Math.max(...matrix.flat(), 1);
}

/** Satir = gercek sinif, sutun = tahmin */
export function perClassFromConfusion(matrix) {
  return matrix.map((row, i) => {
    const tp = row[i];
    const support = row.reduce((a, b) => a + b, 0);
    const colSum = matrix.reduce((a, r) => a + r[i], 0);
    const recall = support > 0 ? tp / support : 0;
    const precision = colSum > 0 ? tp / colSum : 0;
    return { tp, support, recall, precision };
  });
}

export function classDistributionRows(classDistribution) {
  if (!classDistribution) return [];
  const entries = Object.entries(classDistribution);
  const total = entries.reduce((a, [, n]) => a + n, 0) || 1;
  return entries.map(([label, count], i) => ({
    label,
    count,
    share: count / total,
    color: CLASS_COLORS[i] || "#64748b",
  }));
}

/** UI tek kaynak: metrics.models (test, argmax). */
export function modelComparisonRows(metrics) {
  const models = metrics?.models;
  if (!models?.rf || !models?.xgb) return [];
  return ["rf", "xgb"].map((key) => {
    const m = models[key];
    return {
      key,
      label: m.label || key,
      accuracy: Number(m.accuracy),
      balanced_accuracy: Number(m.balanced_accuracy),
      macro_f1: Number(m.macro_f1),
      f1: Array.isArray(m.f1_by_class) ? m.f1_by_class.map(Number) : [],
    };
  });
}

export function metricsReportMeta(metrics) {
  return {
    decisionRule: metrics?.decision_rule || "argmax_predict_proba",
    testSize: metrics?.test_size,
  };
}

export const MODEL_LINE_COLORS = { rf: "#16a34a", xgb: "#ea580c" };

/** RF vs XGB cizgi grafigi (0–1 arasi degerler) */
export function modelCompareLineChartData(metrics) {
  const rows = modelComparisonRows(metrics);
  if (rows.length < 2) return null;
  const rf = metrics.models.rf;
  const xgb = metrics.models.xgb;
  const roc = metrics.roc_auc;
  const shortClass = ["Dusuk", "Orta", "Yuksek"];

  const points = [
    { id: "acc", label: "Accuracy" },
    { id: "bal", label: "Bal. Acc." },
    { id: "macro", label: "Macro F1" },
    ...shortClass.map((l, i) => ({ id: `f1_${i}`, label: `F1 ${l}` })),
    ...(roc?.rf
      ? shortClass.map((l, i) => ({ id: `auc_${i}`, label: `AUC ${l}` }))
      : []),
  ];

  const rfValues = [
    rf.accuracy,
    rf.balanced_accuracy,
    rf.macro_f1,
    ...(rf.f1_by_class || []),
    ...(roc?.rf || []),
  ];
  const xgbValues = [
    xgb.accuracy,
    xgb.balanced_accuracy,
    xgb.macro_f1,
    ...(xgb.f1_by_class || []),
    ...(roc?.xgb || []),
  ];

  return { points, rf: rfValues, xgb: xgbValues };
}
