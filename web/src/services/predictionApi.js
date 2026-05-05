const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL?.trim() || "/api";
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export async function predictRisk(payload) {
  const response = await fetch(`${API_BASE_URL}/tahmin`, {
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

async function apiError(response, fallback) {
  let detail = "";
  try {
    const body = await response.json();
    detail = body.error || body.detail || "";
  } catch {
    /* ignore */
  }
  return new Error(
    detail
      ? `${fallback} (${response.status}): ${detail}`
      : `${fallback} (HTTP ${response.status}). npm run api ve npm run model-api calisiyor mu?`
  );
}

export async function fetchMetrics() {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/metrics`);
  } catch {
    throw new Error(
      `Sunucuya baglanilamadi (${API_BASE_URL}). Once: npm run model-api, npm run api, sonra web:dev.`
    );
  }
  if (!response.ok) {
    throw await apiError(response, "Metrikler alinamadi");
  }
  return response.json();
}
