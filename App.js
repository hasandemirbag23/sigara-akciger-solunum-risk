import { StatusBar } from "expo-status-bar";
import { Component, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { API_BASE_URL, fetchMetrics, predictRisk } from "./src/services/predictionApi";
import { fieldHints, getRatioZone, validateForm } from "./src/formUi";
import MetricsPanels from "./src/MetricsPanels";

const initialForm = {
  fev1: 3000,
  fvc: 4000,
  pef: 7000,
  fef: 3000,
  yas: 40,
  baslama: 0,
  cinsiyet: 0,
  sigara: 0,
  sigara_dur: 4,
  model: "xgb",
};

const presets = [
  {
    label: "Normal Ornek",
    values: {
      fev1: 3300,
      fvc: 4500,
      pef: 8000,
      fef: 3400,
      yas: 30,
      baslama: 0,
      cinsiyet: 0,
      sigara: 0,
      sigara_dur: 4,
      model: "xgb",
    },
  },
  {
    label: "Riskli Ornek",
    values: {
      fev1: 1800,
      fvc: 3600,
      pef: 4500,
      fef: 1400,
      yas: 65,
      baslama: 18,
      cinsiyet: 1,
      sigara: 1,
      sigara_dur: 1,
      model: "xgb",
    },
  },
  {
    label: "Birakmis (Ornek)",
    values: {
      fev1: 2400,
      fvc: 4200,
      pef: 6200,
      fef: 2200,
      yas: 55,
      baslama: 20,
      cinsiyet: 0,
      sigara: 1,
      sigara_dur: 3,
      model: "rf",
    },
  },
];

const validate = validateForm;

const classMeta = [
  { label: "Dusuk Risk", color: "#2ecc71" },
  { label: "Orta Risk", color: "#f39c12" },
  { label: "Yuksek Risk", color: "#e74c3c" },
];

function topProbabilityIndex(olasilik) {
  if (!Array.isArray(olasilik) || olasilik.length === 0) return 0;
  return olasilik.reduce(
    (bestIdx, p, i) => (p > olasilik[bestIdx] ? i : bestIdx),
    0
  );
}

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeTab, setActiveTab] = useState("tahmin");
  const [metrics, setMetrics] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState(null);
  const [metricsFetchedAt, setMetricsFetchedAt] = useState(null);
  const ratio = useMemo(() => {
    if (!form.fvc) return 0;
    return form.fev1 / form.fvc;
  }, [form.fev1, form.fvc]);

  const updateNumberField = (key, value) => {
    const parsed = Number(value);
    if (Number.isNaN(parsed)) return;
    setForm((prev) => ({ ...prev, [key]: parsed }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const onPredict = async () => {
    const validation = validate(form);
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setError("Lutfen hatali alanlari duzeltin.");
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setFieldErrors({});
    try {
      const response = await predictRisk(form);
      setResult(response);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen bir hata olustu.");
    } finally {
      setLoading(false);
    }
  };

  const loadMetrics = useCallback(async () => {
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      const data = await fetchMetrics();
      setMetrics(data);
      setMetricsFetchedAt(new Date());
    } catch (e) {
      setMetrics(null);
      setMetricsError(e instanceof Error ? e.message : "Metrikler alinamadi.");
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "performans") return;
    loadMetrics();
  }, [activeTab, loadMetrics]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Solunum Hastalığı Risk Analizi</Text>
          <Text style={styles.subtitle}>
            Sigara kullanımı ve akciğer ölçümleri ile risk tahmini
          </Text>
        </View>

        <View style={styles.tabBar}>
          <Pressable
            style={[styles.tabButton, activeTab === "tahmin" && styles.tabButtonActive]}
            onPress={() => setActiveTab("tahmin")}
          >
            <Text
              style={[styles.tabText, activeTab === "tahmin" && styles.tabTextActive]}
            >
              Tahmin
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabButton, activeTab === "performans" && styles.tabButtonActive]}
            onPress={() => setActiveTab("performans")}
          >
            <Text
              style={[styles.tabText, activeTab === "performans" && styles.tabTextActive]}
            >
              Model Performansi
            </Text>
          </Pressable>
        </View>

        {activeTab === "tahmin" ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Hasta Bilgileri</Text>
              <View style={styles.quickActions}>
                {presets.map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      setForm((prev) => ({ ...prev, ...preset.values }));
                      setResult(null);
                      setError(null);
                      setFieldErrors({});
                    }}
                    style={styles.quickButton}
                  >
                    <Text style={styles.quickButtonText}>{preset.label}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => {
                    setForm(initialForm);
                    setResult(null);
                    setError(null);
                    setFieldErrors({});
                  }}
                  style={[styles.quickButton, styles.quickButtonDanger]}
                >
                  <Text style={[styles.quickButtonText, styles.quickButtonTextDanger]}>
                    Sifirla
                  </Text>
                </Pressable>
              </View>

              <FormSection title="Spirometri">
                <NumericField
                  label="FEV1 (mL)"
                  hintKey="fev1"
                  value={form.fev1}
                  onChangeText={(v) => updateNumberField("fev1", v)}
                  errorText={fieldErrors.fev1}
                />
                <NumericField
                  label="FVC (mL)"
                  hintKey="fvc"
                  value={form.fvc}
                  onChangeText={(v) => updateNumberField("fvc", v)}
                  errorText={fieldErrors.fvc}
                />
                <NumericField
                  label="PEF (mL/s)"
                  hintKey="pef"
                  value={form.pef}
                  onChangeText={(v) => updateNumberField("pef", v)}
                  errorText={fieldErrors.pef}
                />
                <NumericField
                  label="FEF2575 (mL/s)"
                  hintKey="fef"
                  value={form.fef}
                  onChangeText={(v) => updateNumberField("fef", v)}
                  errorText={fieldErrors.fef}
                />
              </FormSection>

              <FormSection title="Sigara">
                <NumericField
                  label="Sigaraya baslama yasi"
                  hintKey="baslama"
                  value={form.baslama}
                  onChangeText={(v) => updateNumberField("baslama", v)}
                  errorText={fieldErrors.baslama}
                />
                <OptionRow
                  title="100+ sigara icti mi?"
                  options={[
                    { label: "Hayir", value: 0 },
                    { label: "Evet", value: 1 },
                  ]}
                  selected={form.sigara}
                  onSelect={(value) => setForm((prev) => ({ ...prev, sigara: value }))}
                />
                <OptionRow
                  title="Sigara durumu"
                  options={[
                    { label: "Her gun", value: 1 },
                    { label: "Bazen", value: 2 },
                    { label: "Birakmis", value: 3 },
                    { label: "Hic icmedi", value: 4 },
                  ]}
                  selected={form.sigara_dur}
                  onSelect={(value) => setForm((prev) => ({ ...prev, sigara_dur: value }))}
                />
              </FormSection>

              <FormSection title="Demografi">
                <NumericField
                  label="Yas"
                  hintKey="yas"
                  value={form.yas}
                  onChangeText={(v) => updateNumberField("yas", v)}
                  errorText={fieldErrors.yas}
                />
                <OptionRow
                  title="Cinsiyet"
                  options={[
                    { label: "Erkek", value: 0 },
                    { label: "Kadin", value: 1 },
                  ]}
                  selected={form.cinsiyet}
                  onSelect={(value) => setForm((prev) => ({ ...prev, cinsiyet: value }))}
                />
              </FormSection>
              <OptionRow
                title="Model secimi"
                options={[
                  { label: "Random Forest", value: "rf" },
                  { label: "XGBoost + SMOTE", value: "xgb" },
                ]}
                selected={form.model}
                onSelect={(value) => setForm((prev) => ({ ...prev, model: value }))}
              />

              <Pressable
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={onPredict}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Risk Tahmini Yap</Text>
                )}
              </Pressable>
            </View>

            <RatioIndicator ratio={ratio} />

            {error ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {result ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Model Olasiliklari</Text>
                <Text style={styles.probHint}>
                  En yuksek yuzde modelin onerdigi risk seviyesidir.
                </Text>
                {result.olasilik.map((value, index) => {
                  const topIdx = topProbabilityIndex(result.olasilik);
                  return (
                  <View
                    key={classMeta[index].label}
                    style={[
                      styles.probabilityRow,
                      index === topIdx && styles.probabilityRowTop,
                    ]}
                  >
                    <View style={styles.probabilityHeader}>
                      <Text>{classMeta[index].label}</Text>
                      <Text>%{(value * 100).toFixed(1)}</Text>
                    </View>
                    <View style={styles.track}>
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${Math.max(4, value * 100)}%`,
                            backgroundColor: classMeta[index].color,
                          },
                        ]}
                      />
                    </View>
                  </View>
                  );
                })}
                {result.meta ? (
                  <Text style={styles.metricNote}>
                    Model: {result.meta.model === "rf" ? "Random Forest" : "XGBoost"} |
                    Kaynak: {result.meta.data_source}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : (
          <>
            {metricsLoading ? (
              <View style={styles.card}>
                <ActivityIndicator color="#2563eb" />
                <Text style={styles.metricNote}>Model metrikleri aliniyor...</Text>
              </View>
            ) : null}

            {metricsError ? (
              <View style={styles.errorCard}>
                <Text style={styles.apiUrlHint}>API: {API_BASE_URL}</Text>
                <Text style={styles.errorText}>{metricsError}</Text>
                <Pressable style={styles.retryButton} onPress={loadMetrics}>
                  <Text style={styles.retryButtonText}>Yeniden dene</Text>
                </Pressable>
              </View>
            ) : null}

            {metrics ? (
              <MetricsErrorBoundary onRetry={loadMetrics}>
                <MetricsPanels metrics={metrics} fetchedAt={metricsFetchedAt} />
              </MetricsErrorBoundary>
            ) : null}

            {!metricsLoading && !metricsError && !metrics ? (
              <View style={styles.card}>
                <Text style={styles.metricNote}>
                  Metrikler yuklenemedi. API acik mi kontrol edin.
                </Text>
                <Pressable style={styles.retryButton} onPress={loadMetrics}>
                  <Text style={styles.retryButtonText}>Yukle</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function NumericField({ label, value, onChangeText, errorText, hintKey }) {
  const [showHint, setShowHint] = useState(false);
  const hint = hintKey ? fieldHints[hintKey] : null;

  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? (
          <Pressable
            onPress={() => setShowHint((v) => !v)}
            style={styles.hintBtn}
            accessibilityLabel={`${hint.title} ipucu`}
          >
            <Text style={styles.hintBtnText}>?</Text>
          </Pressable>
        ) : null}
      </View>
      {showHint && hint ? (
        <View style={styles.hintPanel}>
          <Text style={styles.hintText}>
            <Text style={styles.hintStrong}>{hint.title}: </Text>
            {hint.desc}
          </Text>
          <Text style={styles.hintExample}>{hint.example}</Text>
        </View>
      ) : null}
      <TextInput
        keyboardType="numeric"
        value={String(value)}
        onChangeText={onChangeText}
        style={[styles.input, errorText ? styles.inputError : undefined]}
      />
      {errorText ? <Text style={styles.fieldErrorText}>{errorText}</Text> : null}
    </View>
  );
}

function FormSection({ title, children }) {
  return (
    <View style={styles.formSection}>
      <Text style={styles.formSectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function RatioIndicator({ ratio }) {
  const zone = getRatioZone(ratio);
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>FEV1 / FVC Orani</Text>
      <Text style={[styles.ratioValue, { color: zone.color }]}>
        {ratio > 0 ? ratio.toFixed(3) : "—"}
      </Text>
      <View style={[styles.ratioBarTrack, { backgroundColor: zone.trackBg }]}>
        <View
          style={[
            styles.ratioBarFill,
            {
              width: `${zone.fillPercent}%`,
              backgroundColor: zone.color,
            },
          ]}
        />
      </View>
      <View style={styles.ratioLegend}>
        <Text style={[styles.legendItem, styles.legendOk]}>≥ 0.70 Normal</Text>
        <Text style={[styles.legendItem, styles.legendMid]}>0.60–0.70 Orta</Text>
        <Text style={[styles.legendItem, styles.legendLow]}>&lt; 0.60 Dusuk</Text>
      </View>
      <Text style={[styles.ratioZoneLabel, { color: zone.color }]}>{zone.label}</Text>
      <Text style={styles.ratioClipNote}>
        Model tahmininde spirometri degerleri egitim IQR sinirlarina kirpilir.
      </Text>
    </View>
  );
}

function OptionRow({ title, options, selected, onSelect }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{title}</Text>
      <View style={styles.optionWrap}>
        {options.map((option) => (
          <Pressable
            key={String(option.value)}
            onPress={() => onSelect(option.value)}
            style={[
              styles.option,
              selected === option.value ? styles.optionSelected : undefined,
            ]}
          >
            <Text
              style={[
                styles.optionText,
                selected === option.value ? styles.optionTextSelected : undefined,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

class MetricsErrorBoundary extends Component {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "Bilinmeyen hata",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>
            Metrik ekrani hatasi: {this.state.message}
          </Text>
          {this.props.onRetry ? (
            <Pressable style={styles.retryButton} onPress={this.props.onRetry}>
              <Text style={styles.retryButtonText}>Yeniden dene</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#0f172a" },
  container: { flex: 1, backgroundColor: "#f3f4f6" },
  content: { padding: 16, gap: 12 },
  header: {
    backgroundColor: "#1e3a8a",
    borderRadius: 14,
    padding: 16,
  },
  title: { color: "#fff", fontWeight: "700", fontSize: 20 },
  subtitle: { color: "#dbeafe", marginTop: 4, fontSize: 13 },
  tabBar: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#e5e7eb",
    padding: 4,
    borderRadius: 12,
  },
  tabButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  tabButtonActive: { backgroundColor: "#ffffff" },
  tabText: { color: "#6b7280", fontWeight: "600", fontSize: 12 },
  tabTextActive: { color: "#1e3a8a" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#111827" },
  field: { gap: 6 },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldLabel: { color: "#374151", fontSize: 13, fontWeight: "600", flex: 1 },
  hintBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#93c5fd",
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  hintBtnText: { color: "#1d4ed8", fontWeight: "700", fontSize: 12 },
  hintPanel: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    padding: 8,
    gap: 4,
  },
  hintText: { fontSize: 12, color: "#374151", lineHeight: 17 },
  hintStrong: { fontWeight: "700" },
  hintExample: { fontSize: 11, color: "#6b7280", fontStyle: "italic" },
  formSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    gap: 8,
  },
  formSectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e40af",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  ratioValue: { fontSize: 22, fontWeight: "800" },
  ratioBarTrack: {
    height: 12,
    borderRadius: 99,
    overflow: "hidden",
    marginTop: 4,
    marginBottom: 8,
  },
  ratioBarFill: { height: "100%", borderRadius: 99, minWidth: 4 },
  ratioLegend: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 6 },
  legendItem: { fontSize: 11, fontWeight: "600" },
  legendOk: { color: "#16a34a" },
  legendMid: { color: "#ea580c" },
  legendLow: { color: "#dc2626" },
  ratioZoneLabel: { fontSize: 14, fontWeight: "600" },
  ratioClipNote: { fontSize: 11, color: "#6b7280", marginTop: 6, lineHeight: 16 },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#f9fafb",
  },
  inputError: {
    borderColor: "#ef4444",
    backgroundColor: "#fff1f2",
  },
  fieldErrorText: {
    color: "#b91c1c",
    fontSize: 12,
    fontWeight: "600",
  },
  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
    marginBottom: 4,
  },
  quickButton: {
    borderWidth: 1,
    borderColor: "#bfdbfe",
    backgroundColor: "#eff6ff",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
  },
  quickButtonText: { color: "#1d4ed8", fontSize: 12, fontWeight: "700" },
  quickButtonDanger: {
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
  },
  quickButtonTextDanger: { color: "#b91c1c" },
  optionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  optionSelected: { backgroundColor: "#eff6ff", borderColor: "#3b82f6" },
  optionText: { color: "#4b5563", fontSize: 12 },
  optionTextSelected: { color: "#1d4ed8", fontWeight: "600" },
  button: {
    marginTop: 8,
    backgroundColor: "#2563eb",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  ratioText: { fontSize: 18, fontWeight: "700", color: "#111827" },
  ratioSubtext: { color: "#6b7280", fontSize: 13 },
  errorCard: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { color: "#991b1b", fontSize: 13, fontWeight: "600" },
  apiUrlHint: {
    color: "#7f1d1d",
    fontSize: 11,
    fontFamily: "Menlo",
    marginBottom: 6,
  },
  retryButton: {
    marginTop: 10,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fca5a5",
    backgroundColor: "#fff",
  },
  retryButtonText: { color: "#b91c1c", fontWeight: "700", fontSize: 13 },
  probHint: {
    fontSize: 13,
    color: "#6b7280",
    marginBottom: 12,
    lineHeight: 18,
  },
  probabilityRowTop: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  metricCard: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  metricModel: { fontWeight: "700", color: "#111827" },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricLabel: { color: "#6b7280" },
  metricValue: { fontWeight: "700" },
  metricNote: { color: "#6b7280", fontSize: 12 },
  sourceBadge: {
    backgroundColor: "#eff6ff",
    borderColor: "#bfdbfe",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  sourceBadgeText: {
    color: "#1e3a8a",
    fontWeight: "700",
    fontSize: 12,
  },
  sourceBadgeTime: {
    color: "#475569",
    fontSize: 12,
  },
  probabilityRow: { gap: 6, marginTop: 6 },
  probabilityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  track: {
    height: 10,
    backgroundColor: "#e5e7eb",
    borderRadius: 99,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 99 },
});
