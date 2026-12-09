import React, { useState } from "react";
import { stockLogoUrl, DEFAULT_STOCK_LOGO } from "../stockLogo.js";

export default function StockLogo({ stock }) {
  const source = stockLogoUrl(stock);
  const [failedSource, setFailedSource] = useState("");
  return <img
    src={failedSource === source ? DEFAULT_STOCK_LOGO : source}
    alt=""
    width={48}
    height={48}
    loading="lazy"
    decoding="async"
    referrerPolicy="no-referrer"
    onError={() => { if (failedSource !== source) setFailedSource(source); }}
  />;
}
