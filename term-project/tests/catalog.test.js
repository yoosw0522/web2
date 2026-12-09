import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, applyTrade, isValidState, loadSaved } from "../src/investment.js";
import { mergeQuotes } from "../src/realQuotes.js";
import { getStocks, stateForStorage, switchAccount, validCatalog } from "../src/catalog.js";
import { createUsApi, parseUsClose, parseUsSearch, parseUsCatalog } from "../server/twelve.js";
import { matchesStock } from "../src/stockSearch.js";
import { readFileSync } from "node:fs";

test("미국 전체 목록은 보통주만 받고 주 거래소 우선, 한영 검색은 같은 ID", () => {
  const row = { symbol: "AAPL", name: "Apple Inc.", country: "United States", currency: "USD", type: "Common Stock", exchange: "NASDAQ" };
  const list = parseUsCatalog({ data: [{ ...row, exchange: "IEX" }, row, { ...row, type: "ETF" }, { ...row, symbol: "MSFT", name: "Microsoft Corporation" }] });
  assert.equal(list.length, 2);
  assert.equal(list[0].exchange, "NASDAQ");
  for (const query of ["애플", "Apple", "aapl"]) assert.equal(list.filter(stock => matchesStock(stock, query))[0].id, "apple");
  for (const query of ["마이크로 소프트", "Microsoft", "msft"]) assert.equal(list.filter(stock => matchesStock(stock, query))[0].id, "us-MSFT");
  const legacy = getStocks({ catalog: [{ ...list[0], name: "애플" }] }) .find(stock => stock.id === "apple");
  assert.equal(legacy.name, "Apple");
  assert.equal(matchesStock(legacy, "애플"), true);
});

test("실제 미국 전체 목록과 국내 목록을 함께 보관해도 검증·관심 저장 복원 가능", () => {
  const us = JSON.parse(readFileSync(new URL("../public/us-stocks.json", import.meta.url))).catalog;
  const kr = JSON.parse(readFileSync(new URL("../public/prices.json", import.meta.url))).catalog;
  assert.ok(us.length > 1000);
  assert.ok(validCatalog(us));
  let state = mergeQuotes(createInitialState("real"), { partial: true, catalog: [...us, ...kr] });
  assert.ok(validCatalog(state.catalog));
  const msft = us.find(stock => stock.ticker === "MSFT");
  state.favorites = [msft.id];
  const saved = stateForStorage(state);
  assert.ok(saved.catalog.length < 30);
  assert.ok(isValidState(saved));
  const restored = loadSaved({ getItem: () => JSON.stringify(saved) }, "real");
  assert.equal(restored.notice, "");
  assert.equal(matchesStock(getStocks(restored.state).find(stock => stock.id === msft.id), "마이크로소프트"), true);
});

test("전체 목록 중복 요청은 합치고 재호출은 캐시 사용, 인증키는 전송하지 않음", async () => {
  let calls = 0;
  const api = createUsApi("", async url => {
    calls++;
    assert.equal(url.pathname, "/stocks");
    assert.equal(url.searchParams.has("apikey"), false);
    return { ok: true, json: async () => ({ data: [{ symbol: "MSFT", name: "Microsoft", country: "United States", currency: "USD", type: "Common Stock", exchange: "NASDAQ" }] }) };
  });
  await Promise.all([api.catalog(), api.catalog()]);
  await api.catalog();
  assert.equal(calls, 1);
});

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
