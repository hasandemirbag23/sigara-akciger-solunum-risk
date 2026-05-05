"""Egitim hattinda sizinti / overfitting kontrolu."""
from pathlib import Path

import joblib
import numpy as np
from sklearn.metrics import accuracy_score, balanced_accuracy_score
from sklearn.model_selection import cross_val_score, train_test_split

from train_from_pdf import FEATURE_COLUMNS, hazirla, indir_ve_birlestir, oran_tabanli_sinif

MODEL_DIR = Path(__file__).resolve().parent / "models"


def main():
    print("=== NHANES VERI ===")
    ham = indir_ve_birlestir()
    X, y = hazirla(ham)
    oran = X["FEV1"] / X["FVC"]
    y_oran = oran.apply(oran_tabanli_sinif)

    print("Sinif (klinik):", y.value_counts().sort_index().to_dict())
    agree = (y == y_oran).mean()
    print(f"Klinik vs oran-kurali uyumu: {agree:.1%} (dusuk olmali, ~85+ sizintili)")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    if (MODEL_DIR / "random_forest_model.pkl").exists():
        rf = joblib.load(MODEL_DIR / "random_forest_model.pkl")
        xgb = joblib.load(MODEL_DIR / "xgboost_model.pkl")
        sc = joblib.load(MODEL_DIR / "scaler.pkl")
        print("\n=== OVERFITTING ===")
        for name, pt, pte in [
            ("RF", rf.predict(X_train), rf.predict(X_test)),
            ("XGB", xgb.predict(sc.transform(X_train)), xgb.predict(sc.transform(X_test))),
        ]:
            print(
                f"{name}: train={accuracy_score(y_train, pt):.3f} "
                f"test={accuracy_score(y_test, pte):.3f} "
                f"bal_test={balanced_accuracy_score(y_test, pte):.3f}"
            )

    from sklearn.ensemble import RandomForestClassifier

    cv = cross_val_score(
        RandomForestClassifier(
            n_estimators=200, max_depth=12, class_weight="balanced", random_state=42
        ),
        X,
        y,
        cv=5,
        scoring="balanced_accuracy",
        n_jobs=-1,
    )
    print(f"\nCV balanced accuracy: {cv.mean():.3f} +/- {cv.std():.3f}")

    import json

    mpath = MODEL_DIR / "metrics.json"
    if mpath.exists():
        m = json.loads(mpath.read_text(encoding="utf-8"))
        checks = m.get("data_leakage_checks", {})
        print("\n=== METRIK DOSYASI ===")
        print("Sizinti kontrolleri:", checks)
        print("Oran/klinik uyum (test):", m.get("oran_rule_vs_clinical_agreement"))


if __name__ == "__main__":
    main()
