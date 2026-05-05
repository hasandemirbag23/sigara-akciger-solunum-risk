from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import random

import joblib
import numpy as np


MODEL_DIR = Path(__file__).resolve().parent / "models"

# model_service / train_from_pdf ile ayni sira
FEATURE_KEYS = [
    "fev1",
    "fvc",
    "fev1_fvc_oran",
    "pef",
    "fef",
    "sigara",
    "sigara_dur",
    "baslama",
    "yas",
    "cinsiyet",
]


@dataclass(frozen=True)
class Sample:
    fev1: float
    fvc: float
    pef: float
    fef: float
    sigara: int
    sigara_dur: int
    baslama: float
    yas: float
    cinsiyet: int

    @property
    def ratio(self) -> float:
        return float(self.fev1 / self.fvc) if self.fvc else 0.0

    def as_row(self) -> np.ndarray:
        ratio = self.fev1 / self.fvc if self.fvc else 0.0
        return np.array(
            [
                [
                    self.fev1,
                    self.fvc,
                    ratio,
                    self.pef,
                    self.fef,
                    self.sigara,
                    self.sigara_dur,
                    self.baslama,
                    self.yas,
                    self.cinsiyet,
                ]
            ],
            dtype=float,
        )


def main() -> None:
    rf = joblib.load(MODEL_DIR / "random_forest_model.pkl")
    xgb = joblib.load(MODEL_DIR / "xgboost_model.pkl")
    scaler = joblib.load(MODEL_DIR / "scaler.pkl")

    print("rf classes_:", getattr(rf, "classes_", None))
    print("xgb classes_:", getattr(xgb, "classes_", None))

    # Sinirda ornekler: oran ~ 0.57-0.73 (0.60 / 0.70 esiklerine yakin)
    # FVC 2500-6500 araliginda, FEV1 = ratio * FVC
    random.seed(42)
    np.random.seed(42)

    samples: list[Sample] = []
    for _ in range(200):
        fvc = random.uniform(2500, 6500)
        ratio = random.uniform(0.57, 0.73)
        fev1 = max(500.0, ratio * fvc)

        # digerleri makul aralikta
        pef = random.uniform(2500, 9000)
        fef = random.uniform(800, 4500)
        yas = random.uniform(18, 85)
        cinsiyet = random.choice([0, 1])
        sigara = random.choice([0, 1])
        sigara_dur = random.choice([1, 2, 3, 4])
        baslama = 0.0 if sigara == 0 else random.uniform(15, min(60, yas))

        samples.append(
            Sample(
                fev1=fev1,
                fvc=fvc,
                pef=pef,
                fef=fef,
                sigara=sigara,
                sigara_dur=sigara_dur,
                baslama=baslama,
                yas=yas,
                cinsiyet=cinsiyet,
            )
        )

    disagree = 0
    near_threshold_disagree = 0
    examples: list[tuple[Sample, int, list[float], int, list[float]]] = []

    for s in samples:
        x = s.as_row()
        rf_pred = int(rf.predict(x)[0])
        rf_prob = [float(v) for v in rf.predict_proba(x)[0].tolist()]

        x_scaled = scaler.transform(x)
        xgb_pred = int(xgb.predict(x_scaled)[0])
        xgb_prob = [float(v) for v in xgb.predict_proba(x_scaled)[0].tolist()]

        if rf_pred != xgb_pred:
            disagree += 1
            if abs(s.ratio - 0.60) <= 0.02 or abs(s.ratio - 0.70) <= 0.02:
                near_threshold_disagree += 1
            if len(examples) < 6:
                examples.append((s, rf_pred, rf_prob, xgb_pred, xgb_prob))

    print()
    print(f"Toplam ornek: {len(samples)}")
    print(f"RF vs XGB sinif farki: {disagree} / {len(samples)}")
    print(
        "Esiklere yakin (0.60/0.70 ±0.02) fark sayisi:",
        near_threshold_disagree,
    )

    if examples:
        print()
        print("Ornek farklar (oran, RF, XGB):")
        for s, rf_pred, rf_prob, xgb_pred, xgb_prob in examples:
            print(
                f"- oran={s.ratio:.3f} | rf={rf_pred} prob={np.round(rf_prob,3).tolist()} "
                f"| xgb={xgb_pred} prob={np.round(xgb_prob,3).tolist()}"
            )


if __name__ == "__main__":
    main()

