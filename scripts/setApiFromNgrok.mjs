import { writeFileSync } from "node:fs";

async function main() {
  let data;
  try {
    const response = await fetch("http://127.0.0.1:4041/api/tunnels");
    if (!response.ok) {
      throw new Error(`ngrok API hatasi: ${response.status}`);
    }
    data = await response.json();
  } catch (error) {
    console.error(
      "ngrok API'ye baglanilamadi. Once 'npm run api:tunnel' komutunu calistir."
    );
    console.error(String(error));
    process.exit(1);
  }

  const tunnels = Array.isArray(data?.tunnels) ? data.tunnels : [];
  const httpsTunnel =
    tunnels.find((t) => typeof t?.public_url === "string" && t.public_url.startsWith("https://")) ||
    tunnels.find((t) => typeof t?.public_url === "string");

  if (!httpsTunnel?.public_url) {
    console.error("Aktif ngrok tunnel bulunamadi.");
    process.exit(1);
  }

  const url = String(httpsTunnel.public_url).replace(/\/+$/, "");
  writeFileSync(".env", `EXPO_PUBLIC_API_BASE_URL=${url}\n`, "utf8");
  console.log(`.env guncellendi: EXPO_PUBLIC_API_BASE_URL=${url}`);
}

main();
