import json
import urllib.request
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, label_binarize
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier

BASE_URL = "https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public"
DONEMLER = [("2007", "E"), ("2009", "F"), ("2011", "G")]

OUT_DIR = Path(__file__).resolve().parent / "models"
OUT_DIR.mkdir(parents=True, exist_ok=True)

RATIO_COLUMN = "fev1_fvc_oran"
INPUT_COLUMNS = [
    "FEV1",
    "FVC",
    "PEF",
    "FEF2575",
    "sigara_100_mus",
    "sigara_durumu",
    "sigara_baslama_yasi",
    "yas",
    "cinsiyet",
]
FEATURE_COLUMNS = [
    "FEV1",
    "FVC",
    RATIO_COLUMN,
    "PEF",
    "FEF2575",
    "sigara_100_mus",
    "sigara_durumu",
    "sigara_baslama_yasi",
    "yas",
    "cinsiyet",
]

SPIRO_CLIP_COLS = ["FEV1", "FVC", "PEF", "FEF2575"]
CLASS_LABELS = ["Dusuk Risk", "Orta Risk", "Yuksek Risk"]


def indir_ve_birlestir():
    tum = []
    for yil, harf in DONEMLER:
        dosyalar = {}
        for ad, kod in [("spx", "SPX"), ("smq", "SMQ"), ("mcq", "MCQ"), ("demo", "DEMO")]:
            url = f"{BASE_URL}/{yil}/DataFiles/{kod}_{harf}.xpt"
            lokal = f"/tmp/{kod}_{harf}.xpt"
            urllib.request.urlretrieve(url, lokal)
            dosyalar[ad] = pd.read_sas(lokal, format="xport")

        df = (
            dosyalar["spx"]
            .merge(dosyalar["smq"], on="SEQN", how="inner")
            .merge(dosyalar["mcq"], on="SEQN", how="inner")
            .merge(dosyalar["demo"], on="SEQN", how="inner")
        )
        tum.append(df)
    return pd.concat(tum, ignore_index=True)


def oran_tabanli_sinif(oran: float) -> int:
    if oran >= 0.70:
        return 0
    if oran >= 0.60:
        return 1
    return 2


def hedef_hibrit(df: pd.DataFrame) -> pd.Series:
    """
    Risk sinifi: once NHANES klinik tanisi; tanisizlarda GOLD FEV1/FVC esikleri.
    Spirometri uygulamasinda standart yaklasim (tanı + obstruktif patern).
    """
    oran = df["FEV1"] / df["FVC"]
    hedef = pd.Series(0, index=df.index, dtype=int)
    tanisiz = (df["astim"] != 1) & (df["koah"] != 1) & (df["amfizem"] != 1)
    hedef[tanisiz & (oran < 0.60)] = 2
    hedef[tanisiz & (oran >= 0.60) & (oran < 0.70)] = 1
    hedef[(df["astim"] == 1) & (df["koah"] != 1) & (df["amfizem"] != 1)] = 1
    hedef[(df["koah"] == 1) | (df["amfizem"] == 1)] = 2
    return hedef


def iqr_bounds(x_train: pd.DataFrame, columns: list[str]) -> dict[str, tuple[float, float]]:
    bounds = {}
    for col in columns:
        q1 = x_train[col].quantile(0.25)
        q3 = x_train[col].quantile(0.75)
        iqr = q3 - q1
        bounds[col] = (float(q1 - 1.5 * iqr), float(q3 + 1.5 * iqr))
    return bounds


def apply_iqr_clip(x: pd.DataFrame, bounds: dict[str, tuple[float, float]]) -> pd.DataFrame:
    out = x.copy()
    for col, (alt, ust) in bounds.items():
        out[col] = out[col].clip(lower=alt, upper=ust)
    return out


def append_fev1_fvc_ratio(x: pd.DataFrame) -> pd.DataFrame:
    """IQR sonrasi FEV1/FVC oranini ekler (etiket kurallariyla uyumlu)."""
    out = x.copy()
    out[RATIO_COLUMN] = out["FEV1"] / out["FVC"].replace(0, np.nan)
    out[RATIO_COLUMN] = out[RATIO_COLUMN].replace([np.inf, -np.inf], np.nan).fillna(0)
    return out[FEATURE_COLUMNS]


def smote_safe(x, y, random_state=42):
    counts = y.value_counts()
    k = int(min(5, counts.min() - 1))
    if k < 1 or len(counts) < 2:
        return x, y
    smote = SMOTE(random_state=random_state, k_neighbors=k)
    x_res, y_res = smote.fit_resample(x, y)
    if isinstance(x, pd.DataFrame):
        return pd.DataFrame(x_res, columns=x.columns), pd.Series(y_res)
    return x_res, y_res


def hazirla(ham):
    secilen = ham[
        [
            "SEQN",
            "SPXNFEV1",
            "SPXNFVC",
            "SPXNPEF",
            "SPXNF257",
            "SPXNQFV1",
            "SMQ020",
            "SMQ040",
            "SMD030",
            "SMD641",
            "SMD650",
            "MCQ010",
            "MCQ160G",
            "MCQ160K",
            "RIDAGEYR",
            "RIAGENDR",
        ]
    ].copy()

    secilen.columns = [
        "id",
        "FEV1",
        "FVC",
        "PEF",
        "FEF2575",
        "FEV1_kalite",
        "sigara_100_mus",
        "sigara_durumu",
        "sigara_baslama_yasi",
        "son30gun_sigara",
        "gunluk_sigara",
        "astim",
        "amfizem",
        "koah",
        "yas",
        "cinsiyet",
    ]

    df = secilen.copy()
    df.replace({7.0: np.nan, 9.0: np.nan}, inplace=True)
    df.dropna(subset=["FEV1", "FVC"], inplace=True)
    df.drop(columns=["FEV1_kalite", "son30gun_sigara", "gunluk_sigara"], inplace=True)

    for kol in ["sigara_100_mus", "astim", "amfizem", "koah"]:
        df[kol] = df[kol].fillna(2.0)

    df["sigara_baslama_yasi"] = df["sigara_baslama_yasi"].fillna(0.0)
    df["sigara_durumu"] = df["sigara_durumu"].fillna(3.0)

    df = df[~(df["sigara_baslama_yasi"] > df["yas"])]
    df = df[df["FEV1"] >= 500]

    df["cinsiyet"] = df["cinsiyet"].map({1.0: 0, 2.0: 1}).fillna(0).astype(int)
    df["sigara_100_mus"] = (
        df["sigara_100_mus"].map({1.0: 1, 2.0: 0}).fillna(0).astype(int)
    )
    df["sigara_durumu"] = df["sigara_durumu"].replace({4.0: 3.0}).fillna(3.0)

    df["hedef"] = hedef_hibrit(df)

    X = df[INPUT_COLUMNS].copy().fillna(0)
    y = df["hedef"].copy()
    return X, y


def base_feature_importances(model, columns):
    values = getattr(model, "feature_importances_", None)
    if values is None:
        return []
    return [
        {"label": col, "value": float(val)}
        for col, val in zip(columns, values.tolist())
    ]


def egit_kaydet(X, y):
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    clip_bounds = iqr_bounds(X_train, SPIRO_CLIP_COLS)
    X_train = apply_iqr_clip(X_train, clip_bounds)
    X_test = apply_iqr_clip(X_test, clip_bounds)
    X_train = append_fev1_fvc_ratio(X_train)
    X_test = append_fev1_fvc_ratio(X_test)

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    X_train_xgb_sm, y_train_xgb_sm = smote_safe(X_train_scaled, y_train)
    X_train_rf_sm, y_train_rf_sm = smote_safe(X_train, y_train)
    w_rf = compute_sample_weight(class_weight="balanced", y=y_train_rf_sm)
    w_xgb = compute_sample_weight(class_weight="balanced", y=y_train_xgb_sm)

    rf_base = RandomForestClassifier(
        n_estimators=400,
        max_depth=12,
        min_samples_leaf=4,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1,
    )
    rf_base.fit(X_train_rf_sm, y_train_rf_sm, sample_weight=w_rf)
    rf_model = rf_base

    xgb_base = XGBClassifier(
        n_estimators=400,
        max_depth=5,
        learning_rate=0.05,
        min_child_weight=3,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        eval_metric="mlogloss",
        verbosity=0,
    )
    xgb_base.fit(X_train_xgb_sm, y_train_xgb_sm, sample_weight=w_xgb)
    xgb_model = xgb_base

    y_pred_rf = rf_model.predict(X_test)
    y_pred_xgb = xgb_model.predict(X_test_scaled)
    rf_prob = rf_model.predict_proba(X_test)
    xgb_prob = xgb_model.predict_proba(X_test_scaled)

    y_train_pred_rf = rf_model.predict(X_train)
    y_train_pred_xgb = xgb_model.predict(X_train_scaled)

    y_test_bin = label_binarize(y_test, classes=[0, 1, 2])
    roc_rf = roc_auc_score(y_test_bin, rf_prob, average=None, multi_class="ovr")
    roc_xgb = roc_auc_score(y_test_bin, xgb_prob, average=None, multi_class="ovr")

    oran_test = X_test["FEV1"] / X_test["FVC"]
    oran_rule_agreement = float(
        np.mean([oran_tabanli_sinif(r) == t for r, t in zip(oran_test, y_test)])
    )

    def model_metrics(y_true, y_pred, y_train_true, y_train_pred):
        return {
            "accuracy": float(accuracy_score(y_true, y_pred)),
            "balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
            "macro_f1": float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
            "f1_by_class": [
                float(v) for v in f1_score(y_true, y_pred, average=None, zero_division=0)
            ],
            "train_accuracy": float(accuracy_score(y_train_true, y_train_pred)),
            "train_test_accuracy_gap": float(
                accuracy_score(y_train_true, y_train_pred)
                - accuracy_score(y_true, y_pred)
            ),
        }

    metrics = {
        "test_size": int(len(y_test)),
        "target_definition": (
            "Hibrit risk: Yuksek=KOAH/amfizem veya tanisiz FEV1/FVC<0.60; "
            "Orta=astim veya tanisiz 0.60-0.70; Dusuk=diger. GOLD + NHANES tanisi."
        ),
        "majority_baseline_accuracy": float((y_test == 0).mean()),
        "class_distribution_test": {
            CLASS_LABELS[i]: int((y_test == i).sum()) for i in range(3)
        },
        "oran_rule_vs_clinical_agreement": oran_rule_agreement,
        "data_leakage_checks": {
            "target_uses_clinical_mcq": True,
            "target_uses_gold_ratio_for_undiagnosed": True,
            "iqr_clip_fit_on_train_only": True,
            "smote_on_train_only": True,
        },
        "decision_rule": "argmax_predict_proba",
        "features": FEATURE_COLUMNS,
        "models": {
            "rf": {
                "label": "Random Forest",
                **model_metrics(y_test, y_pred_rf, y_train, y_train_pred_rf),
            },
            "xgb": {
                "label": "XGBoost + SMOTE",
                **model_metrics(y_test, y_pred_xgb, y_train, y_train_pred_xgb),
            },
        },
        "roc_auc": {
            "labels": CLASS_LABELS,
            "rf": [float(v) for v in roc_rf.tolist()],
            "xgb": [float(v) for v in roc_xgb.tolist()],
        },
        "confusion_matrix": {
            "labels": CLASS_LABELS,
            "rf": confusion_matrix(y_test, y_pred_rf).tolist(),
            "xgb": confusion_matrix(y_test, y_pred_xgb).tolist(),
        },
        "feature_importance": base_feature_importances(rf_model, FEATURE_COLUMNS),
        "iqr_clip_bounds": {k: list(v) for k, v in clip_bounds.items()},
    }

    joblib.dump(rf_model, OUT_DIR / "random_forest_model.pkl")
    joblib.dump(xgb_model, OUT_DIR / "xgboost_model.pkl")
    joblib.dump(scaler, OUT_DIR / "scaler.pkl")
    with open(OUT_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=True, indent=2)


if __name__ == "__main__":
    ham = indir_ve_birlestir()
    X, y = hazirla(ham)
    print("Sinif dagilimi (tum veri):")
    print(y.value_counts().sort_index())
    egit_kaydet(X, y)
    print("Model dosyalari hazir: server/models/")
