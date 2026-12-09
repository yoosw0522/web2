import test from "node:test";
import assert from "node:assert/strict";
import { parseChart } from "../server/quotes.js";
import {
  createInitialState,
  applyTrade,
  getChange,
  isValidState,
  loadSaved,
  STORAGE_KEY,
} from "../src/investment.js";
import {
  mergeQuotes,
  quoteError,
  REAL_STORAGE_KEY,
} from "../src/realQuotes.js";

const seconds = (date) => Date.parse(date) / 1000;
function fixture() {
  return {
    chart: {
      result: [
        {
          meta: {
            symbol: "005930.KS",
            currency: "KRW",
            exchangeTimezoneName: "Asia/Seoul",
            chartPreviousClose: 99999,
            currentTradingPeriod: {
              regular: {
                start: seconds("2026-11-26T00:00:00Z"),
                end: seconds("2026-11-26T06:30:00Z"),
              },
            },
          },
          timestamp: ["2026-11-24", "2026-11-25", "2026-11-26"].map((date) =>
            seconds(date + "T00:00:00Z"),
          ),
          indicators: { quote: [{ close: [189400, 170700, 173300] }] },
        },
      ],
    },
  };
}

test("장중 일봉을 제외하고 직전 두 거래일 종가로 계산", () => {
  const quote = parseChart(
    fixture(),
    "005930.KS",
    Date.parse("2026-11-26T04:00:00Z"),
  );
  assert.equal(quote.price, 170700);
  assert.equal(quote.previousClose, 189400);
  assert.equal(quote.priceDate, "2026-11-25");
  assert.equal(quote.previousDate, "2026-11-24");
});
test("장 마감과 지연 여유시간 경과 후 당일 종가 사용", () => {
  assert.equal(
    parseChart(fixture(), "005930.KS", Date.parse("2026-11-26T06:40:00Z"))
      .priceDate,
    "2026-11-25",
  );
  assert.equal(
    parseChart(fixture(), "005930.KS", Date.parse("2026-11-26T06:51:00Z"))
      .priceDate,
    "2026-11-26",
  );
});
test("휴장일에는 마지막 완료된 가격 유지, 잘못된 응답 거절", () => {
  assert.equal(
    parseChart(fixture(), "005930.KS", Date.parse("2026-11-28T04:00:00Z"))
      .priceDate,
    "2026-11-26",
  );
  const missing = fixture();
  missing.chart.result[0].indicators.quote[0].close = [null, null, 173300];
  assert.throws(() =>
    parseChart(missing, "005930.KS", Date.parse("2026-11-26T04:00:00Z")),
  );
  assert.throws(() => parseChart(fixture(), "AAPL"));
  const wrongCurrency = fixture();
  wrongCurrency.chart.result[0].meta.currency = "USD";
  assert.throws(() => parseChart(wrongCurrency, "005930.KS"));
});

function validPayload() {
  return {
    checkedAt: new Date().toISOString(),
    quotes: {
      samsung: {
        price: 170700,
        previousClose: 189400,
        priceDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
        fetchedAt: new Date().toISOString(),
      },
    },
  };
}
test("실제 모드는 임의 가격 없이 시작하고 성공한 종가만 주문에 사용", () => {
  let state = createInitialState("real");
  assert.equal(state.quotes.samsung, null);
  assert.equal(getChange(state, "samsung"), null);
  assert.ok(applyTrade(state, "samsung", "buy", 1).error);
  state = mergeQuotes(state, validPayload());
  assert.equal(state.quotes.spacex, null);
  const result = applyTrade(state, "samsung", "buy", 2);
  assert.equal(result.error, "");
  assert.equal(result.state.cash, 9658600);
  assert.equal(result.trade.priceDate, state.quoteInfo.samsung.priceDate);
  assert.ok(isValidState(result.state));
});
test("조회 실패 시 마지막 가격은 보존하고 매수·매도 모두 차단", () => {
  let state = mergeQuotes(createInitialState("real"), validPayload());
  state = applyTrade(state, "samsung", "buy", 2).state;
  state = mergeQuotes(state, null);
  assert.equal(state.quotes.samsung, 170700);
  for (const side of ["buy", "sell"]) {
    const rejected = applyTrade(state, "samsung", side, 1);
    assert.ok(rejected.error);
    assert.equal(rejected.state, state);
  }
});
test("오래된 조회값이나 거래일은 주문에 사용하지 않음", () => {
  const state = mergeQuotes(createInitialState("real"), validPayload());
  assert.ok(quoteError(state, "samsung", Date.now() + 16 * 60000));
  state.quoteInfo.samsung.priceDate = "2020-01-01";
  assert.ok(quoteError(state, "samsung"));
});
test("가격 방식별 계좌 분리 및 복원 시 조회 전 주문 차단", () => {
  const practice = applyTrade(createInitialState(), "samsung", "buy", 1).state;
  const real = applyTrade(
    mergeQuotes(createInitialState("real"), validPayload()),
    "samsung",
    "buy",
    2,
  ).state;
  const memory = new Map([
    [STORAGE_KEY, JSON.stringify(practice)],
    [REAL_STORAGE_KEY, JSON.stringify(real)],
  ]);
  const storage = { getItem: (key) => memory.get(key) };
  assert.equal(loadSaved(storage).state.holdings.samsung.quantity, 1);
  const restored = loadSaved(storage, "real").state;
  assert.equal(restored.holdings.samsung.quantity, 2);
  assert.ok(applyTrade(restored, "samsung", "sell", 1).error);
  assert.equal(mergeQuotes(restored, validPayload()).cash, real.cash);
});
