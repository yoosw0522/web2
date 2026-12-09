import React, { useEffect, useState } from "react";
import StockLogo from "../components/StockLogo.jsx";
import { stocks, indices, news } from "../data.js";
import { getChange, priceText } from "../investment.js";
import { Change, QuoteStamp } from "../components/StockCard.jsx";
import { getStocks } from "../catalog.js";

const indexText = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("ko-KR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "—";

export default function HomePage({ state, onOpen, onNews }) {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const snapshotOnly =
    import.meta.env.MODE === "pages" && state.priceMode === "real";
  const featuredStocks = snapshotOnly
    ? stocks.filter((stock) => stock.market === "국내")
    : stocks;
  const featured = featuredStocks[slide % featuredStocks.length];
  const overviewItems = snapshotOnly ? stocks.slice(0, 4) : indices;
  const heroId = snapshotOnly ? "sk" : "kospi";
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (!playing || hovered) return;
    const timer = setInterval(
      () => setSlide((index) => (index + 1) % featuredStocks.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [playing, hovered, featuredStocks.length]);

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="hero-text">
            <span className="badge">배우면서 시작하는 모의투자</span>
            <h1>
              오늘 시장,
              <br />
              <span className="gradient-text">한눈에 파악하세요</span>
            </h1>
            <p>
              관심 있는 종목을 모으고,
              <br />
              가상 투자금으로 나만의 투자를 연습해 보세요.
            </p>
            <div className="hero-buttons">
              <a className="button" href="#/stocks">
                종목 둘러보기
              </a>
              <a className="button secondary" href="#/portfolio">
                내 모의투자
              </a>
            </div>
            <div className="hero-stats">
              <div>
                <strong>1,000만 원</strong>
                <span>시작하는 가상 투자금</span>
              </div>
              <div>
                <strong>{getStocks(state).length.toLocaleString()}개 종목</strong>
                <span>검색 가능한 관심종목</span>
              </div>
              <div>
                <strong>나만의 기록</strong>
                <span>거래부터 손익까지</span>
              </div>
            </div>
          </div>
          <div className="hero-card-wrap" aria-label="시세 미리보기">
            <div className="floating-card card-1">
              <div className="floating-heading">
                <span>📈 {snapshotOnly ? "SK하이닉스" : "KOSPI"}</span>
                <span className="muted">
                  {state.priceMode === "real" ? "최근 종가" : "모의 지수"}
                </span>
              </div>
              <strong className="floating-price">
                {snapshotOnly
                  ? priceText(stocks[1], state.quotes.sk)
                  : indexText(state.quotes.kospi)}
              </strong>
              <Change value={getChange(state, heroId)} />
              <QuoteStamp state={state} id={heroId} />
              <svg
                className="sparkline"
                viewBox="0 0 240 60"
                aria-hidden="true"
              >
                <path
                  d="M0 53 L22 45 L40 50 L62 30 L83 36 L103 17 L125 26 L148 11 L172 18 L193 9 L218 15 L240 2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
              </svg>
              <span className="chart-note">학습용 이미지</span>
            </div>
            {[snapshotOnly ? stocks[4] : stocks[11], stocks[0]].map(
              (stock, index) => (
                <button
                  key={stock.id}
                  className={"floating-card card-" + (index + 2)}
                  onClick={() => onOpen(stock.id)}
                  aria-label={stock.name + " 상세 보기"}
                >
                  <div className="floating-heading">
                    <StockLogo stock={stock} />
                    <span>{stock.name}</span>
                  </div>
                  <strong className="floating-price">
                    {priceText(stock, state.quotes[stock.id])}
                  </strong>
                  <Change value={getChange(state, stock.id)} />
                  <QuoteStamp state={state} id={stock.id} />
                </button>
              ),
            )}
          </div>
        </div>
      </section>
      <section className="section container">
        <div className="section-header">
          <div>
            <span className="eyebrow">MARKET OVERVIEW</span>
            <h2>
              {state.priceMode === "real"
                ? snapshotOnly
                  ? "국내 주요 종목 종가"
                  : "최근 시장 현황"
                : "오늘의 시장 현황"}
            </h2>
            <p>
              {state.priceMode === "real"
                ? snapshotOnly
                  ? "금융위원회에서 제공한 최신 기준일의 종가입니다. 다음 영업일 오후 1시 이후 갱신됩니다."
                  : "완료된 거래일의 종가입니다. 국가별 시차와 휴장일에 따라 기준일이 다를 수 있습니다."
                : "주요 지수의 흐름을 살펴보세요. 모든 값은 모의 데이터입니다."}
            </p>
          </div>
          <span className="subtle-label">
            {state.priceMode === "real"
              ? "직전 거래일 종가 대비"
              : "고정 모의 기준가 대비"}
          </span>
        </div>
        <div className="market-grid">
          {overviewItems.map((index) => (
            <article className="index-card" key={index.id}>
              <div className="index-heading">
                <h3>{index.name}</h3>
                <span className="index-icon">↗</span>
              </div>
              <strong>
                {snapshotOnly
                  ? priceText(index, state.quotes[index.id])
                  : indexText(state.quotes[index.id])}
              </strong>
              <Change value={getChange(state, index.id)} />
              <QuoteStamp state={state} id={index.id} />
              <div className="index-bar">
                <span
                  style={{
                    width:
                      Math.max(
                        10,
                        Math.min(100, 50 + getChange(state, index.id) * 5),
                      ) + "%",
                  }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="featured-section">
        <div className="container section">
          <div className="section-header">
            <div>
              <span className="eyebrow">EXPLORE STOCKS</span>
              <h2>오늘의 추천 종목</h2>
              <p>학습용 순환 목록입니다. 실제 투자 추천이 아닙니다.</p>
            </div>
            <a className="text-link" href="#/stocks">
              전체 종목 보기
            </a>
          </div>
          <div
            className="featured-card"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocusCapture={() => setHovered(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setHovered(false);
            }}
          >
            <button
              className="featured-detail"
              onClick={() => onOpen(featured.id)}
              aria-label={featured.name + " 추천 종목 상세 보기"}
            >
              <StockLogo stock={featured} />
              <div>
                <span className="eyebrow">
                  {featured.market} · {featured.sector}
                </span>
                <h3>
                  {featured.name} <span>{featured.ticker}</span>
                </h3>
                <div className="featured-price">
                  {priceText(featured, state.quotes[featured.id])}
                  <Change value={getChange(state, featured.id)} />
                </div>
                <QuoteStamp state={state} id={featured.id} />
              </div>
            </button>
            <div className="slider-controls">
              <span>
                {(slide % featuredStocks.length) + 1} / {featuredStocks.length}
              </span>
              <button
                className="icon-button"
                aria-label="이전 추천 종목"
                onClick={() =>
                  setSlide(
                    (slide - 1 + featuredStocks.length) % featuredStocks.length,
                  )
                }
              >
                ‹
              </button>
              <button
                className="icon-button"
                aria-label="다음 추천 종목"
                onClick={() => setSlide((slide + 1) % featuredStocks.length)}
              >
                ›
              </button>
              <button
                className="small-button"
                onClick={() => setPlaying(!playing)}
                aria-pressed={!playing}
              >
                {playing ? "자동 전환 정지" : "자동 전환 재생"}
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="section container">
        <div className="section-header">
          <div>
            <span className="eyebrow">NEWS & NOTES</span>
            <h2>시장 뉴스 · 투자 노트</h2>
            <p>실제 기사가 아닌, 모의투자를 위한 학습 콘텐츠입니다.</p>
          </div>
        </div>
        <div className="news-grid">
          {news.map((item) => (
            <button
              className="news-card"
              key={item.id}
              onClick={() => onNews(item)}
            >
              <span className="news-category">{item.category}</span>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <span className="text-link">내용 읽기</span>
            </button>
          ))}
        </div>
      </section>
      <section className="cta-section">
        <div className="container">
          <span>준비되셨나요?</span>
          <h2>첫 모의투자를 시작해 보세요</h2>
          <p>관심종목을 찾는 것부터, 나의 투자 기록까지.</p>
          <a className="button" href="#/stocks">
            종목 탐색하기
          </a>
        </div>
      </section>
    </>
  );
}
