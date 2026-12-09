// 공식 목록의 표시는 영문으로 통일하고, 알고 있는 한글명은 검색 별칭으로만 사용한다.
const usNames = {
  TSLA: ["Tesla", "테슬라"], AAPL: ["Apple", "애플"],
  MU: ["Micron Technology", "마이크론", "마이크론테크놀로지"],
  NVDA: ["NVIDIA", "엔비디아", "엔비디아코퍼레이션"],
  MSFT: ["Microsoft", "마이크로소프트", "마소"],
  AMZN: ["Amazon", "아마존"], META: ["Meta Platforms", "메타", "페이스북"],
  GOOG: ["Alphabet", "알파벳", "구글"], GOOGL: ["Alphabet", "알파벳", "구글"],
  NFLX: ["Netflix", "넷플릭스"], AMD: ["Advanced Micro Devices", "AMD", "에이엠디"],
  INTC: ["Intel", "인텔"], AVGO: ["Broadcom", "브로드컴"],
  PLTR: ["Palantir", "팔란티어"], COIN: ["Coinbase", "코인베이스"],
  ORCL: ["Oracle", "오라클"], IONQ: ["IonQ", "아이온큐"],
  RKLB: ["Rocket Lab", "로켓랩"], T: ["AT&T", "에이티앤티", "에이티엔티"],
  KO: ["Coca-Cola", "코카콜라"], COST: ["Costco", "코스트코"],
  WMT: ["Walmart", "월마트"], DIS: ["Walt Disney", "디즈니"],
  NKE: ["Nike", "나이키"], JPM: ["JPMorgan Chase", "제이피모건", "JP모건"],
  SPACEX: ["SpaceX", "스페이스엑스"],
};

export function normalizeUsStock(stock) {
  if (stock.market !== "해외") return stock;
  const names = usNames[stock.ticker.toUpperCase()] || [];
  const oldName = stock.name;
  const name = /[가-힣]/.test(oldName) ? names[0] || stock.ticker : oldName;
  return { ...stock, name, aliases: [...new Set([...(stock.aliases || []), ...names, oldName])] };
}

const normalize = value => String(value).toLowerCase().replace(/\s+/g, "");
export function matchesStock(stock, keyword) {
  const query = normalize(keyword);
  return !query || [stock.name, stock.ticker, stock.sector, ...(stock.tags || []), ...(stock.aliases || [])]
    .some(value => value && normalize(value).includes(query));
}
