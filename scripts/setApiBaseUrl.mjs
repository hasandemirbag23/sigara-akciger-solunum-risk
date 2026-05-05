import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

function getIp(iface) {
  try {
    const out = execSync(`ipconfig getifaddr ${iface}`, {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function getAllIps() {
  const ifaces = ["en0", "en1", "bridge0", "awdl0"];
  const ips = ifaces.map(getIp).filter(Boolean);
  return [...new Set(ips)];
}

const candidates = getAllIps();
const ip =
  candidates.find((a) => a.startsWith("172.20.10.")) ||
  candidates.find((a) => a.startsWith("192.168.")) ||
  candidates[0];
if (!ip) {
  console.error(
    "IP bulunamadi. Wi-Fi baglantisini kontrol edin. (en0/en1 icin ipconfig getifaddr)"
  );
  process.exit(1);
}

const url = `http://${ip}:5050`;
const content = `EXPO_PUBLIC_API_BASE_URL=${url}\n`;
writeFileSync(new URL("../.env", import.meta.url), content, "utf8");

console.log(`.env guncellendi: EXPO_PUBLIC_API_BASE_URL=${url}`);
