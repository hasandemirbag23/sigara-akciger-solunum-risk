import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
  CLASS_COLORS,
  classDistributionRows,
  matrixMax,
  modelComparisonRows,
  pct,
  metricsReportMeta,
  perClassFromConfusion,
} from "./metricsView";
import ModelCompareLineChart from "./ModelCompareLineChart";
import { DataTable } from "./MobileDataTable";

const MODEL_TABLE_COLS = [
  { key: "model", label: "Model", width: 118 },
  { key: "accuracy", label: "Accuracy", width: 78 },
  { key: "balanced", label: "Balanced Acc.", width: 96 },
  { key: "macroF1", label: "Macro F1", width: 78 },
  { key: "f1d", label: "F1 Dusuk", width: 72 },
  { key: "f1o", label: "F1 Orta", width: 72 },
  { key: "f1y", label: "F1 Yuksek", width: 80 },
];

function modelTableRows(models) {
  return models.map((m) => ({
    id: m.key,
    model: m.label,
    accuracy: pct(m.accuracy, 2),
    balanced: pct(m.balanced_accuracy, 2),
    macroF1: pct(m.macro_f1, 2),
    f1d: pct(m.f1[0] ?? 0, 1),
    f1o: pct(m.f1[1] ?? 0, 1),
    f1y: pct(m.f1[2] ?? 0, 1),
  }));
}

function RocCompare({ roc }) {
  if (!roc?.labels?.length) return null;
  const tableRows = roc.labels.map((label, i) => ({
    id: label,
    sinif: label.replace(" Risk", ""),
    rf: (roc.rf[i] ?? 0).toFixed(3),
    xgb: (roc.xgb[i] ?? 0).toFixed(3),
  }));

  return (
    <View style={s.rocWrap}>
      <DataTable
        minWidth={340}
        columns={[
          { key: "sinif", label: "Sinif", width: 100 },
          { key: "rf", label: "RF AUC", width: 88 },
          { key: "xgb", label: "XGB AUC", width: 88 },
        ]}
        rows={tableRows}
      />
      <Text style={s.rocSubTitle}>Gorsel karsilastirma</Text>
      {roc.labels.map((label, i) => (
        <View key={label} style={s.rocGroup}>
          <Text style={s.rocLabel}>{label}</Text>
          <View style={s.rocBarItem}>
            <Text style={s.rocTag}>RF</Text>
            <View style={s.rocTrack}>
              <View
                style={[
                  s.fill,
                  {
                    width: `${(roc.rf[i] ?? 0) * 100}%`,
                    backgroundColor: "#16a34a",
                  },
                ]}
              />
            </View>
            <Text style={s.rocNum}>{(roc.rf[i] ?? 0).toFixed(3)}</Text>
          </View>
          <View style={s.rocBarItem}>
            <Text style={s.rocTag}>XGB</Text>
            <View style={s.rocTrack}>
              <View
                style={[
                  s.fill,
                  {
                    width: `${(roc.xgb[i] ?? 0) * 100}%`,
                    backgroundColor: "#ea580c",
                  },
                ]}
              />
            </View>
            <Text style={s.rocNum}>{(roc.xgb[i] ?? 0).toFixed(3)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function BarRow({ label, share, count, color, max }) {
  const w = max > 0 ? (share / max) * 100 : 0;
  return (
    <View style={s.barBlock}>
      <View style={s.barHead}>
        <Text style={s.barLabel}>{label}</Text>
        <Text style={s.barVal}>
          {(share * 100).toFixed(1)}% ({count})
        </Text>
      </View>
      <View style={s.track}>
        <View style={[s.fill, { width: `${w}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function ConfusionBlock({ title, matrix, labels, accent }) {
  const maxVal = matrixMax(matrix);
  const derived = perClassFromConfusion(matrix);
  const short = (l) => l.replace(" Risk", "");

  return (
    <View style={s.cmBlock}>
      <Text style={[s.cmTitle, { color: accent }]}>{title}</Text>
      <Text style={s.cmHint}>Satir = gercek, Sutun = tahmin</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled>
        <View>
          <View style={s.cmRow}>
            <View style={[s.cmCell, s.cmCorner]} />
            {labels.map((l) => (
              <View key={l} style={[s.cmCell, s.cmTh]}>
                <Text style={s.cmThText}>{short(l)}</Text>
              </View>
            ))}
          </View>
          {matrix.map((row, i) => (
            <View key={labels[i]} style={s.cmRow}>
              <View style={[s.cmCell, s.cmTh]}>
                <Text style={s.cmThText}>{short(labels[i])}</Text>
              </View>
              {row.map((val, j) => {
                const intensity = val / maxVal;
                const bg =
                  val === 0
                    ? "#f8fafc"
                    : `rgba(37, 99, 235, ${0.12 + intensity * 0.78})`;
                return (
                  <View
                    key={`${i}-${j}`}
                    style={[
                      s.cmCell,
                      s.cmData,
                      { backgroundColor: bg },
                      i === j && s.cmDiag,
                    ]}
                  >
                    <Text style={s.cmVal}>{val}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <DataTable
        minWidth={360}
        columns={[
          {
            key: "sinif",
            label: "Sinif",
            width: 120,
            render: (row) => (
              <View style={s.derivedLeft}>
                <View
                  style={[s.dot, { backgroundColor: CLASS_COLORS[row.i] }]}
                />
                <Text style={s.derivedLabel} numberOfLines={2}>
                  {row.sinif}
                </Text>
              </View>
            ),
          },
          { key: "recall", label: "Recall", width: 72 },
          { key: "precision", label: "Precision", width: 80 },
          { key: "support", label: "Destek (n)", width: 80 },
        ]}
        rows={labels.map((label, i) => ({
          id: label,
          i,
          sinif: label,
          recall: pct(derived[i].recall),
          precision: pct(derived[i].precision),
          support: String(derived[i].support),
        }))}
      />
    </View>
  );
}

export default function MetricsPanels({ metrics, fetchedAt }) {
  if (!metrics?.models) {
    return (
      <View style={s.card}>
        <Text style={s.metricNote}>Metrik verisi eksik veya gecersiz.</Text>
      </View>
    );
  }

  const labels = metrics.confusion_matrix?.labels || metrics.roc_auc?.labels || [];
  const distRows = classDistributionRows(metrics.class_distribution_test);
  const models = modelComparisonRows(metrics);
  const distMax = Math.max(...distRows.map((r) => r.share), 0.001);
  const roc = metrics.roc_auc;
  const featureImportance = metrics.feature_importance || [];
  const reportMeta = metricsReportMeta(metrics);

  return (
    <View style={s.panelsWrap}>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Model Performans Tablosu</Text>
        <View style={s.sourceBadge}>
          <Text style={s.sourceBadgeText}>
            Kaynak: API (/metrics) · Test n={metrics.test_size}
          </Text>
          <Text style={s.sourceBadgeTime}>
            {fetchedAt
              ? fetchedAt.toLocaleTimeString("tr-TR")
              : "Guncelleme: -"}
          </Text>
        </View>
        <Text style={s.metricNote}>
          Karar: {reportMeta.decisionRule} · Cogunluk baseline:{" "}
          {pct(metrics.majority_baseline_accuracy)}
        </Text>
        <DataTable
          columns={MODEL_TABLE_COLS}
          rows={modelTableRows(models)}
          minWidth={594}
        />
      </View>

      <View style={s.card}>
        <ModelCompareLineChart metrics={metrics} />
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Test Seti Sinif Dagilimi</Text>
        {distRows.map((row) => (
          <BarRow
            key={row.label}
            label={row.label}
            share={row.share}
            count={row.count}
            color={row.color}
            max={distMax}
          />
        ))}
      </View>

      {metrics.confusion_matrix ? (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Karisiklik Matrisi</Text>
          <ConfusionBlock
            title="Random Forest"
            matrix={metrics.confusion_matrix.rf}
            labels={labels}
            accent="#16a34a"
          />
          <ConfusionBlock
            title="XGBoost + SMOTE"
            matrix={metrics.confusion_matrix.xgb}
            labels={labels}
            accent="#ea580c"
          />
        </View>
      ) : null}

      {roc?.labels?.length ? (
        <View style={s.card}>
          <Text style={s.sectionTitle}>ROC-AUC (sinif bazli)</Text>
          <RocCompare roc={roc} />
        </View>
      ) : null}

      {featureImportance.length ? (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Feature Importance (RF)</Text>
        {[...featureImportance]
          .sort((a, b) => b.value - a.value)
          .map((item) => (
            <View key={item.label} style={s.barBlock}>
              <View style={s.barHead}>
                <Text style={s.barLabel}>{item.label}</Text>
                <Text style={s.barVal}>{(item.value * 100).toFixed(1)}%</Text>
              </View>
              <View style={s.track}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${item.value * 100}%`,
                      backgroundColor: "#3b82f6",
                    },
                  ]}
                />
              </View>
            </View>
          ))}
      </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  panelsWrap: { gap: 12 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#111827" },
  sourceBadge: {
    backgroundColor: "#eff6ff",
    borderColor: "#bfdbfe",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  sourceBadgeText: { color: "#1e3a8a", fontWeight: "700", fontSize: 12 },
  sourceBadgeTime: { color: "#475569", fontSize: 12 },
  metricNote: { color: "#6b7280", fontSize: 12 },
  rocWrap: { gap: 12, marginTop: 4 },
  rocSubTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
    marginTop: 4,
  },
  barBlock: { gap: 4, marginTop: 4 },
  barHead: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { fontSize: 13, color: "#374151", flex: 1 },
  barVal: { fontSize: 12, color: "#6b7280", fontWeight: "600" },
  track: {
    height: 10,
    backgroundColor: "#e5e7eb",
    borderRadius: 99,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 99, minWidth: 2 },
  cmBlock: { marginTop: 8, gap: 6 },
  cmTitle: { fontWeight: "700", fontSize: 14 },
  cmHint: { fontSize: 11, color: "#6b7280" },
  cmRow: { flexDirection: "row" },
  cmCell: {
    width: 52,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cmCorner: { backgroundColor: "#f8fafc" },
  cmTh: { backgroundColor: "#f1f5f9" },
  cmThText: { fontSize: 10, fontWeight: "700", color: "#475569" },
  cmData: {},
  cmDiag: { borderColor: "#93c5fd", borderWidth: 2 },
  cmVal: { fontSize: 12, fontWeight: "600" },
  derivedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  derivedLeft: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  derivedLabel: { fontSize: 12, flexShrink: 1 },
  derivedMeta: { fontSize: 11, color: "#64748b" },
  rocGroup: {
    gap: 6,
    marginBottom: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  rocLabel: { fontWeight: "600", fontSize: 13, color: "#111827" },
  rocBarItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: "100%",
  },
  rocTag: {
    width: 32,
    fontSize: 11,
    fontWeight: "700",
    color: "#64748b",
  },
  rocTrack: {
    flex: 1,
    height: 10,
    backgroundColor: "#e5e7eb",
    borderRadius: 99,
    overflow: "hidden",
  },
  rocNum: {
    width: 48,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right",
    color: "#374151",
  },
});
