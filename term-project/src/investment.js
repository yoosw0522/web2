import { stocks, indices } from "./data.js";
import { quoteError, REAL_STORAGE_KEY } from "./realQuotes.js";
import { getStocks, validCatalog } from "./catalog.js";

export const INITIAL_CASH = 10000000;
export const STORAGE_KEY = "stockhub-practice-v1";
const allItems = [...stocks, ...indices];

export function createInitialState(priceMode = "practice") {
  return {
    version: 1,
    priceMode,
    quoteInfo: {},
    catalog: [],
    cash: INITIAL_CASH,
    holdings: {},
    trades: [],
    realized: 0,
    favorites: [],
    theme: "light",
    quotes: Object.fromEntries(
      allItems.map((item) => [
        item.id,
        priceMode === "real" ? null : item.price,
      ]),
    ),
    bases: Object.fromEntries(
      allItems.map((item) => [
        item.id,
        priceMode === "real" ? null : item.base,
      ]),
    ),
    updatedAt: null,
  };
}

export function getChange(state, id) {
  if (!Number.isFinite(state.quotes[id]) || !Number.isFinite(state.bases[id]))
    return null;
  const supplied =
    state.priceMode === "real" ? state.quoteInfo?.[id]?.changePercent : null;
  return Number.isFinite(supplied)
    ? supplied
    : (state.quotes[id] / state.bases[id] - 1) * 100;
}

export function won(value, decimals = 0) {
  if (!Number.isFinite(value)) return "—";
  return (
    value.toLocaleString("ko-KR", { maximumFractionDigits: decimals }) + "원"
  );
}

export function priceText(stock, value) {
  if (!Number.isFinite(value)) return "—";
  return stock.market === "해외"
    ? "$" +
        value.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
    : won(value);
}

export function signed(value, suffix = "원") {
  if (!Number.isFinite(value)) return "—";
  const rounded =
    Math.round(value * (suffix === "%" ? 100 : 1)) / (suffix === "%" ? 100 : 1);
  return (
    (rounded > 0 ? "+" : "") +
    rounded.toLocaleString("ko-KR", {
      minimumFractionDigits: suffix === "%" ? 2 : 0,
      maximumFractionDigits: suffix === "%" ? 2 : 0,
    }) +
    suffix
  );
}

export function getTotals(state) {
  let cost = 0;
  let value = 0;
  for (const id of Object.keys(state.holdings)) {
    cost += state.holdings[id].cost;
    value += state.holdings[id].quantity * state.quotes[id];
  }
  return {
    cost,
    value,
    profit: value - cost,
    rate: cost ? ((value - cost) / cost) * 100 : 0,
    total: state.cash + value,
  };
}

export function validateOrder(state, id, side, input) {
  const stock = getStocks(state).find((item) => item.id === id);
  if (!stock || stock.market !== "국내")
    return "국내 종목만 모의 거래할 수 있습니다.";
  if (side !== "buy" && side !== "sell") return "주문 종류를 확인해 주세요.";
  const unavailable = quoteError(state, id);
  if (unavailable) return unavailable;
  if (
    !/^\d+$/.test(String(input).trim()) ||
    !Number.isSafeInteger(Number(input)) ||
    Number(input) < 1
  ) {
    return "수량은 1 이상의 정수로 입력해 주세요.";
  }
  const quantity = Number(input);
  const price = state.quotes[id];
  if (
    !Number.isSafeInteger(price) ||
    price <= 0 ||
    !Number.isSafeInteger(price * quantity)
  ) {
    return "주문 가능한 수량과 가격을 확인해 주세요.";
  }
  if (side === "buy" && quantity * price > state.cash)
    return "주문 가능 금액이 부족합니다. 수량을 줄여 주세요.";
  if (side === "sell" && quantity > (state.holdings[id]?.quantity || 0))
    return "보유 수량보다 많이 매도할 수 없습니다.";
  return "";
}

// 잔액·보유 수량·거래 내역을 하나의 새 상태로 만들어 동시에 반영한다.
export function applyTrade(
  state,
  id,
  side,
  input,
  time = new Date().toISOString(),
) {
  const error = validateOrder(state, id, side, input);
  if (error) return { error, state };
  const quantity = Number(input);
  const price = state.quotes[id];
  const amount = quantity * price;
  const holding = state.holdings[id] || { quantity: 0, cost: 0 };
  const holdings = { ...state.holdings };
  let profit = 0;
  if (side === "buy") {
    holdings[id] = {
      quantity: holding.quantity + quantity,
      cost: holding.cost + amount,
    };
  } else {
    // 일부 매도 시 평균 매수가를 유지한다. 전량 매도 시 원가를 모두 제거한다.
    const soldCost =
      quantity === holding.quantity
        ? holding.cost
        : (holding.cost / holding.quantity) * quantity;
    profit = amount - soldCost;
    if (holding.quantity === quantity) delete holdings[id];
    else
      holdings[id] = {
        quantity: holding.quantity - quantity,
        cost: holding.cost - soldCost,
      };
  }
  const trade = {
    id: time + "-" + state.trades.length,
    stockId: id,
    side,
    quantity,
    price,
    amount,
    profit,
    time,
    priceDate: state.quoteInfo?.[id]?.priceDate || null,
  };
  return {
    error: "",
    trade,
    state: {
      ...state,
      holdings,
      cash: state.cash + (side === "buy" ? -amount : amount),
      realized: state.realized + profit,
      trades: [trade, ...state.trades],
    },
  };
}

export function resetInvestment(state) {
  return {
    ...state,
    cash: INITIAL_CASH,
    holdings: {},
    trades: [],
    realized: 0,
  };
}

export function advancePrices(
  state,
  random = Math.random,
  time = new Date().toISOString(),
) {
  if (state.priceMode === "real") return state;
  const quotes = {};
  for (const item of [...getStocks(state), ...indices]) {
    if (!Number.isFinite(state.quotes[item.id]) || !Number.isFinite(state.bases[item.id])) {
      quotes[item.id] = null;
      continue;
    }
    const decimals = item.market === "국내" ? 1 : 100;
    // 한 번에 ±0.25%, 기준가의 50~150% 안에서만 움직이는 학습용 가격이다.
    const next = state.quotes[item.id] * (1 + (random() - 0.5) * 0.005);
    const bounded = Math.max(
      state.bases[item.id] * 0.5,
      Math.min(state.bases[item.id] * 1.5, next),
    );
    quotes[item.id] = Math.max(
      1 / decimals,
      Math.round(bounded * decimals) / decimals,
    );
  }
  return { ...state, quotes, updatedAt: time };
}

export function isValidState(data) {
  if (!data || data.version !== 1 || !["light", "dark"].includes(data.theme))
    return false;
  if (data.catalog !== undefined && !validCatalog(data.catalog)) return false;
  const knownStocks = getStocks(data);
  if (
    !Number.isSafeInteger(data.cash) ||
    data.cash < 0 ||
    !Number.isFinite(data.realized)
  )
    return false;
  if (
    !Array.isArray(data.favorites) ||
    new Set(data.favorites).size !== data.favorites.length ||
    data.favorites.some((id) => !knownStocks.some((stock) => stock.id === id))
  )
    return false;
  if (
    !data.quotes ||
    !data.bases ||
    !data.holdings ||
    Array.isArray(data.holdings) ||
    !Array.isArray(data.trades)
  )
    return false;
  if (
    data.updatedAt !== null &&
    (typeof data.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(data.updatedAt)))
  )
    return false;
  for (const item of [...knownStocks, ...indices]) {
    if (
      (data.priceMode === "real" || !allItems.some((original) => original.id === item.id)) &&
      data.quotes[item.id] === null &&
      data.bases[item.id] === null &&
      !data.holdings[item.id]
    )
      continue;
    if (
      !Number.isFinite(data.quotes[item.id]) ||
      data.quotes[item.id] <= 0 ||
      !Number.isFinite(data.bases[item.id]) ||
      data.bases[item.id] <= 0
    )
      return false;
    if (item.market === "국내" && !Number.isSafeInteger(data.quotes[item.id]))
      return false;
  }
  for (const [id, holding] of Object.entries(data.holdings)) {
    if (
      !knownStocks.some((stock) => stock.id === id && stock.market === "국내") ||
      !holding ||
      !Number.isSafeInteger(holding.quantity) ||
      holding.quantity < 1 ||
      !Number.isFinite(holding.cost) ||
      holding.cost <= 0
    )
      return false;
  }
  for (const trade of data.trades) {
    if (
      !trade ||
      typeof trade.id !== "string" ||
      !knownStocks.some((s) => s.id === trade.stockId && s.market === "국내") ||
      !["buy", "sell"].includes(trade.side) ||
      !Number.isSafeInteger(trade.quantity) ||
      trade.quantity < 1 ||
      !Number.isSafeInteger(trade.price) ||
      trade.price < 1 ||
      !Number.isSafeInteger(trade.amount) ||
      trade.amount !== trade.price * trade.quantity ||
      !Number.isFinite(trade.profit) ||
      typeof trade.time !== "string" ||
      !Number.isFinite(Date.parse(trade.time))
    )
      return false;
  }
  if (new Set(data.trades.map((t) => t.id)).size !== data.trades.length)
    return false;
  // 현금 + 남은 매입원가 = 최초 투자금 + 누적 실현손익
  const cost = Object.values(data.holdings).reduce((sum, h) => sum + h.cost, 0);
  return Math.abs(data.cash + cost - INITIAL_CASH - data.realized) < 0.01;
}

export function loadSaved(storage, priceMode = "practice") {
  try {
    const raw = storage.getItem(
      priceMode === "real" ? REAL_STORAGE_KEY : STORAGE_KEY,
    );
    if (!raw) return { state: createInitialState(priceMode), notice: "" };
    const data = JSON.parse(raw);
    if (!isValidState(data) || (data.priceMode || "practice") !== priceMode)
      throw new Error("Invalid data");
    if (priceMode === "real") {
      data.quoteInfo = Object.fromEntries(
        [...getStocks(data), ...indices].map((item) => [
          item.id,
          {
            ...data.quoteInfo?.[item.id],
            error: "저장된 가격 · 새로 조회 중",
          },
        ]),
      );
    }
    return { state: data, notice: "" };
  } catch {
    return {
      state: createInitialState(priceMode),
      notice:
        "저장된 기록을 읽지 못해 기본 상태로 시작했습니다. 브라우저 저장 설정을 확인해 주세요.",
    };
  }
}
