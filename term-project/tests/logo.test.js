import test from "node:test";
import assert from "node:assert/strict";
import { stockLogoUrl, DEFAULT_STOCK_LOGO } from "../src/stockLogo.js";

test("자동 로고는 국내 시장과 미국 티커를 구분하고 기존 파일을 우선 사용", () => {
  assert.equal(stockLogoUrl({ ticker: "MSFT", market: "해외" }), "https://financialmodelingprep.com/image-stock/MSFT.png");
  assert.equal(stockLogoUrl({ ticker: "035720", market: "국내", tags: ["KOSPI"] }), "https://financialmodelingprep.com/image-stock/035720.KS.png");
  assert.equal(stockLogoUrl({ ticker: "247540", market: "국내", tags: ["KOSDAQ"] }), "https://financialmodelingprep.com/image-stock/247540.KQ.png");
  assert.equal(stockLogoUrl({ ticker: "005930", market: "국내", logo: "images/logos/samsung.png" }), "images/logos/samsung.png");
});

test("알 수 없는 시장·잘못된 코드·외부 URL은 기본 아이콘으로 대체", () => {
  for (const stock of [
    { ticker: "123456", market: "국내", tags: ["KONEX"] },
    { ticker: "../fake", market: "해외" },
    { ticker: "SPACEX", market: "해외" },
    { ticker: "", market: "해외", logo: "https://unknown.example/logo.png" },
  ]) assert.equal(stockLogoUrl(stock), DEFAULT_STOCK_LOGO);
});
