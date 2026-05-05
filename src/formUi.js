/** Web + mobil ortak form ipuclari, araliklar ve FEV1/FVC oran bolgesi */

/** Formda genis aralik; sunucuda egitim IQR sinirlarina kirpilir */
export const INPUT_LIMITS = {
  fev1: { min: 500, max: 10000, label: "FEV1" },
  fvc: { min: 500, max: 12000, label: "FVC" },
  pef: { min: 500, max: 20000, label: "PEF" },
  fef: { min: 200, max: 10000, label: "FEF2575" },
  ratio: { min: 0.3, max: 1.0 },
  yas: { min: 1, max: 120 },
  baslama: { min: 0, max: 120 },
};

export const fieldHints = {
  fev1: {
    title: "FEV1",
    desc: "1. saniyedeki zorlu ekspirasyon hacmi (mL). Obstruktif hastalikta duser.",
    example: "Ornek: 500–10000 mL; model ~657–5510 bandina kirpar",
  },
  fvc: {
    title: "FVC",
    desc: "Zorlu vital kapasite (mL). FEV1 ile birlikte degerlendirilir.",
    example: "Ornek: 500–12000 mL; FEV1 genelde FVC'den kucuk veya esit",
  },
  pef: {
    title: "PEF",
    desc: "Pik ekspirasyon debisi (mL/s). Hava akiminin en yuksek hizi.",
    example: "Ornek: 500–20000 mL/s",
  },
  fef: {
    title: "FEF25-75",
    desc: "Ekspirasyonun %25–75 araligindaki orta akim hizi (mL/s).",
    example: "Ornek: 200–10000 mL/s",
  },
  yas: {
    title: "Yas",
    desc: "Kisinin yasi (yil). Modelde demografik ozellik olarak kullanilir.",
    example: "Ornek: 18–80",
  },
  baslama: {
    title: "Baslama yasi",
    desc: "Sigaraya baslama yasi; hic icmediyse 0 birakin.",
    example: "Ornek: 0 (icmedi) veya 16–25",
  },
};

export function validateForm(form) {
  const fieldErrors = {};
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);

  const checkRange = (key) => {
    const { min, max, label } = INPUT_LIMITS[key];
    if (!isNum(form[key])) {
      fieldErrors[key] = `${label} sayi olmali.`;
      return;
    }
    if (form[key] < min || form[key] > max) {
      fieldErrors[key] = `${label} ${min}–${max} araliginda olmali.`;
    }
  };

  checkRange("fev1");
  checkRange("fvc");
  checkRange("pef");
  checkRange("fef");

  if (!isNum(form.yas)) fieldErrors.yas = "Yas sayi olmali.";
  else if (form.yas < INPUT_LIMITS.yas.min || form.yas > INPUT_LIMITS.yas.max) {
    fieldErrors.yas = `Yas ${INPUT_LIMITS.yas.min}–${INPUT_LIMITS.yas.max} araliginda olmali.`;
  }

  if (!isNum(form.baslama)) fieldErrors.baslama = "Baslama yasi sayi olmali.";
  else if (form.baslama < INPUT_LIMITS.baslama.min || form.baslama > INPUT_LIMITS.baslama.max) {
    fieldErrors.baslama = `Baslama yasi ${INPUT_LIMITS.baslama.min}–${INPUT_LIMITS.baslama.max} araliginda olmali.`;
  }

  if (isNum(form.yas) && isNum(form.baslama) && form.baslama > form.yas) {
    fieldErrors.baslama = "Baslama yasi yastan buyuk olamaz.";
  }

  if (isNum(form.fev1) && isNum(form.fvc) && form.fev1 > form.fvc) {
    fieldErrors.fev1 = "FEV1, FVC'den buyuk olamaz.";
  }

  const ratio = form.fvc ? form.fev1 / form.fvc : 0;
  if (isNum(form.fev1) && isNum(form.fvc) && !fieldErrors.fev1 && !fieldErrors.fvc) {
    if (ratio < INPUT_LIMITS.ratio.min || ratio > INPUT_LIMITS.ratio.max) {
      fieldErrors.fev1 = `FEV1/FVC orani ${INPUT_LIMITS.ratio.min}–${INPUT_LIMITS.ratio.max} olmali (su an ${ratio.toFixed(2)}).`;
    }
  }

  return { ok: Object.keys(fieldErrors).length === 0, fieldErrors };
}

export function getRatioZone(ratio) {
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return {
      color: "#9ca3af",
      trackBg: "#f3f4f6",
      label: "Gecerli FEV1 ve FVC girin",
      fillPercent: 0,
    };
  }
  if (ratio >= 0.7) {
    return {
      color: "#16a34a",
      trackBg: "#dcfce7",
      label: "Normal bolge (>= 0.70)",
      fillPercent: Math.min(100, ratio * 100),
    };
  }
  if (ratio >= 0.6) {
    return {
      color: "#ea580c",
      trackBg: "#ffedd5",
      label: "Orta (0.60 – 0.70)",
      fillPercent: Math.min(100, ratio * 100),
    };
  }
  return {
    color: "#dc2626",
    trackBg: "#fee2e2",
    label: "Dusuk (< 0.60) — obstruktif patern",
    fillPercent: Math.min(100, ratio * 100),
  };
}
