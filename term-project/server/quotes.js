// 국내는 공공데이터 API, 해외·지수는 기존 로컬 조회를 사용한다.
import { fetchFscMarket } from "./fsc.js";
export const symbols = {
  samsung: "005930.KS",
  sk: "000660.KS",
  sem: "009150.KS",
  hanmi: "042700.KS",
  hyundai: "005380.KS",
  skhold: "034730.KS",
  lg: "066570.KS",
  cheil: "028260.KS",
  naver: "035420.KS",
  hyosung: "298040.KS",
  tesla: "TSLA",
  apple: "AAPL",
  micron: "MU",
  nvidia: "NVDA",
  kospi: "^KS11",
  kosdaq: "^KQ11",
  sp500: "^GSPC",
  nasdaq: "^IXIC",
};

function dateAt(seconds, zone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(seconds * 1000));
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function parseChart(payload, symbol, now = Date.now()) {
  const chart = payload?.chart?.result?.[0];
  const meta = chart?.meta;
  const domestic =
    symbol.endsWith(".KS") || ["^KS11", "^KQ11"].includes(symbol);
  if (
    !meta ||
    meta.symbol !== symbol ||
    meta.currency !== (domestic ? "KRW" : "USD")
  ) {
    throw new Error("시세 응답을 확인할 수 없습니다.");
  }
  const zone = meta.exchangeTimezoneName;
  const today = dateAt(now / 1000, zone);
  const regular = meta.currentTradingPeriod?.regular;
  // 당일 일봉은 장중 가격일 수 있으므로 정규장 종료 20분 뒤부터 사용한다.
  const todayClosed =
    regular &&
    dateAt(regular.start, zone) === today &&
    now >= (regular.end + 20 * 60) * 1000;
  const close = chart.indicators?.quote?.[0]?.close || [];
  const rows = (chart.timestamp || [])
    .map((time, index) => ({
      date: dateAt(time, zone),
      price: close[index],
      time,
    }))
    .filter(
      (row) =>
        Number.isFinite(row.price) &&
        row.price > 0 &&
        (row.date < today || (row.date === today && todayClosed)),
    )
    .sort((a, b) => a.time - b.time);
  const latest = rows.at(-1);
  const previous = rows.at(-2);
  if (!latest || !previous)
    throw new Error("완료된 거래일의 종가가 부족합니다.");
  const round = (price) =>
    symbol.endsWith(".KS") ? Math.round(price) : Math.round(price * 100) / 100;
  return {
    price: round(latest.price),
    previousClose: round(previous.price),
    priceDate: latest.date,
    previousDate: previous.date,
    fetchedAt: new Date(now).toISOString(),
    symbol,
    currency: meta.currency,
    provider: "yahoo",
    source: "Yahoo Finance",
    sourceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}/history/`,
  };
}

let cached;
let cachedAt = 0;
let pending;
async function getQuotes(apiKey) {
  if (cached && Date.now() - cachedAt < 300000) return cached;
  if (pending) return pending;
  pending = (async () => {
    const entries = Object.entries(symbols).filter(
      ([, symbol]) => !symbol.endsWith(".KS"),
    );
    const quotes = { spacex: { error: "시세 미지원", unsupported: true } };
    const official = fetchFscMarket({ apiKey }).then((market) => ({ market }), () => ({ error: true }));
    // 동시 요청 수와 재조회 간격을 제한한다.
    let cursor = 0;
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (cursor < entries.length) {
          const [id, symbol] = entries[cursor++];
          try {
            const response = await fetch(
              `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1mo`,
              {
                signal: AbortSignal.timeout(10000),
              },
            );
            if (!response.ok)
              throw new Error(`시세 제공처 응답 오류 (${response.status})`);
            quotes[id] = parseChart(await response.json(), symbol);
          } catch (error) {
            quotes[id] = {
              error:
                error.name === "TimeoutError"
                  ? "조회 시간 초과"
                  : "시세 조회 실패",
            };
          }
        }
      }),
    );
    const result = await official;
    if (result.error) throw new Error("국내 시세 조회 실패");
    const market = result.market;
    Object.assign(quotes, market.quotes);
    cached = {
      catalog: market.catalog,
      source: "국내: 금융위원회 · 한국거래소 / 해외·지수: Yahoo Finance",
      delivery: "server",
      quotes,
      checkedAt: new Date().toISOString(),
    };
    cachedAt = Date.now();
    return cached;
  })();
  try {
    return await pending;
  } finally {
    pending = null;
  }
}

export function quotesPlugin(apiKey) {
  function install(server) {
    server.middlewares.use(async (request, response, next) => {
      if (request.url?.split("?")[0] !== "/api/quotes") return next();
      response.setHeader("Content-Type", "application/json; charset=utf-8");
      response.setHeader("Cache-Control", "no-store");
      if (request.method !== "GET") {
        response.statusCode = 405;
        response.end(JSON.stringify({ error: "GET only" }));
        return;
      }
      try {
        response.end(JSON.stringify(await getQuotes(apiKey)));
      } catch {
        response.statusCode = 503;
        response.end(JSON.stringify({ error: "시세를 조회할 수 없습니다." }));
      }
    });
  }
  return {
    name: "stockhub-quotes",
    configureServer: install,
    configurePreviewServer: install,
  };
}
