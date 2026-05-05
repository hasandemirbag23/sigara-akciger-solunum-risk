const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 5050;
const MODEL_SERVICE_URL = process.env.MODEL_SERVICE_URL || "http://127.0.0.1:8000";

app.use(cors());
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    const modelResponse = await fetch(`${MODEL_SERVICE_URL}/health`);
    const modelHealth = await modelResponse.json();
    return res.json({
      ok: modelResponse.ok,
      service: "risk-api",
      demo: false,
      modelService: MODEL_SERVICE_URL,
      model: modelHealth,
    });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      service: "risk-api",
      demo: false,
      error: "Model servisi kapali.",
      details: String(error),
    });
  }
});

app.get("/metrics", async (_req, res) => {
  try {
    const modelResponse = await fetch(`${MODEL_SERVICE_URL}/metrics`);
    const data = await modelResponse.json();
    if (!modelResponse.ok) {
      return res.status(modelResponse.status).json(data);
    }
    return res.json(data);
  } catch (error) {
    return res.status(500).json({
      error: "Metrikler cekilirken model servisine baglanilamadi.",
      details: String(error),
    });
  }
});

app.post("/tahmin", async (req, res) => {
  const requiredFields = [
    "fev1",
    "fvc",
    "pef",
    "fef",
    "yas",
    "baslama",
    "cinsiyet",
    "sigara",
    "sigara_dur",
    "model",
  ];

  const missing = requiredFields.filter((k) => req.body[k] === undefined);
  if (missing.length > 0) {
    return res.status(400).json({
      error: "Eksik alan var.",
      missing,
    });
  }

  try {
    const modelResponse = await fetch(`${MODEL_SERVICE_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = await modelResponse.json();
    if (!modelResponse.ok) {
      return res.status(modelResponse.status).json(data);
    }

    return res.json(data);
  } catch (error) {
    return res.status(500).json({
      error: "Model servisine baglanirken hata olustu.",
      details: String(error),
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`API hazir: http://0.0.0.0:${PORT} (telefondan Mac IP ile erisin)`);
});
