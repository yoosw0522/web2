import test from "node:test";
import assert from "node:assert/strict";
import { stocks } from "../src/data.js";
import {
  INITIAL_CASH,
  STORAGE_KEY,
  createInitialState,
  applyTrade,
  getTotals,
  resetInvestment,
  advancePrices,
  isValidState,
  loadSaved,
  validateOrder,
} from "../src/investment.js";

function priced(state, id, price) {
  return { ...state, quotes: { ...state.quotes, [id]: price } };
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.00001, `${actual} != ${expected}`);
}

test("다른 가격의 추가 매수 → 부분 매도 → 전량 매도 시 원가와 손익 보존", () => {
  let state = priced(createInitialState(), "samsung", 100);
  state = applyTrade(state, "samsung", "buy", "3").state;
  assert.equal(state.cash, INITIAL_CASH - 300);
  state = applyTrade(
    priced(state, "samsung", 130),
    "samsung",
    "buy",
    "2",
  ).state;
  assert.deepEqual(state.holdings.samsung, { quantity: 5, cost: 560 });
  assert.equal(state.holdings.samsung.cost / 5, 112);
  state = applyTrade(
    priced(state, "samsung", 150),
    "samsung",
    "sell",
    "2",
  ).state;
  assert.deepEqual(state.holdings.samsung, { quantity: 3, cost: 336 });
  assert.equal(state.realized, 76);
  assert.equal(state.cash, INITIAL_CASH - 260);
  assert.equal(getTotals(state).profit, 114);
  assert.equal(getTotals(state).total, INITIAL_CASH + 190);
  state = applyTrade(
    priced(state, "samsung", 90),
    "samsung",
    "sell",
    "3",
  ).state;
  assert.deepEqual(state.holdings, {});
  assert.equal(state.cash, INITIAL_CASH + 10);
  assert.equal(state.realized, 10);
  assert.equal(state.trades.length, 4);
  assert.equal(state.trades[0].price, 90);
  assert.equal(getTotals(state).rate, 0);
  assert.ok(isValidState(state));
});

test("소수 평균 원가를 중간 반올림하지 않고 반복 부분 매도", () => {
  let state = priced(createInitialState(), "samsung", 101);
  state = applyTrade(state, "samsung", "buy", 2).state;
  state = applyTrade(priced(state, "samsung", 100), "samsung", "buy", 1).state;
  state = priced(state, "samsung", 120);
  for (let i = 0; i < 3; i++) {
    state = applyTrade(state, "samsung", "sell", 1).state;
    assert.ok(isValidState(state));
  }
  near(state.realized, 58);
  assert.equal(state.cash, INITIAL_CASH + 58);
});

test("잘못된 주문은 원래 상태와 모든 자산을 보존", () => {
  const state = createInitialState();
  const snapshot = JSON.stringify(state);
  for (const input of [
    "",
    " ",
    "0",
    "-1",
    "1.5",
    "abc",
    "1e2",
    "Infinity",
    "99999999999999999999",
    "99999999",
  ]) {
    const result = applyTrade(state, "samsung", "buy", input);
    assert.ok(result.error, input);
    assert.equal(result.state, state);
  }
  assert.ok(applyTrade(state, "samsung", "sell", 1).error);
  assert.ok(applyTrade(state, "apple", "buy", 1).error);
  assert.ok(applyTrade(state, "missing", "buy", 1).error);
  assert.ok(applyTrade(state, "samsung", "other", 1).error);
  assert.equal(JSON.stringify(state), snapshot);
});

test("주문 시점의 최신 가격으로 재검증하고 최대 수량만 매수", () => {
  let state = priced(createInitialState(), "samsung", 1000000);
  assert.equal(validateOrder(state, "samsung", "buy", 10), "");
  state = priced(state, "samsung", 1000001);
  assert.ok(applyTrade(state, "samsung", "buy", 10).error);
  const result = applyTrade(
    state,
    "samsung",
    "buy",
    Math.floor(state.cash / 1000001),
  );
  assert.equal(result.trade.price, 1000001);
  assert.ok(result.state.cash >= 0);
  assert.ok(result.state.cash < 1000001);
});

test("저장·복원 후 모든 투자 정보와 가격·관심종목·테마 유지", () => {
  let state = applyTrade(createInitialState(), "samsung", "buy", 2).state;
  state = { ...state, favorites: ["samsung", "apple"], theme: "dark" };
  state = advancePrices(state, () => 0.75, "2026-11-26T01:00:00.000Z");
  const memory = new Map([[STORAGE_KEY, JSON.stringify(state)]]);
  assert.deepEqual(loadSaved({ getItem: (key) => memory.get(key) }), {
    state,
    notice: "",
  });
});

test("저장 데이터 손상과 저장소 접근 오류는 기본 상태와 안내 반환", () => {
  for (const raw of [
    "{",
    "null",
    "{}",
    JSON.stringify({ ...createInitialState(), cash: -10 }),
    JSON.stringify({
      ...createInitialState(),
      holdings: { samsung: { quantity: 3, cost: 100 } },
    }),
  ]) {
    const result = loadSaved({ getItem: () => raw });
    assert.ok(result.notice);
    assert.equal(result.state.cash, INITIAL_CASH);
  }
  assert.ok(
    loadSaved({
      getItem: () => {
        throw new Error("denied");
      },
    }).notice,
  );
});

test("투자 초기화는 관심종목·테마·모의 가격을 보존", () => {
  let state = applyTrade(createInitialState(), "samsung", "buy", 1).state;
  state = { ...state, favorites: ["samsung"], theme: "dark" };
  const reset = resetInvestment(state);
  assert.equal(reset.cash, INITIAL_CASH);
  assert.deepEqual(reset.holdings, {});
  assert.deepEqual(reset.trades, []);
  assert.equal(reset.realized, 0);
  assert.equal(reset.quotes, state.quotes);
  assert.equal(reset.bases, state.bases);
  assert.equal(reset.favorites, state.favorites);
  assert.equal(reset.theme, "dark");
});

test("모의 가격은 반복 갱신해도 양수·유한값이며 국내 가격은 정수", () => {
  let state = createInitialState();
  for (let n = 0; n < 600; n++)
    state = advancePrices(state, () => (n < 300 ? 0 : 1));
  for (const stock of stocks) {
    const quote = state.quotes[stock.id];
    assert.ok(Number.isFinite(quote) && quote > 0);
    if (stock.market === "국내") assert.ok(Number.isSafeInteger(quote));
  }
  assert.ok(isValidState(state));
});
