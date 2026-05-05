const DEFAULT_API_BASE_URL = "http://127.0.0.1:5050";
const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

function networkError(endpoint) {
  return new Error(
    `Ag hatasi (Network request failed).\n` +
      `Adres: ${API_BASE_URL}${endpoint}\n` +
      `1) Mac'te: npm run model-api ve npm run api\n` +
      `2) npm run set-api-url (telefon ve Mac ayni Wi-Fi)\n` +
      `3) Expo'yu yeniden baslatin: npx expo start -c`
  );
}

async function apiFetch(path, options) {
  try {
    return await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw networkError(path);
  }
}

export async function predictRisk(payload) {
  const response = await apiFetch("/tahmin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("API hatasi: tahmin alinamadi.");
  }

  const data = await response.json();

  if (!Array.isArray(data.olasilik) || data.olasilik.length !== 3) {
    throw new Error("API yaniti beklenen formatta degil.");
  }

  return data;
}

export async function fetchHealth() {
  const response = await apiFetch("/health");
  if (!response.ok) {
    throw new Error("API baglantisi kurulamadi.");
  }
  return response.json();
}

export async function fetchMetrics() {
  const response = await apiFetch("/metrics");

  if (!response.ok) {
    throw new Error(
      `Metrikler alinamadi (HTTP ${response.status}). model-api (:8000) calisiyor mu?`
    );
  }

  return response.json();
}
