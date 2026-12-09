import React, { useState } from "react";
import StockLogo from "../components/StockLogo.jsx";
import { getStocks } from "../catalog.js";
import { getTotals, priceText, signed, won } from "../investment.js";
import { QuoteStamp } from "../components/StockCard.jsx";
import { quoteError } from "../realQuotes.js";

const color = (value) => (value > 0 ? "positive" : value < 0 ? "negative" : "");

export default function PortfolioPage({ state, onOpen, onReset }) {
  const stocks = getStocks(state);
  const totals = getTotals(state);
  const [historyCount, setHistoryCount] = useState(10);
  const holdings = stocks.filter((stock) => state.holdings[stock.id]);
  return (
    <div className="container page-section">
      <div className="page-heading heading-with-action">
        <div>
          <span className="eyebrow">MY PRACTICE PORTFOLIO</span>
          <h1>내 모의투자</h1>
          <p>
            {state.priceMode === "real" ? "실제 종가 계좌" : "연습 가격 계좌"} ·
            가상 투자금으로 쌓아 가는 나만의 투자 기록.
          </p>
        </div>
        <button className="small-button reset-button" onClick={onReset}>
          투자 초기화
        </button>
      </div>
      <div className="account-grid">
        <article className="account-card primary-card">
          <span>총자산</span>
          <strong>{won(totals.total)}</strong>
          <p>현금 잔액 + 보유 주식 평가금액</p>
        </article>
        <article className="account-card">
          <span>주문 가능 금액</span>
          <strong>{won(state.cash)}</strong>
          <p>매수에 사용할 수 있는 현금</p>
        </article>
        <article className="account-card">
          <span>보유 주식 평가금액</span>
          <strong>{won(totals.value)}</strong>
          <p>
            {state.priceMode === "real"
              ? "마지막으로 조회한 종가 기준"
              : "현재 모의 가격 기준"}
          </p>
        </article>
        <article className="account-card">
          <span>보유 평가손익</span>
          <strong className={color(totals.profit)}>
            {signed(totals.profit)}
          </strong>
          <p className={color(totals.profit)}>
            {signed(totals.rate, "%")} · 보유 매입금액 대비
          </p>
        </article>
      </div>
      {state.priceMode === "real" &&
        holdings.some((stock) => quoteError(state, stock.id)) && (
          <p className="notice-box">
            일부 보유 종목의 조회가 지연되어 이전 조회값으로 평가하고 있습니다.
            가격을 새로고침해 주세요.
          </p>
        )}
      <div className="portfolio-note">
        <span>
          시작 투자금 <b>10,000,000원</b>
        </span>
        <span>
          누적 실현손익{" "}
          <b className={color(state.realized)}>{signed(state.realized)}</b>
        </span>
        <span>이 브라우저에 저장됩니다.</span>
      </div>
      <section className="portfolio-section">
        <div className="section-header">
          <div>
            <h2>
              보유 종목 <span className="count-badge">{holdings.length}</span>
            </h2>
            <p>평균 매수가는 현재 보유분의 매입원가를 기준으로 계산합니다.</p>
          </div>
          <a className="text-link" href="#/stocks">
            종목 더 찾아보기
          </a>
        </div>
        {holdings.length ? (
          <div className="holdings-list">
            {holdings.map((stock) => {
              const holding = state.holdings[stock.id];
              const value = holding.quantity * state.quotes[stock.id];
              const profit = value - holding.cost;
              return (
                <article className="holding-card" key={stock.id}>
                  <button
                    className="holding-name"
                    onClick={() => onOpen(stock.id)}
                    aria-label={stock.name + " 상세 보기"}
                  >
                    <StockLogo stock={stock} />
                    <div>
                      <h3>{stock.name}</h3>
                      <span>{holding.quantity.toLocaleString()}주 보유</span>
                    </div>
                  </button>
                  <dl className="holding-metrics">
                    <div>
                      <dt>평균 매수가</dt>
                      <dd>{won(holding.cost / holding.quantity, 2)}</dd>
                    </div>
                    <div>
                      <dt>
                        {state.priceMode === "real" ? "최근 종가" : "현재가"}
                      </dt>
                      <dd>
                        {priceText(stock, state.quotes[stock.id])}
                        <QuoteStamp state={state} id={stock.id} />
                      </dd>
                    </div>
                    <div>
                      <dt>평가금액</dt>
                      <dd>{won(value)}</dd>
                    </div>
                    <div>
                      <dt>평가손익</dt>
                      <dd className={color(profit)}>
                        {signed(profit)}
                        <small>
                          {signed((profit / holding.cost) * 100, "%")}
                        </small>
                      </dd>
                    </div>
                  </dl>
                  <div className="holding-actions">
                    <button
                      className="small-button buy-outline"
                      onClick={() => onOpen(stock.id, "buy")}
                    >
                      추가 매수
                    </button>
                    <button
                      className="small-button sell-outline"
                      onClick={() => onOpen(stock.id, "sell")}
                    >
                      매도
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon">▥</span>
            <h3>첫 번째 모의투자를 시작해 보세요</h3>
            <p>종목 탐색에서 국내 종목을 선택하고 원하는 수량을 매수하세요.</p>
            <a href="#/stocks" className="button">
              종목 탐색하기
            </a>
          </div>
        )}
      </section>
      <section className="portfolio-section">
        <div className="section-header">
          <div>
            <h2>
              거래 내역{" "}
              <span className="count-badge">{state.trades.length}</span>
            </h2>
            <p>
              최신 거래순 ·{" "}
              {state.priceMode === "real"
                ? "조회한 종가로 가상 체결한 기록입니다."
                : "모의 체결 시점의 연습 가격입니다."}
            </p>
          </div>
        </div>
        {state.trades.length ? (
          <>
            <div className="trade-table">
              <div className="trade-head">
                <span>종목 / 거래 일시</span>
                <span>구분</span>
                <span>수량</span>
                <span>체결 단가</span>
                <span>총금액</span>
              </div>
              {state.trades.slice(0, historyCount).map((trade) => (
                <article className="trade-row" key={trade.id}>
                  <div className="trade-name">
                    <strong>
                      {stocks.find((stock) => stock.id === trade.stockId).name}
                    </strong>
                    <time dateTime={trade.time}>
                      {new Date(trade.time).toLocaleString("ko-KR", {
                        timeZone: "Asia/Seoul",
                        hour12: false,
                      })}{" "}
                      KST
                    </time>
                    {trade.priceDate && (
                      <span className="quote-stamp">
                        기준 가격: {trade.priceDate} 종가
                      </span>
                    )}
                  </div>
                  <span
                    className={
                      "trade-side " +
                      (trade.side === "buy" ? "positive" : "negative")
                    }
                  >
                    {trade.side === "buy" ? "매수" : "매도"}
                  </span>
                  <span data-label="수량">
                    {trade.quantity.toLocaleString()}주
                  </span>
                  <span data-label="체결 단가">{won(trade.price)}</span>
                  <strong data-label="총금액">{won(trade.amount)}</strong>
                </article>
              ))}
            </div>
            {historyCount < state.trades.length && (
              <button
                className="small-button load-more"
                onClick={() => setHistoryCount(historyCount + 10)}
              >
                이전 거래 더 보기
              </button>
            )}
          </>
        ) : (
          <div className="empty-state compact-empty">
            <p>
              아직 거래 내역이 없습니다. 첫 거래를 마치면 이곳에 기록됩니다.
            </p>
            <a className="text-link" href="#/stocks">
              종목 탐색하기
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
