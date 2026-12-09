import test from "node:test";
import assert from "node:assert/strict";
import { parseFsc, fetchFscQuotes, collectSnapshot } from "../server/fsc.js";
import {
  createInitialState,
  getChange,
  applyTrade,
} from "../src/investment.js";
import { mergeQuotes, quoteError } from "../src/realQuotes.js";
import { stocks } from "../src/data.js";

const now = Date.parse("2026-11-26T05:00:00Z");
function row(overrides = {}) {
  return {
    srtnCd: "005930",
    basDt: "20261125",
    clpr: "170700",
    vs: "-18700",
    fltRt: "-9.87",
    ...overrides,
  };
}
function body(items) {
  return {
    response: {
      header: { resultCode: "00" },
      body: { items: { item: items } },
    },
  };
}
test("공공 API의 정확한 종목과 최신 기준일 선택, 제공 등락률 유지", () => {
  const quote = parseFsc(
    body([
      row({ basDt: "20261124", clpr: "189400" }),
      row({ srtnCd: "005935", clpr: "999999" }),
      row(),
    ]),
    "005930",
    now,
  );
  assert.equal(quote.price, 170700);
  assert.equal(quote.previousClose, 189400);
  assert.equal(quote.changePercent, -9.87);
  assert.equal(quote.priceDate, "2026-11-25");
  assert.equal(quote.previousDate, "2026-11-24");
  const state = mergeQuotes(createInitialState("real"), {
    quotes: { samsung: quote },
    delivery: "snapshot",
  });
  assert.equal(getChange(state, "samsung"), -9.87);
});
test("단일 응답·앞자리 0과 A 처리, 잘못된 날짜·가격·빈 필드 거절", () => {
  assert.equal(
    parseFsc(body(row({ srtnCd: "A005930" })), "005930", now).price,
    170700,
  );
  for (const invalid of [
    { clpr: "" },
    { vs: null },
    { fltRt: "" },
    { clpr: "0" },
    { basDt: "20260230" },
    { basDt: "20261130" },
    { srtnCd: "999999" },
  ]) {
    assert.throws(() => parseFsc(body(row(invalid)), "005930", now));
  }
  assert.throws(() =>
    parseFsc({ response: { header: { resultCode: "30" } } }, "005930", now),
  );
});
test("인증키는 요청에만 포함, 반환 오류와 종가 파일에 포함하지 않음", async () => {
  const apiKey = "test-secret+value/=";
  const collected = await collectSnapshot({
    apiKey: encodeURIComponent(apiKey),
    now,
    fetchImpl: async (url) => {
      assert.equal(url.origin, "https://apis.data.go.kr");
      assert.equal(url.searchParams.get("serviceKey"), apiKey);
      assert.ok(url.searchParams.get("beginBasDt") || url.searchParams.get("basDt"));
      const payload = body(url.searchParams.has("basDt") ? stocks.filter((stock) => stock.market === "국내").map((stock) => row({ srtnCd: stock.ticker, itmsNm: stock.name })) : row({ itmsNm: "삼성전자" }));
      payload.response.body.totalCount = url.searchParams.has("basDt") ? 10 : 1;
      return { ok: true, json: async () => payload };
    },
  });
  assert.equal(
    Object.values(collected.quotes).filter((quote) => quote.price).length,
    10,
  );
  assert.equal(collected.quotes.apple.unsupported, true);
  assert.equal(JSON.stringify(collected).includes(apiKey), false);
  const errors = await fetchFscQuotes({
    apiKey,
    now,
    fetchImpl: async () => {
      throw new Error(apiKey);
    },
  });
  assert.equal(JSON.stringify(errors).includes(apiKey), false);
  await assert.rejects(
    collectSnapshot({
      apiKey,
      now,
      fetchImpl: async () => ({ ok: false, status: 401 }),
    }),
  );
});
test("종가 파일은 15분 뒤에도 유효하지만 수집 72시간 경과 시 주문 차단", () => {
  const quote = parseFsc(body(row()), "005930", now);
  const state = mergeQuotes(createInitialState("real"), {
    delivery: "snapshot",
    quotes: { samsung: quote },
  });
  assert.equal(quoteError(state, "samsung", now + 3600000), "");
  assert.ok(quoteError(state, "samsung", now + 73 * 3600000));
  const failed = mergeQuotes(state, null);
  assert.equal(failed.quotes.samsung, 170700);
  assert.ok(applyTrade(failed, "samsung", "buy", 1).error);
});
test("Pages 미지원 종목은 저장된 Yahoo 가격을 실제 가격으로 계속 표시하지 않음", () => {
  const state = createInitialState("real");
  state.quotes.apple = 100;
  state.bases.apple = 99;
  state.quoteInfo.apple = { source: "Yahoo Finance", priceDate: "2026-11-25" };
  const merged = mergeQuotes(state, {
    delivery: "snapshot",
    quotes: { apple: { unsupported: true, error: "미지원" } },
  });
  assert.equal(merged.quotes.apple, null);
  assert.equal(merged.quoteInfo.apple.priceDate, undefined);
});
