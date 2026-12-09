import { stocks } from "../src/data.js";
import { normalizeUsStock } from "../src/stockSearch.js";

export function parseUsSearch(payload) {
  if (!Array.isArray(payload?.data)) throw new Error("검색 응답을 확인할 수 없습니다.");
  const result = new Map();
  for (const row of payload.data) {
    if (row.country !== "United States" || row.currency !== "USD" || row.instrument_type !== "Common Stock" || !/^[A-Z0-9.^-]{1,20}$/.test(row.symbol)) continue;
    const original = stocks.find((stock) => stock.market === "해외" && stock.ticker === row.symbol);
    const stock = { ...original, id: original?.id || `us-${row.symbol}`, name: row.instrument_name,
      ticker: row.symbol, market: "해외", tags: [row.exchange], sector: "미국 주식", country: "미국",
      logo: original?.logo || "images/logos/stock-default.svg", exchange: row.exchange };
    // 검색 결과는 관련도순이다. 뒤의 보조 거래소(IEX)가 첫 상장 거래소를 덮어쓰지 않는다.
    if (typeof stock.name === "string" && stock.name.trim().length > 0 && stock.name.length < 160 && typeof stock.exchange === "string" && stock.exchange.length > 0 && !result.has(stock.id)) result.set(stock.id, stock);
  }
  return [...result.values()].map(normalizeUsStock);
}

export function parseUsCatalog(payload) {
  if (!Array.isArray(payload?.data) || payload.status === "error") throw new Error("미국 종목 목록을 확인할 수 없습니다.");
  // 같은 티커가 여러 거래소에 나오면 주 상장 거래소를 먼저 선택한다.
  const priority = { NASDAQ: 0, NYSE: 0, CBOE: 1, IEX: 2, OTC: 3 };
  const rows = [...payload.data].sort((a, b) => (priority[a.exchange] ?? 4) - (priority[b.exchange] ?? 4));
  const catalog = parseUsSearch({ data: rows.map(row => ({ ...row, instrument_name: row.name, instrument_type: row.type })) });
  if (!catalog.length) throw new Error("미국 종목 목록이 비어 있습니다.");
  return catalog.sort((a, b) => a.ticker.localeCompare(b.ticker, "en"));
}

export function parseUsClose(payload, symbol, now = Date.now()) {
  if (payload?.status !== "ok" || payload.meta?.symbol !== symbol || payload.meta?.currency !== "USD") throw new Error("미국 종가 응답을 확인할 수 없습니다.");
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type) => parts.find((item) => item.type === type).value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  // 진행 중인 일봉을 쓰지 않도록 뉴욕 기준 당일 데이터는 제외한다.
  const rows = (payload.values || []).filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.datetime) && row.datetime < today && Number(row.close) > 0 && Number.isFinite(Number(row.close)))
    .sort((a, b) => b.datetime.localeCompare(a.datetime));
  if (rows.length < 2) throw new Error("완료된 거래일의 종가가 부족합니다.");
  return { price: Number(rows[0].close), previousClose: Number(rows[1].close), priceDate: rows[0].datetime, previousDate: rows[1].datetime,
    fetchedAt: new Date(now).toISOString(), symbol, currency: "USD", provider: "twelvedata", source: "Twelve Data", sourceUrl: "https://twelvedata.com/" };
}

export function createUsApi(apiKey, fetchImpl = fetch) {
  const cache = new Map();
  const calls = [];
  let catalogRequest = null;
  async function request(path, params, ttl = 300000) {
    const referenceOnly = path === "/stocks";
    if (!referenceOnly && !apiKey?.trim()) throw new Error("미국 종가를 조회하려면 Twelve Data API 키를 설정해 주세요.");
    const cacheKey = path + JSON.stringify(params);
    const saved = cache.get(cacheKey);
    if (saved && Date.now() - saved.time < ttl) return saved.data;
    while (calls.length && calls[0] < Date.now() - 60000) calls.shift();
    if (calls.length >= 7) throw new Error("조회 한도 보호를 위해 잠시 쉬고 있습니다. 1분 뒤 다시 시도해 주세요.");
    calls.push(Date.now());
    const url = new URL(path, "https://api.twelvedata.com");
    url.search = new URLSearchParams(referenceOnly ? params : { ...params, apikey: apiKey.trim() });
    let payload;
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(12000), redirect: "error" });
      if (!response.ok) throw new Error();
      payload = await response.json();
      if (payload.status === "error") throw new Error();
    } catch { throw new Error("미국 시세 조회 실패: 인증키·이용 권한·호출 한도를 확인해 주세요."); }
    if (cache.size > 200) cache.clear();
    cache.set(cacheKey, { data: payload, time: Date.now() });
    return payload;
  }
  return {
    async catalog() {
      if (!catalogRequest) catalogRequest = request("/stocks", { country: "United States", type: "Common Stock" }, 86400000)
        .then(parseUsCatalog).finally(() => { catalogRequest = null; });
      return catalogRequest;
    },
    async search(keyword) {
      if (typeof keyword !== "string" || keyword.trim().length < 1 || keyword.length > 80) throw new Error("영문 종목명이나 티커를 1~80자로 입력해 주세요.");
      return parseUsSearch(await request("/symbol_search", { symbol: keyword.trim(), outputsize: "120" }));
    },
    async quote(symbol, exchange) {
      if (!/^[A-Z0-9.^-]{1,20}$/.test(symbol) || !/^[A-Za-z0-9 ._-]{1,50}$/.test(exchange)) throw new Error("종목 정보가 올바르지 않습니다.");
      return parseUsClose(await request("/time_series", { symbol, exchange, country: "United States", interval: "1day", outputsize: "10", adjust: "none" }), symbol);
    },
  };
}

export function usPlugin(apiKey) {
  const api = createUsApi(apiKey);
  function install(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, "http://localhost");
      if (!["/api/us/catalog", "/api/us/search", "/api/us/quote"].includes(url.pathname)) return next();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      if (req.method !== "GET") { res.statusCode = 405; res.end(JSON.stringify({ error: "GET only" })); return; }
      try {
        const result = url.pathname.endsWith("catalog") ? { catalog: await api.catalog() } : url.pathname.endsWith("search") ? { catalog: await api.search(url.searchParams.get("q")) } : { quote: await api.quote(url.searchParams.get("symbol"), url.searchParams.get("exchange")) };
        res.end(JSON.stringify(result));
      } catch (error) { res.statusCode = 503; res.end(JSON.stringify({ error: error.message })); }
    });
  }
  return { name: "stockhub-us", configureServer: install, configurePreviewServer: install };
}
