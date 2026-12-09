export const DEFAULT_STOCK_LOGO = "images/logos/stock-default.svg";

export function stockLogoUrl(stock) {
  // 직접 준비한 이미지가 있으면 먼저 사용한다. 저장 데이터의 임의 URL은 사용하지 않는다.
  if (typeof stock.logo === "string" && stock.logo !== DEFAULT_STOCK_LOGO && /^images\/logos\/[a-z0-9_-]+\.(png|svg)$/i.test(stock.logo)) return stock.logo;
  const ticker = String(stock.ticker || "").toUpperCase();
  let symbol;
  if (stock.market === "해외" && /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(ticker) && ticker !== "SPACEX") symbol = ticker;
  if (stock.market === "국내" && /^[A-Z0-9]{6}$/.test(ticker)) {
    // KOSPI와 KOSDAQ을 구분한다. 시장을 모르면 다른 회사의 로고를 추측하지 않는다.
    if (stock.tags?.includes("KOSPI")) symbol = `${ticker}.KS`;
    if (stock.tags?.includes("KOSDAQ")) symbol = `${ticker}.KQ`;
  }
  return symbol ? `https://financialmodelingprep.com/image-stock/${encodeURIComponent(symbol)}.png` : DEFAULT_STOCK_LOGO;
}
