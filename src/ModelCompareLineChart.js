import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MODEL_LINE_COLORS, modelCompareLineChartData } from "./metricsView";

function Segment({ from, to, color }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 0;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (len < 1) return null;
  return (
    <View
      style={[
        s.segment,
        {
          left: from.x,
          top: from.y - 1,
          width: len,
          backgroundColor: color,
          transform: [{ rotate: `${angle}deg` }],
        },
      ]}
    />
  );
}

function Dots({ points, color, hollow }) {
  return points.map((p, i) => (
    <View
      key={`dot-${i}`}
      style={[
        s.dot,
        hollow ? s.dotHollow : null,
        {
          left: p.x - 4,
          top: p.y - 4,
          backgroundColor: hollow ? "#fff" : color,
          borderColor: color,
        },
      ]}
    />
  ));
}

export default function ModelCompareLineChart({ metrics }) {
  const data = modelCompareLineChartData(metrics);
  if (!data) return null;

  const chartH = 200;
  const chartW = Math.max(340, data.points.length * 56);
  const pad = { l: 38, r: 12, t: 16, b: 8 };
  const plotW = chartW - pad.l - pad.r;
  const plotH = chartH - pad.t - pad.b;
  const n = data.points.length;

  const coords = (vals) =>
    vals.map((v, i) => ({
      x: pad.l + (n <= 1 ? 0 : (i / (n - 1)) * plotW),
      y: pad.t + (1 - Math.max(0, Math.min(1, v))) * plotH,
      v,
    }));

  const rfPts = coords(data.rf);
  const xgbPts = coords(data.xgb);

  return (
    <View style={s.wrap}>
      <Text style={s.title}>RF vs XGBoost (cizgi)</Text>
      <View style={s.legendRow}>
        <Text style={[s.legend, { color: MODEL_LINE_COLORS.rf }]}>● Random Forest</Text>
        <Text style={[s.legend, { color: MODEL_LINE_COLORS.xgb }]}>○ XGBoost</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled>
        <View style={{ width: chartW }}>
          <View style={[s.plot, { width: chartW, height: chartH }]}>
            {[0, 0.5, 1].map((g) => (
              <View
                key={g}
                style={[
                  s.grid,
                  { top: pad.t + (1 - g) * plotH, left: pad.l, width: plotW },
                ]}
              />
            ))}
            <Text style={[s.yLabel, { top: pad.t - 6, left: 4 }]}>100</Text>
            <Text style={[s.yLabel, { top: pad.t + plotH / 2 - 6, left: 4 }]}>50</Text>
            <Text style={[s.yLabel, { top: pad.t + plotH - 6, left: 8 }]}>0</Text>
            {rfPts.map((p, i) =>
              i > 0 ? <Segment key={`rf-l${i}`} from={rfPts[i - 1]} to={p} color={MODEL_LINE_COLORS.rf} /> : null
            )}
            {xgbPts.map((p, i) =>
              i > 0 ? (
                <Segment key={`xgb-l${i}`} from={xgbPts[i - 1]} to={p} color={MODEL_LINE_COLORS.xgb} />
              ) : null
            )}
            <Dots points={rfPts} color={MODEL_LINE_COLORS.rf} />
            <Dots points={xgbPts} color={MODEL_LINE_COLORS.xgb} hollow />
          </View>
          <View style={[s.xLabels, { width: chartW, paddingLeft: pad.l, paddingRight: pad.r }]}>
            {data.points.map((pt, i) => (
              <Text key={pt.id} style={s.xLabel} numberOfLines={2}>
                {pt.label}
              </Text>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  title: { fontSize: 15, fontWeight: "700", color: "#111827" },
  legendRow: { flexDirection: "row", gap: 16 },
  legend: { fontSize: 12, fontWeight: "600" },
  plot: { position: "relative", backgroundColor: "#fafafa", borderRadius: 10 },
  grid: { position: "absolute", height: 1, backgroundColor: "#e5e7eb" },
  yLabel: { position: "absolute", fontSize: 9, color: "#9ca3af" },
  segment: {
    position: "absolute",
    height: 2,
    transformOrigin: "left center",
  },
  dot: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
  },
  dotHollow: { borderWidth: 2 },
  xLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    gap: 2,
  },
  xLabel: {
    flex: 1,
    fontSize: 8,
    textAlign: "center",
    color: "#4b5563",
  },
});
