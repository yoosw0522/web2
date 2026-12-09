import React, { useRef, useState } from "react";
import InvestmentMemo from "./InvestmentMemo.jsx";
import StockLogo from "./StockLogo.jsx";
import Modal from "./Modal.jsx";
import { Change, QuoteStamp } from "./StockCard.jsx";
import { quoteError } from "../realQuotes.js";
import { getChange, priceText, validateOrder, won } from "../investment.js";

export default function StockDialog({
  stock,
  state,
  initialSide,
  memo,
  onSaveMemo,
  onClose,
  onToggle,
  onTrade,
  returnFocus,
}) {
  const [side, setSide] = useState(initialSide || "buy");
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const submitted = useRef(false);
  const price = state.quotes[stock.id];
  const held = state.holdings[stock.id]?.quantity || 0;
  const unavailable = quoteError(state, stock.id);
  const maximum = unavailable || !Number.isSafeInteger(price) || price <= 0
    ? 0
    : side === "buy"
      ? Math.floor(state.cash / price)
      : held;
  const count = Number(quantity);
  const validNumber =
    Number.isFinite(price) &&
    price > 0 &&
    /^\d+$/.test(quantity.trim()) &&
    Number.isSafeInteger(count) &&
    count > 0 &&
    Number.isSafeInteger(count * price);
  const estimate = validNumber ? count * price : null;
  const availableError = validateOrder(state, stock.id, side, quantity);
  const liked = state.favorites.includes(stock.id);

  function changeQuantity(value) {
    setQuantity(value);
    setError("");
  }
  function submit(event) {
    event.preventDefault();
    if (submitted.current) return;
    const message = onTrade(stock.id, side, quantity);
    if (message) setError(message);
    else submitted.current = true;
  }

  return (
    <Modal
      title={stock.name + " 상세"}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <div className="detail-summary">
        <StockLogo stock={stock} />
        <div>
          <span className="eyebrow">
            {stock.ticker} · {stock.market}
          </span>
          <strong className="detail-price">{priceText(stock, price)}</strong>
          <Change value={getChange(state, stock.id)} />
          <QuoteStamp state={state} id={stock.id} />
        </div>
        <button
          className={"heart-button " + (liked ? "liked" : "")}
          onClick={() => onToggle(stock.id)}
          aria-pressed={liked}
          aria-label={
            stock.name + (liked ? " 관심종목 삭제" : " 관심종목 추가")
          }
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>
      <dl className="detail-info">
        <div>
          <dt>업종</dt>
          <dd>{stock.sector}</dd>
        </div>
        <div>
          <dt>시장</dt>
          <dd>{stock.country}</dd>
        </div>
        <div>
          <dt>등락 기준</dt>
          <dd>
            {state.priceMode === "real"
              ? "직전 거래일 종가"
              : "고정 모의 기준가"}
          </dd>
        </div>
      </dl>
      {state.priceMode === "real" && (
        <div className="quote-detail">
          {state.quoteInfo?.[stock.id]?.sourceUrl && (
            <a
              href={state.quoteInfo[stock.id].sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {state.quoteInfo[stock.id].source || "시세 제공처"} 확인 ↗
            </a>
          )}
          {state.quoteInfo?.[stock.id]?.fetchedAt && (
            <p>
              조회 시각:{" "}
              {new Date(state.quoteInfo[stock.id].fetchedAt).toLocaleString(
                "ko-KR",
                { timeZone: "Asia/Seoul", hour12: false },
              )}{" "}
              KST
            </p>
          )}
          {unavailable && (
            <p role="status">{unavailable} · 현재 주문할 수 없습니다.</p>
          )}
        </div>
      )}
      {stock.market === "해외" ? (
        <div className="notice-box">
          <strong>조회 전용 종목</strong>
          <p>
            모의 거래는 국내 종목만 지원합니다. 관심종목으로 저장해 가격을
            살펴보세요.
          </p>
        </div>
      ) : (
        <>
          <div className="segmented order-tabs" aria-label="주문 종류">
            {["buy", "sell"].map((type) => (
              <button
                key={type}
                aria-pressed={side === type}
                className={side === type ? "selected" : ""}
                onClick={() => {
                  setSide(type);
                  changeQuantity("1");
                }}
              >
                {type === "buy" ? "매수" : "매도"}
              </button>
            ))}
          </div>
          <form onSubmit={submit} noValidate>
            <div className="order-meta">
              <span>
                주문 가능 금액 <b>{won(state.cash)}</b>
              </span>
              <span>
                보유 수량 <b>{held.toLocaleString()}주</b>
              </span>
            </div>
            <label className="field-label" htmlFor="order-quantity">
              {side === "buy" ? "매수" : "매도"} 수량
            </label>
            <div className="quantity-control">
              <button
                type="button"
                aria-label="수량 1 감소"
                disabled={count <= 1 || !validNumber}
                onClick={() => changeQuantity(String(Math.max(1, count - 1)))}
              >
                −
              </button>
              <input
                id="order-quantity"
                data-initial-focus
                inputMode="numeric"
                type="text"
                value={quantity}
                onChange={(event) => changeQuantity(event.target.value)}
                aria-invalid={!!error}
                aria-describedby="quantity-help order-error"
                autoComplete="off"
              />
              <button
                type="button"
                aria-label="수량 1 증가"
                onClick={() =>
                  changeQuantity(String(validNumber ? count + 1 : 1))
                }
              >
                +
              </button>
              <button
                type="button"
                className="max-button"
                disabled={maximum < 1}
                onClick={() => changeQuantity(String(maximum))}
              >
                최대
              </button>
            </div>
            <p id="quantity-help" className="help">
              현재 가격 기준 최대 {maximum.toLocaleString()}주{" "}
              {side === "buy" ? "매수" : "매도"} 가능
            </p>
            <div className="order-estimate">
              <div>
                <span>예상 주문금액</span>
                <strong>{estimate === null ? "—" : won(estimate)}</strong>
              </div>
              <div>
                <span>주문 후 예상 잔액</span>
                <b>
                  {estimate === null || availableError
                    ? "—"
                    : won(state.cash + (side === "buy" ? -estimate : estimate))}
                </b>
              </div>
            </div>
            <div id="order-error" className="field-error" aria-live="polite">
              {error}
            </div>
            <button
              className={
                "button order-submit " + (side === "sell" ? "sell-button" : "")
              }
              type="submit"
              disabled={!!unavailable}
            >
              {validNumber ? count.toLocaleString() + "주 " : ""}
              {side === "buy" ? "매수" : "매도"}
              {estimate !== null ? " · " + won(estimate) : ""}
            </button>
            <p className="help order-help">
              {state.priceMode === "real"
                ? "표시된 최근 종가로 가상 체결합니다. 실제 주문이나 현재 시장가 체결이 아닙니다."
                : "모의 가격은 5초마다 바뀝니다. 클릭 시점의 가격으로 체결합니다."}{" "}
              수수료·세금은 없습니다.
            </p>
          </form>
        </>
      )}
      <InvestmentMemo value={memo} onSave={onSaveMemo} />
    </Modal>
  );
}
