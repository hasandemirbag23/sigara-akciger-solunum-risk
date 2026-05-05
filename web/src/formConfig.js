export {
  fieldHints,
  getRatioZone,
  INPUT_LIMITS,
  validateForm as validate,
} from "../../src/formUi.js";

export const initialForm = {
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

export const presets = [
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

export const classMeta = [
  { label: "Dusuk Risk", color: "#2ecc71" },
  { label: "Orta Risk", color: "#f39c12" },
  { label: "Yuksek Risk", color: "#e74c3c" },
];

export function topProbabilityIndex(olasilik) {
  if (!Array.isArray(olasilik) || olasilik.length === 0) return 0;
  return olasilik.reduce(
    (bestIdx, p, i) => (p > olasilik[bestIdx] ? i : bestIdx),
    0
  );
}

