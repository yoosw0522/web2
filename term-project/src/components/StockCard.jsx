import React from "react";
import StockLogo from "./StockLogo.jsx";
import { getChange, priceText, signed } from "../investment.js";
import { quoteCaption } from "../realQuotes.js";

export function QuoteStamp({ state, id }) {
  if (state.priceMode !== "real") return null;
  return <span className="quote-stamp">{quoteCaption(state, id)}</span>;
}

export function Change({ value }) {
  return (
    <span
      className={
        "change-tag " + (value > 0 ? "up" : value < 0 ? "down" : "neutral")
      }
    >
      {value > 0 ? "▲ " : value < 0 ? "▼ " : ""}
      {signed(value, "%")}
    </span>
  );
}

export default function StockCard({ stock, state, onToggle, onOpen }) {
  const liked = state.favorites.includes(stock.id);
  return (
    <article className="stock-card">
      <div className="stock-card-top">
        <span className="market-label">
          {stock.market === "국내" ? "KR · 국내" : "US · 조회 전용"}
        </span>
        <button
          className={"heart-button " + (liked ? "liked" : "")}
          aria-label={
            stock.name + (liked ? " 관심종목 삭제" : " 관심종목 추가")
          }
          aria-pressed={liked}
          onClick={() => onToggle(stock.id)}
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>
      <button
        className="stock-detail-button"
        onClick={() => onOpen(stock.id)}
        aria-label={stock.name + " 상세 보기"}
      >
        <div className="stock-identity">
          <StockLogo stock={stock} />
          <div>
            <h3>{stock.name}</h3>
            <span className="muted">{stock.ticker}</span>
          </div>
        </div>
        <div className="stock-price-row">
          <strong>{priceText(stock, state.quotes[stock.id])}</strong>
          <Change value={getChange(state, stock.id)} />
        </div>
        <QuoteStamp state={state} id={stock.id} />
        <div className="tags">
          {stock.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
        <div className="card-hint">
          {stock.market === "국내" ? "상세 정보 · 모의 매수" : "상세 정보 보기"}
        </div>
      </button>
    </article>
  );
}
