import { stocks, indices } from "../src/data.js";

export const FSC_SOURCE_URL = "https://www.data.go.kr/data/15094808/openapi.do";
const endpoint =
  "https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2";
const domestic = stocks.filter((stock) => stock.market === "국내");

function number(value) {
  if (value === null || value === undefined || String(value).trim() === "")
    return NaN;
  return Number(String(value).replaceAll(",", ""));
}
function dateString(value) {
  const raw = String(value);
  if (!/^\d{8}$/.test(raw)) return null;
  const iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  const time = Date.parse(iso + "T00:00:00Z");
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === iso
    ? iso
    : null;
}

export function parseFsc(payload, ticker, now = Date.now()) {
  const response = payload?.response;
  if (!["00", "0"].includes(String(response?.header?.resultCode))) {
    throw new Error("공공데이터 API 응답 오류");
  }
  const raw = response.body?.items?.item;
  const rows = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .filter(
      (row) =>
        String(row.srtnCd).replace(/^A(?=.{6}$)/, "").padStart(6, "0") === ticker &&
        dateString(row.basDt),
    )
    .sort((a, b) => String(b.basDt).localeCompare(String(a.basDt)));
  const row = rows[0];
  if (!row) throw new Error("최근 공시된 종가가 없습니다.");
  const price = number(row.clpr);
  const difference = number(row.vs);
  const changePercent = number(row.fltRt);
  const previousClose = price - difference;
  if (
    !Number.isSafeInteger(price) ||
    price <= 0 ||
    !Number.isSafeInteger(previousClose) ||
    previousClose <= 0 ||
    !Number.isFinite(changePercent)
  ) {
    throw new Error("종가 또는 등락 기준값이 올바르지 않습니다.");
  }
  const priceDate = dateString(row.basDt);
  if (Date.parse(priceDate + "T00:00:00Z") > now)
    throw new Error("기준일자가 올바르지 않습니다.");
  return {
    price,
    previousClose,
    changePercent,
    priceDate,
    previousDate: rows[1] ? dateString(rows[1].basDt) : null,
    fetchedAt: new Date(now).toISOString(),
    symbol: ticker,
    currency: "KRW",
    provider: "fsc",
    source: "금융위원회 · 한국거래소",
    sourceUrl: FSC_SOURCE_URL,
  };
}

export async function fetchFscQuotes({
  apiKey,
  fetchImpl = fetch,
  now = Date.now(),
}) {
  const quotes = {};
  if (!apiKey?.trim()) {
    for (const stock of domestic)
      quotes[stock.id] = { error: "공공데이터 인증키를 설정해 주세요." };
    return quotes;
  }
  // Encoding 키도 URLSearchParams에서 중복 인코딩되지 않도록 한 번 해제한다.
  let key;
  try {
    key = decodeURIComponent(apiKey.trim());
  } catch {
    key = apiKey.trim();
  }
  const beginning = new Date(now - 30 * 86400000)
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (cursor < domestic.length) {
        const stock = domestic[cursor++];
        const url = new URL(endpoint);
        url.search = new URLSearchParams({
          serviceKey: key,
          resultType: "json",
          pageNo: "1",
          numOfRows: "100",
          likeSrtnCd: stock.ticker,
          beginBasDt: beginning,
        });
        try {
          const response = await fetchImpl(url, {
            signal: AbortSignal.timeout(12000),
            redirect: "error",
          });
          if (!response.ok) {
            quotes[stock.id] = {
              error: [401, 403].includes(response.status)
                ? "인증키 또는 API 승인 상태를 확인해 주세요."
                : "공공데이터 API 연결 실패",
            };
            continue;
          }
          quotes[stock.id] = parseFsc(await response.json(), stock.ticker, now);
        } catch {
          // 원래 오류에는 인증키가 포함된 URL이 있을 수 있어 외부로 전달하지 않는다.
          quotes[stock.id] = { error: "공공데이터 시세 조회 실패" };
        }
      }
    }),
  );
  return quotes;
}

export async function collectSnapshot(options) {
  const market = await fetchFscMarket(options);
  const quotes = market.quotes;
  if (domestic.some((stock) => !quotes[stock.id]?.price)) {
    throw new Error(
      "국내 10종목 조회가 모두 완료되지 않아 기존 배포 데이터를 유지합니다.",
    );
  }
  for (const item of [
    ...stocks.filter((stock) => stock.market !== "국내"),
    ...indices,
  ]) {
    quotes[item.id] = {
      error: "이 API에서 제공하지 않는 시세입니다.",
      unsupported: true,
    };
  }
  return {
    catalog: market.catalog,
    source: "금융위원회 · 한국거래소",
    delivery: "snapshot",
    checkedAt: new Date(options.now ?? Date.now()).toISOString(),
    quotes,
  };
}

export async function fetchFscMarket({ apiKey, fetchImpl = fetch, now = Date.now() }) {
  if (!apiKey?.trim()) throw new Error("공공데이터 인증키가 없습니다.");
  let key;
  try { key = decodeURIComponent(apiKey.trim()); } catch { key = apiKey.trim(); }
  async function request(params) {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ serviceKey: key, resultType: "json", numOfRows: "1000", pageNo: "1", ...params });
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(20000), redirect: "error" });
      if (!response.ok) throw new Error();
      const payload = await response.json();
      if (!["00", "0"].includes(String(payload?.response?.header?.resultCode))) throw new Error();
      return payload.response.body;
    } catch { throw new Error("공공데이터 종목 목록을 조회하지 못했습니다."); }
  }
  const list = (body) => Array.isArray(body?.items?.item) ? body.items.item : body?.items?.item ? [body.items.item] : [];
  const beginning = new Date(now - 30 * 86400000).toISOString().slice(0, 10).replaceAll("-", "");
  const probe = await request({ likeSrtnCd: "005930", beginBasDt: beginning, numOfRows: "100" });
  const latest = list(probe).filter((item) => dateString(item.basDt)).sort((a, b) => String(b.basDt).localeCompare(String(a.basDt)))[0]?.basDt;
  if (!latest) throw new Error("최근 기준일을 찾지 못했습니다.");
  const first = await request({ basDt: String(latest) });
  const total = Number(first.totalCount);
  if (!Number.isSafeInteger(total) || total < 1 || total > 20000) throw new Error("종목 목록 건수가 올바르지 않습니다.");
  const rows = list(first);
  for (let page = 2; page <= Math.ceil(total / 1000); page++) rows.push(...list(await request({ basDt: String(latest), pageNo: String(page) })));
  if (rows.length !== total) throw new Error("종목 목록 일부가 누락되었습니다.");
  const catalog = [], quotes = {};
  for (const row of rows) {
    const ticker = String(row.srtnCd).replace(/^A(?=.{6}$)/, "").padStart(6, "0");
    if (!/^[A-Z0-9]{6}$/.test(ticker) || !row.itmsNm || String(row.basDt) !== String(latest)) continue;
    const original = domestic.find((stock) => stock.ticker === ticker);
    const stock = original || { id: `kr-${ticker}`, name: String(row.itmsNm), ticker, market: "국내",
      tags: [row.mrktCtg || "국내"], sector: "업종 정보 없음", country: `한국 (${row.mrktCtg || "KRX"})`, logo: "images/logos/stock-default.svg" };
    catalog.push(stock);
    try { quotes[stock.id] = parseFsc({ response: { header: { resultCode: "00" }, body: { items: { item: row } } } }, ticker, now); }
    catch { quotes[stock.id] = { error: "유효한 종가가 없어 거래할 수 없습니다." }; }
  }
  return { catalog, quotes };
}
