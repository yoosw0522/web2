import { stocks, indices } from "./data.js";
import { getStocks, validCatalog } from "./catalog.js";

export const REAL_STORAGE_KEY = "stockhub-real-close-v1";
export const MODE_STORAGE_KEY = "stockhub-price-mode";

export function mergeQuotes(state, payload) {
  const catalog = validCatalog(payload?.catalog) ? [...new Map([...(state.catalog || []), ...payload.catalog].map((stock) => [stock.id, stock])).values()] : state.catalog || [];
  const items = [...getStocks({ ...state, catalog }), ...indices];
  const quotes = { ...state.quotes };
  const bases = { ...state.bases };
  const quoteInfo = { ...state.quoteInfo };
  for (const item of items) {
    const row = payload?.quotes?.[item.id];
    if (quotes[item.id] === undefined) quotes[item.id] = null;
    if (bases[item.id] === undefined) bases[item.id] = null;
    if (payload?.partial && !row) continue;
    if (payload && !row && item.market === "해외" && item.exchange && !quoteInfo[item.id]?.priceDate) continue;
    if (row?.provider === "yahoo" && quoteInfo[item.id]?.provider === "twelvedata") continue;
    if (payload && !row && quoteInfo[item.id]?.provider === "twelvedata" && payload.delivery !== "snapshot") continue;
    if (row?.unsupported && !state.holdings[item.id]) {
      quotes[item.id] = null;
      bases[item.id] = null;
      quoteInfo[item.id] = { error: row.error, unsupported: true };
      continue;
    }
    if (
      row &&
      Number.isFinite(row.price) &&
      row.price > 0 &&
      Number.isFinite(row.previousClose) &&
      row.previousClose > 0 &&
      (item.market !== "국내" || Number.isSafeInteger(row.price)) &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.priceDate) &&
      Number.isFinite(Date.parse(row.fetchedAt))
    ) {
      quotes[item.id] = row.price;
      bases[item.id] = row.previousClose;
      quoteInfo[item.id] = {
        ...row,
        delivery: payload.delivery || "server",
        error: null,
      };
    } else {
      if (quotes[item.id] === undefined) quotes[item.id] = null;
      if (bases[item.id] === undefined) bases[item.id] = null;
      // 마지막 성공 가격은 평가용으로 남기되 주문은 차단한다.
      quoteInfo[item.id] = {
        ...quoteInfo[item.id],
        error: row?.error || "시세 조회 실패",
      };
    }
  }
  return {
    ...state,
    catalog,
    quotes,
    bases,
    quoteInfo,
    quoteSource: payload?.source || state.quoteSource,
    quoteDelivery: payload?.delivery || state.quoteDelivery,
    updatedAt: payload?.partial ? state.updatedAt : payload?.checkedAt || state.updatedAt,
  };
}

export function quoteError(state, id, now = Date.now()) {
  if (state.priceMode !== "real") return "";
  const info = state.quoteInfo?.[id];
  if (!info || info.error) return info?.error || "종가를 조회하고 있습니다.";
  const age = now - Date.parse(info.fetchedAt);
  const maxAge =
    info.provider === "fsc" || info.delivery === "snapshot"
      ? 72 * 3600000
      : 15 * 60000;
  if (!Number.isFinite(age) || age < -60000 || age > maxAge)
    return "가격을 새로고침한 뒤 주문해 주세요.";
  const closeAge = now - Date.parse(info.priceDate + "T00:00:00Z");
  if (!Number.isFinite(closeAge) || closeAge > 8 * 86400000)
    return "최근 거래일의 가격을 확인할 수 없습니다.";
  return "";
}

export function quoteCaption(state, id) {
  if (state.priceMode !== "real") return "연습용 가격";
  const info = state.quoteInfo?.[id];
  if (!info?.priceDate && (id.startsWith("us-") || state.catalog?.some(stock => stock.id === id && stock.exchange))) return "상세에서 종가 조회";
  const error = quoteError(state, id);
  if (!info?.priceDate) return error || "조회 중";
  return `${info.priceDate} 종가${error ? " · 이전 조회값" : ""}`;
}
