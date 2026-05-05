import { useEffect, useMemo, useState } from "react";
import { fetchMetrics, predictRisk } from "./services/predictionApi.js";
import {
  classMeta,
  fieldHints,
  getRatioZone,
  initialForm,
  presets,
  topProbabilityIndex,
  validate,
} from "./formConfig.js";
import MetricsPanels from "./components/MetricsPanels.jsx";
import "./App.css";

function NumericField({ label, value, onChange, error, hintKey }) {
  const [showHint, setShowHint] = useState(false);
  const hint = hintKey ? fieldHints[hintKey] : null;
  return (
    <div className="field">
      <div className="field-label-row">
        <label>{label}</label>
        {hint ? (
          <button
            type="button"
            className="hint-btn"
            aria-label={`${hint.title} ipucu`}
            aria-expanded={showHint}
            onClick={() => setShowHint((v) => !v)}
          >
            ?
          </button>
        ) : null}
      </div>
      {showHint && hint ? (
        <div className="hint-panel" role="note">
          <strong>{hint.title}:</strong> {hint.desc}
          <span className="hint-example">{hint.example}</span>
        </div>
      ) : null}
      <input
        type="number"
        className={error ? "error" : ""}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <div className="err">{error}</div> : null}
    </div>
  );
}

function FormGroup({ title, children }) {
  return (
    <div className="form-group">
      <h3 className="form-group-title">{title}</h3>
      {children}
    </div>
  );
}

function RatioIndicator({ ratio }) {
  const zone = getRatioZone(ratio);
  return (
    <section className="card ratio-card">
      <h2>FEV1 / FVC Orani</h2>
      <p className="ratio-value" style={{ color: zone.color }}>
        {ratio > 0 ? ratio.toFixed(3) : "—"}
      </p>
      <div className="ratio-bar-track" style={{ backgroundColor: zone.trackBg }}>
        <div
          className="ratio-bar-fill"
          style={{
            width: `${zone.fillPercent}%`,
            backgroundColor: zone.color,
          }}
        />
      </div>
      <div className="ratio-legend">
        <span className="legend-item legend-ok">≥ 0.70 Normal</span>
        <span className="legend-item legend-mid">0.60–0.70 Orta</span>
        <span className="legend-item legend-low">&lt; 0.60 Dusuk</span>
      </div>
      <p className="ratio-zone-label" style={{ color: zone.color }}>
        {zone.label}
      </p>
      <p className="ratio-clip-note">
        Model tahmininde spirometri degerleri egitim IQR sinirlarina kirpilir.
      </p>
    </section>
  );
}

function OptionGroup({ title, options, selected, onSelect }) {
  return (
    <div className="field">
      <label>{title}</label>
      <div className="options">
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            className={`opt ${selected === opt.value ? "selected" : ""}`}
            onClick={() => onSelect(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [tab, setTab] = useState("tahmin");
  const [metrics, setMetrics] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState(null);
  const [metricsTime, setMetricsTime] = useState(null);

  const ratio = useMemo(
    () => (form.fvc ? form.fev1 / form.fvc : 0),
    [form.fev1, form.fvc]
  );

  const updateNum = (key, raw) => {
    const n = Number(raw);
    if (Number.isNaN(n)) return;
    setForm((p) => ({ ...p, [key]: n }));
    setFieldErrors((p) => {
      if (!p[key]) return p;
      const next = { ...p };
      delete next[key];
      return next;
    });
  };

  const onPredict = async () => {
    const v = validate(form);
    if (!v.ok) {
      setFieldErrors(v.fieldErrors);
      setError("Lutfen hatali alanlari duzeltin.");
      setResult(null);
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setFieldErrors({});
    try {
      setResult(await predictRisk(form));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilinmeyen hata");
    } finally {
      setLoading(false);
    }
  };

  const loadMetrics = async () => {
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      setMetrics(await fetchMetrics());
      setMetricsTime(new Date());
    } catch (e) {
      setMetrics(null);
      setMetricsError(e instanceof Error ? e.message : "Metrikler alinamadi");
    } finally {
      setMetricsLoading(false);
    }
  };

  useEffect(() => {
    if (tab !== "performans") return;
    loadMetrics();
  }, [tab]);

  return (
    <div className="app">
      <header className="header">
        <h1>Sigara ve Akciğer Ölçümleri ile Solunum Hastalığı Risk Analizi</h1>
      </header>

      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === "tahmin" ? "active" : ""}`}
          onClick={() => setTab("tahmin")}
        >
          Tahmin
        </button>
        <button
          type="button"
          className={`tab ${tab === "performans" ? "active" : ""}`}
          onClick={() => setTab("performans")}
        >
          Model Performansi
        </button>
      </div>

      {tab === "tahmin" ? (
        <>
          <section className="card">
            <h2>Hasta Bilgileri</h2>
            <div className="chips">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="chip"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, ...p.values }));
                    setResult(null);
                    setError(null);
                    setFieldErrors({});
                  }}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                className="chip danger"
                onClick={() => {
                  setForm(initialForm);
                  setResult(null);
                  setError(null);
                  setFieldErrors({});
                }}
              >
                Sifirla
              </button>
            </div>

            <FormGroup title="Spirometri">
              <div className="grid">
                <NumericField
                  label="FEV1 (mL)"
                  hintKey="fev1"
                  value={form.fev1}
                  onChange={(v) => updateNum("fev1", v)}
                  error={fieldErrors.fev1}
                />
                <NumericField
                  label="FVC (mL)"
                  hintKey="fvc"
                  value={form.fvc}
                  onChange={(v) => updateNum("fvc", v)}
                  error={fieldErrors.fvc}
                />
                <NumericField
                  label="PEF (mL/s)"
                  hintKey="pef"
                  value={form.pef}
                  onChange={(v) => updateNum("pef", v)}
                  error={fieldErrors.pef}
                />
                <NumericField
                  label="FEF2575 (mL/s)"
                  hintKey="fef"
                  value={form.fef}
                  onChange={(v) => updateNum("fef", v)}
                  error={fieldErrors.fef}
                />
              </div>
            </FormGroup>

            <FormGroup title="Sigara">
              <NumericField
                label="Sigaraya baslama yasi"
                hintKey="baslama"
                value={form.baslama}
                onChange={(v) => updateNum("baslama", v)}
                error={fieldErrors.baslama}
              />
              <OptionGroup
                title="100+ sigara icti mi?"
                options={[
                  { label: "Hayir", value: 0 },
                  { label: "Evet", value: 1 },
                ]}
                selected={form.sigara}
                onSelect={(v) => setForm((p) => ({ ...p, sigara: v }))}
              />
              <OptionGroup
                title="Sigara durumu"
                options={[
                  { label: "Her gun", value: 1 },
                  { label: "Bazen", value: 2 },
                  { label: "Birakmis", value: 3 },
                  { label: "Hic icmedi", value: 4 },
                ]}
                selected={form.sigara_dur}
                onSelect={(v) => setForm((p) => ({ ...p, sigara_dur: v }))}
              />
            </FormGroup>

            <FormGroup title="Demografi">
              <NumericField
                label="Yas"
                hintKey="yas"
                value={form.yas}
                onChange={(v) => updateNum("yas", v)}
                error={fieldErrors.yas}
              />
              <OptionGroup
                title="Cinsiyet"
                options={[
                  { label: "Erkek", value: 0 },
                  { label: "Kadin", value: 1 },
                ]}
                selected={form.cinsiyet}
                onSelect={(v) => setForm((p) => ({ ...p, cinsiyet: v }))}
              />
            </FormGroup>

            <OptionGroup
              title="Model"
              options={[
                { label: "Random Forest", value: "rf" },
                { label: "XGBoost + SMOTE", value: "xgb" },
              ]}
              selected={form.model}
              onSelect={(v) => setForm((p) => ({ ...p, model: v }))}
            />

            <button
              type="button"
              className="btn-primary"
              disabled={loading}
              onClick={onPredict}
            >
              {loading ? "Hesaplaniyor..." : "Risk Tahmini Yap"}
            </button>
          </section>

          <RatioIndicator ratio={ratio} />

          {error ? <div className="alert error">{error}</div> : null}

          {result ? (
            <section className="card">
              <h2>Model Olasiliklari</h2>
              <p className="prob-hint">
                En yuksek yuzde modelin onerdigi risk seviyesidir.
              </p>
              {result.olasilik.map((val, i) => {
                const topIdx = topProbabilityIndex(result.olasilik);
                return (
                  <div
                    key={classMeta[i].label}
                    className={`prob-row ${i === topIdx ? "prob-row-top" : ""}`}
                  >
                    <div className="prob-head">
                    <span>{classMeta[i].label}</span>
                    <span>%{(val * 100).toFixed(1)}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.max(4, val * 100)}%`,
                        backgroundColor: classMeta[i].color,
                      }}
                    />
                    </div>
                  </div>
                );
              })}
            </section>
          ) : null}
        </>
      ) : (
        <>
          {metricsLoading ? (
            <section className="card">
              <p className="note">Model metrikleri yukleniyor...</p>
            </section>
          ) : null}
          {metricsError ? (
            <div className="alert error">
              <p style={{ margin: "0 0 10px" }}>{metricsError}</p>
              <button type="button" className="btn-retry" onClick={loadMetrics}>
                Yeniden dene
              </button>
            </div>
          ) : null}
          {metrics ? (
            <MetricsPanels metrics={metrics} metricsTime={metricsTime} />
          ) : null}
        </>
      )}
    </div>
  );
}
