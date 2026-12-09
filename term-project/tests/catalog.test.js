import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, applyTrade, isValidState, loadSaved } from "../src/investment.js";
import { mergeQuotes } from "../src/realQuotes.js";
import { stateForStorage, switchAccount } from "../src/catalog.js";
import { createUsApi, parseUsClose, parseUsSearch } from "../server/twelve.js";

test("메모만 작성한 자동 검색 종목도 저장·복원하고 무관한 전체 목록은 제외", () => {
  const stock = { id: "us-MSFT", ticker: "MSFT", name: "Microsoft", market: "해외", tags: ["NASDAQ"], exchange: "NASDAQ" };
  const now = new Date().toISOString();
  const state = mergeQuotes(createInitialState("real"), { partial: true, catalog: [stock], quotes: { [stock.id]: { price: 400, previousClose: 390, fetchedAt: now, priceDate: now.slice(0, 10), provider: "twelvedata" } } });
  assert.equal(stateForStorage(state).catalog.length, 0);
  const saved = stateForStorage(state, [stock.id]);
  assert.equal(saved.catalog[0].ticker, "MSFT");
  assert.equal(saved.quotes[stock.id], 400);
  const restored = loadSaved({ getItem: () => JSON.stringify(saved) }, "real");
  assert.equal(restored.notice, "");
  assert.equal(restored.state.catalog[0].id, stock.id);
});

test("자동 수집 종목 매수·저장·복원·매도 및 계좌 전환", () => {
  const stock = { id: "kr-035720", ticker: "035720", name: "카카오", market: "국내", tags: [] };
  const now = new Date().toISOString();
  let state = mergeQuotes(createInitialState("real"), { catalog: [stock], quotes: { [stock.id]: { price: 50000, previousClose: 49000, fetchedAt: now, priceDate: now.slice(0, 10), provider: "fsc" } }, checkedAt: now });
  state.favorites.push(stock.id);
  state = applyTrade(state, stock.id, "buy", 2).state;
  const saved = stateForStorage(state);
  assert.equal(isValidState(saved), true);
  const restored = loadSaved({ getItem: () => JSON.stringify(saved) }, "real");
  assert.equal(restored.notice, "");
  assert.equal(restored.state.holdings[stock.id].quantity, 2);
  assert.equal(isValidState(switchAccount(state, createInitialState())), true);
  state = applyTrade(state, stock.id, "sell", 2).state;
  assert.equal(state.cash, 10000000);
  assert.equal(isValidState(stateForStorage(state)), true);
});

test("미국 검색에서 비미국·비USD·ETF 제외 및 기존 티커 ID 보존", () => {
  const row = { symbol: "AAPL", instrument_name: "Apple", country: "United States", currency: "USD", instrument_type: "Common Stock", exchange: "NASDAQ" };
  const result = parseUsSearch({ data: [row, { ...row, symbol: "MSFT" }, { ...row, country: "Canada" }, { ...row, instrument_type: "ETF" }, { ...row, exchange: "IEX" }, { ...row, symbol: "MSFT", exchange: "IEX" }] });
  assert.deepEqual(result.map((stock) => stock.id), ["apple", "us-MSFT"]);
  assert.deepEqual(result.map((stock) => stock.exchange), ["NASDAQ", "NASDAQ"]);
});

test("미국 일봉은 뉴욕 당일을 제외하고 완료된 두 날짜로 계산", () => {
  const quote = parseUsClose({ status: "ok", meta: { symbol: "MSFT", currency: "USD" }, values: [
    { datetime: "2026-11-25", close: "500" }, { datetime: "2026-11-24", close: "490" }, { datetime: "2026-11-23", close: "480" },
  ] }, "MSFT", Date.parse("2026-11-25T18:00:00Z"));
  assert.equal(quote.price, 490);
  assert.equal(quote.previousClose, 480);
  assert.equal(quote.provider, "twelvedata");
});

test("미국 키 누락 안내, 캐시 중복 호출 방지 및 오류에서 키 제거", async () => {
  await assert.rejects(createUsApi("").search("MSFT"), /API 키/);
  let count = 0;
  const api = createUsApi("private-key", async (url) => {
    count++;
    assert.equal(url.origin, "https://api.twelvedata.com");
    return { ok: true, json: async () => ({ data: [] }) };
  });
  await api.search("MSFT"); await api.search("MSFT");
  assert.equal(count, 1);
  await assert.rejects(createUsApi("private-key", async () => { throw new Error("private-key"); }).search("MSFT"), (error) => !error.message.includes("private-key"));
});

test("한 글자 미국 티커를 허용하고 공백 검색은 호출하지 않음", async () => {
  const symbols = [];
  const api = createUsApi("test-only", async (url) => {
    symbols.push(url.searchParams.get("symbol"));
    return { ok: true, json: async () => ({ data: [] }) };
  });
  await api.search(" T ");
  await assert.rejects(api.search("   "), /1~80/);
  await assert.rejects(api.search("A".repeat(81)), /1~80/);
  assert.deepEqual(symbols, ["T"]);
});

test("국내 전체 시세 갱신 중 미국 공식 종가와 메모 종목 정보 유지", () => {
  const stock = { id: "us-MSFT", ticker: "MSFT", name: "Microsoft", market: "해외", tags: ["NASDAQ"], exchange: "NASDAQ" };
  const now = new Date().toISOString();
  const quote = { price: 400, previousClose: 390, fetchedAt: now, priceDate: now.slice(0, 10), provider: "twelvedata" };
  let state = mergeQuotes(createInitialState("real"), { partial: true, catalog: [stock], quotes: { [stock.id]: quote } });
  state = mergeQuotes(state, { checkedAt: now, quotes: {} });
  assert.equal(state.quotes[stock.id], 400);
  assert.equal(state.quoteInfo[stock.id].error, null);
  assert.equal(stateForStorage(state, [stock.id]).catalog[0].id, stock.id);
});
