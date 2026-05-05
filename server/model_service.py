from pathlib import Path
import json
from typing import Literal

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

INPUT_LIMITS = {
    "fev1": (500, 10000),
    "fvc": (500, 12000),
    "pef": (500, 20000),
    "fef": (200, 10000),
    "ratio": (0.3, 1.0),
    "yas": (1, 120),
    "baslama": (0, 120),
}


class PredictionRequest(BaseModel):
    fev1: float
    fvc: float
    pef: float
    fef: float
    yas: float
    baslama: float
    cinsiyet: int
    sigara: int
    sigara_dur: int
    model: Literal["rf", "xgb"]


def validate_payload(payload: PredictionRequest) -> None:
    checks = [
        ("fev1", payload.fev1),
        ("fvc", payload.fvc),
        ("pef", payload.pef),
        ("fef", payload.fef),
        ("yas", payload.yas),
        ("baslama", payload.baslama),
    ]
    for key, val in checks:
        lo, hi = INPUT_LIMITS[key]
        if val < lo or val > hi:
            raise HTTPException(
                status_code=400,
                detail=f"{key} {lo}–{hi} araliginda olmali (girilen: {val}).",
            )
    if payload.baslama > payload.yas:
        raise HTTPException(status_code=400, detail="baslama yasi, yastan buyuk olamaz.")
    if payload.fev1 > payload.fvc:
        raise HTTPException(status_code=400, detail="fev1, fvc'den buyuk olamaz.")
    ratio = payload.fev1 / payload.fvc
    r_lo, r_hi = INPUT_LIMITS["ratio"]
    if ratio < r_lo or ratio > r_hi:
        raise HTTPException(
            status_code=400,
            detail=f"fev1/fvc orani {r_lo}–{r_hi} olmali (girilen: {ratio:.2f}).",
        )


app = FastAPI(
    title="Solunum Hastaligi Risk Analizi API",
    description="Sigara kullanimi ve akciger olcumleri ile risk tahmini (NHANES, RF, XGBoost)",
)

rf_model = None
xgb_model = None
scaler = None
metrics_data = None
iqr_bounds = None


def load_models() -> None:
    global rf_model, xgb_model, scaler, metrics_data, iqr_bounds
    try:
        rf_model = joblib.load(MODEL_DIR / "random_forest_model.pkl")
        xgb_model = joblib.load(MODEL_DIR / "xgboost_model.pkl")
        scaler = joblib.load(MODEL_DIR / "scaler.pkl")
        with open(MODEL_DIR / "metrics.json", "r", encoding="utf-8") as f:
            metrics_data = json.load(f)
        iqr_bounds = metrics_data.get("iqr_clip_bounds")
    except FileNotFoundError as exc:
        raise RuntimeError(
            "Model dosyalari bulunamadi. "
            "npm run train-models ile server/models dosyalarini uretin."
        ) from exc


def build_feature_row(payload: PredictionRequest) -> np.ndarray:
    fev1 = float(payload.fev1)
    fvc = float(payload.fvc)
    ratio = fev1 / fvc if fvc > 0 else 0.0
    return np.array(
        [
            [
                fev1,
                fvc,
                ratio,
                float(payload.pef),
                float(payload.fef),
                float(payload.sigara),
                float(payload.sigara_dur),
                float(payload.baslama),
                float(payload.yas),
                float(payload.cinsiyet),
            ]
        ],
        dtype=float,
    )


def apply_iqr_single(x_row: np.ndarray, bounds: dict) -> np.ndarray:
    out = x_row.copy().reshape(1, -1)
    col_map = {"FEV1": 0, "FVC": 1, "PEF": 3, "FEF2575": 4}
    for key, idx in col_map.items():
        if key in bounds:
            lo, hi = bounds[key]
            out[0, idx] = np.clip(out[0, idx], lo, hi)
    if out.shape[1] >= 3 and out[0, 1] > 0:
        out[0, 2] = out[0, 0] / out[0, 1]
    return out


@app.on_event("startup")
def startup_event() -> None:
    load_models()


@app.get("/health")
def health() -> dict:
    rf_path = MODEL_DIR / "random_forest_model.pkl"
    xgb_path = MODEL_DIR / "xgboost_model.pkl"
    metrics_path = MODEL_DIR / "metrics.json"
    return {
        "ok": True,
        "service": "model-service",
        "demo": False,
        "inference": "joblib_pkl",
        "decision_rule": "argmax_predict_proba",
        "data_source": "NHANES 2007-2011 (CDC)",
        "models": {
            "rf": rf_path.exists(),
            "xgb": xgb_path.exists(),
            "metrics": metrics_path.exists(),
        },
    }


@app.get("/metrics")
def metrics() -> dict:
    """Her istekte diskten oku (train-models sonrasi restart gerekmez)."""
    metrics_path = MODEL_DIR / "metrics.json"
    if not metrics_path.exists():
        raise HTTPException(status_code=500, detail="metrics dosyasi bulunamadi.")
    with open(metrics_path, "r", encoding="utf-8") as f:
        return json.load(f)


@app.post("/predict")
def predict(payload: PredictionRequest) -> dict:
    if payload.fvc <= 0:
        raise HTTPException(status_code=400, detail="fvc sifirdan buyuk olmali.")

    validate_payload(payload)

    x = build_feature_row(payload)
    if iqr_bounds:
        x = apply_iqr_single(x, iqr_bounds)

    model_key = payload.model

    if model_key == "rf":
        classes = [int(c) for c in getattr(rf_model, "classes_", [0, 1, 2])]
        prob_raw = rf_model.predict_proba(x)[0]
    else:
        x_scaled = scaler.transform(x)
        classes = [int(c) for c in getattr(xgb_model, "classes_", [0, 1, 2])]
        prob_raw = xgb_model.predict_proba(x_scaled)[0]

    index_by_class = {cls: i for i, cls in enumerate(classes)}
    ordered_prob = [0.0, 0.0, 0.0]
    for cls in (0, 1, 2):
        i = index_by_class.get(cls)
        ordered_prob[cls] = float(prob_raw[i]) if i is not None else 0.0

    pred_idx = int(np.argmax(ordered_prob))

    return {
        "tahmin": pred_idx,
        "olasilik": ordered_prob,
        "classes": [0, 1, 2],
        "meta": {
            "demo": False,
            "model": model_key,
            "inference": "joblib_pkl",
            "decision_rule": "argmax_predict_proba",
            "data_source": "NHANES 2007-2011",
            "target": "hybrid_clinical_gold",
        },
    }
