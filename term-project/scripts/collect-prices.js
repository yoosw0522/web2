import { mkdir, writeFile, rename } from "node:fs/promises";
import { loadEnv } from "vite";
import { collectSnapshot } from "../server/fsc.js";

try {
  const env = loadEnv("production", process.cwd(), "DATA_GO_KR_");
  const payload = await collectSnapshot({ apiKey: env.DATA_GO_KR_SERVICE_KEY });
  await mkdir("public", { recursive: true });
  await writeFile(
    "public/prices.json.tmp",
    JSON.stringify(payload, null, 2) + "\n",
    "utf8",
  );
  await rename("public/prices.json.tmp", "public/prices.json");
  console.log(
    `국내 ${payload.catalog.length}종목 종가 파일 생성 완료 · 인증키는 저장하지 않았습니다.`,
  );
} catch {
  console.error(
    "종가 파일을 생성하지 못했습니다. 인증키·승인 상태·네트워크를 확인해 주세요. 기존 파일은 유지됩니다.",
  );
  process.exitCode = 1;
}
