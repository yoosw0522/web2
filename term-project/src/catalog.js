import { stocks, indices } from "./data.js";
import { normalizeUsStock } from "./stockSearch.js";

export function getStocks(state) {
  const map = new Map(stocks.map((stock) => [stock.id, stock]));
  for (const stock of state.catalog || []) map.set(stock.id, { ...map.get(stock.id), ...stock });
  return [...map.values()].map(normalizeUsStock);
}

export function validCatalog(catalog) {
  return Array.isArray(catalog) && catalog.length <= 20000 &&
    new Set(catalog.map((stock) => stock?.id)).size === catalog.length &&
    catalog.every((stock) => stock && typeof stock.id === "string" &&
      (stocks.some((item) => item.id === stock.id) || /^kr-[A-Z0-9]{6}$/.test(stock.id) || /^us-[A-Z0-9.^-]{1,20}$/.test(stock.id)) &&
      typeof stock.name === "string" && stock.name.length > 0 && stock.name.length < 160 &&
      typeof stock.ticker === "string" && ["국내", "해외"].includes(stock.market) &&
      Array.isArray(stock.tags) && stock.tags.every((tag) => typeof tag === "string"));
}

// 전체 시세는 다시 조회한다. 사용자에게 필요한 종목만 저장해 저장 용량을 줄인다.
export function stateForStorage(state, memoIds = []) {
  const keep = new Set([...stocks, ...indices].map((item) => item.id));
  for (const id of [...state.favorites, ...Object.keys(state.holdings), ...state.trades.map((trade) => trade.stockId), ...memoIds]) keep.add(id);
  const pick = (values) => Object.fromEntries(Object.entries(values || {}).filter(([id]) => keep.has(id)));
  return { ...state, catalog: (state.catalog || []).filter((stock) => keep.has(stock.id)),
    quotes: pick(state.quotes), bases: pick(state.bases), quoteInfo: pick(state.quoteInfo) };
}

export function switchAccount(current, restored) {
  const catalog = [...new Map([...(restored.catalog || []), ...(current.catalog || [])].map((stock) => [stock.id, stock])).values()];
  const quotes = { ...restored.quotes }, bases = { ...restored.bases };
  for (const stock of catalog) {
    if (quotes[stock.id] === undefined) {
      quotes[stock.id] = restored.priceMode === "real" ? null : current.quotes[stock.id] ?? null;
      bases[stock.id] = restored.priceMode === "real" ? null : current.quotes[stock.id] ?? null;
    }
  }
  return { ...restored, catalog, quotes, bases, favorites: current.favorites, theme: current.theme };
}
