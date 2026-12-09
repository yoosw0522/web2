import { defineConfig, loadEnv } from "vite";
import { quotesPlugin } from "./server/quotes.js";
import { usPlugin } from "./server/twelve.js";

export default defineConfig(({ mode }) => {
  // 인증키는 서버 설정에서만 읽는다. 클라이언트 define/env에 넣지 않는다.
  const env = loadEnv(mode, process.cwd(), ["DATA_GO_KR_", "TWELVE_DATA_"]);
  return {
    base: "./",
    plugins: mode === "pages" ? [] : [quotesPlugin(env.DATA_GO_KR_SERVICE_KEY), usPlugin(env.TWELVE_DATA_API_KEY)],
  };
});
