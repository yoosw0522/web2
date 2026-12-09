import { writeFile, rename } from "node:fs/promises";
import { parseUsCatalog } from "../server/twelve.js";

// 공개 참조 목록만 저장한다. API 키와 종가 데이터는 포함하지 않는다.
const response = await fetch("https://api.twelvedata.com/stocks?country=United%20States&type=Common%20Stock", { signal: AbortSignal.timeout(30000) });
if (!response.ok) throw new Error("미국 종목 목록 수집 실패");
const catalog = parseUsCatalog(await response.json());
const target = new URL("../public/us-stocks.json", import.meta.url);
const temp = new URL("../public/us-stocks.json.tmp", import.meta.url);
await writeFile(temp, JSON.stringify({ source: "Twelve Data", collectedAt: new Date().toISOString(), catalog }));
await rename(temp, target);
console.log(`미국 보통주 목록 ${catalog.length}종목 저장 (티커 중복 제거)`);
