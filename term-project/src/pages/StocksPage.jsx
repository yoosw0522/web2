import React, { useEffect, useState } from "react";
import { getStocks } from "../catalog.js";
import StockCard from "../components/StockCard.jsx";
import { getChange } from "../investment.js";
import { matchesStock } from "../stockSearch.js";

export default function StocksPage({
  state,
  filters,
  onFilters,
  onOpen,
  onToggle,
  usCatalog,
  onCatalogRetry,
  notes,
}) {
  const stocks = getStocks(state);
  const [view, setView] = useState(() => {
    try { return localStorage.getItem("stockhub-view") === "list" ? "list" : "card"; }
    catch { return "card"; }
  });
  useEffect(() => {
    try { localStorage.setItem("stockhub-view", view); } catch { /* 현재 화면의 보기 선택은 유지한다. */ }
  }, [view]);
  const [visibleCount, setVisibleCount] = useState(24);
  useEffect(() => setVisibleCount(24), [filters.keyword, filters.market, filters.liked, filters.noted, filters.sort]);
  const keyword = filters.keyword.trim().toLowerCase();
  const filtered = stocks.filter((stock) => {
    const matchesText = matchesStock(stock, keyword);
    return (
      matchesText &&
      (filters.market === "전체" || stock.market === filters.market) &&
      (!filters.liked || state.favorites.includes(stock.id)) &&
      (!filters.noted || Boolean(notes[stock.id]))
    );
  });
  if (filters.sort === "name")
    filtered.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  if (filters.sort === "change")
    filtered.sort((a, b) => {
      const first = getChange(state, a.id),
        second = getChange(state, b.id);
      return first === null
        ? second === null
          ? 0
          : 1
        : second === null
          ? -1
          : second - first;
    });
  function change(key, value) {
    onFilters({ ...filters, [key]: value });
  }
  function reset() {
    onFilters({ keyword: "", market: "전체", liked: false, noted: false, sort: "default" });
  }

  return (
    <div className="container page-section">
      <div className="page-heading">
        <span className="eyebrow">FIND YOUR NEXT STOCK</span>
        <h1>종목 탐색</h1>
        <p>마음에 드는 종목은 관심종목으로, 첫 거래는 모의투자로.</p>
      </div>
      <div className="search-panel">
        <label htmlFor="stock-search" className="field-label">
          종목 검색
        </label>
        <div className="search-field">
          <span aria-hidden="true">⌕</span>
          <input
            id="stock-search"
            type="search"
            maxLength={80}
            value={filters.keyword}
            onChange={(event) => change("keyword", event.target.value)}
            placeholder="종목명 · 티커 검색 (예: 애플, Apple, AAPL)"
          />
          {filters.keyword && (
            <button
              className="icon-button"
              aria-label="검색어 지우기"
              onClick={() => change("keyword", "")}
            >
              ✕
            </button>
          )}
        </div>
        <div className="filter-row">
          <div className="segmented" aria-label="시장 필터">
            {["전체", "국내", "해외"].map((market) => (
              <button
                key={market}
                className={market === filters.market ? "selected" : ""}
                aria-pressed={market === filters.market}
                onClick={() => change("market", market)}
              >
                {market}
              </button>
            ))}
          </div>
          <label className="favorite-filter">
            <input
              type="checkbox"
              checked={filters.liked}
              onChange={(event) => change("liked", event.target.checked)}
            />
            <span>
              ♥ 관심종목만 보기 <b>{state.favorites.length}</b>
            </span>
          </label>
          <label className="favorite-filter">
            <input type="checkbox" checked={Boolean(filters.noted)} onChange={event => change("noted", event.target.checked)} />
            <span>메모 있는 종목 <b>{Object.keys(notes).length}</b></span>
          </label>
        </div>
      </div>
      {filters.market !== "국내" && <div className="catalog-notice">
        <p className="help" role="status">{usCatalog.loading ? "미국 전체 종목 목록을 불러오는 중…" : usCatalog.error || `미국 API 제공 보통주 ${usCatalog.count.toLocaleString()}종목을 불러왔습니다. 목록은 24개씩 표시합니다.`}</p>
        {usCatalog.error && <button className="small-button" onClick={onCatalogRetry} disabled={usCatalog.loading}>미국 목록 다시 불러오기</button>}
        <p className="help">해외 표시는 영문명으로 통일했습니다. 영문명·티커와 등록된 한글 별칭(애플·테슬라·마이크로소프트 등)으로 바로 검색됩니다. 한글 검색 결과가 없으면 영문명이나 티커를 사용해 주세요.</p>
        <p className="help">{import.meta.env.MODE === "pages" ? "배포본은 수집된 미국 종목 목록을 사용합니다. 미국 종가 조회는 로컬 실행에서 지원합니다." : state.priceMode === "real" ? "미국 가격은 상세 화면을 열 때 조회합니다. 전체 종목의 가격을 한꺼번에 요청하지 않습니다." : "연습 가격이 없는 미국 종목은 —로 표시합니다. 실제 종가 모드에서 상세를 열면 가격을 조회합니다."}</p>
      </div>}
      <div className="view-controls segmented" aria-label="종목 보기 방식">
        {[['card', '카드 보기'], ['list', '목록 보기']].map(([value, label]) => <button key={value} aria-pressed={view === value} className={view === value ? 'selected' : ''} onClick={() => setView(value)}>{label}</button>)}
      </div>
      <div className="results-bar">
        <p aria-live="polite">
          현재 목록 <b>{filtered.length}</b>개 종목{" "}
          <span className="muted">
            ·{" "}
            {state.priceMode === "real"
              ? "직전 거래일 종가"
              : "고정 모의 기준가"}{" "}
            대비 등락률
          </span>
        </p>
        <label className="sort-control">
          정렬
          <select
            value={filters.sort}
            onChange={(event) => change("sort", event.target.value)}
          >
            <option value="default">기본순</option>
            <option value="name">이름순</option>
            <option value="change">등락률순</option>
          </select>
        </label>
      </div>
      {filtered.length ? (
        <>
        <div className={view === "list" ? "stocks-grid stocks-list" : "stocks-grid"}>
          {filtered.slice(0, visibleCount).map((stock) => (
            <StockCard
              key={stock.id}
              stock={stock}
              state={state}
              onToggle={onToggle}
              onOpen={onOpen}
            />
          ))}
        </div>
        {visibleCount < filtered.length && <button className="small-button load-more" onClick={() => setVisibleCount(visibleCount + 24)}>종목 더 보기 ({Math.min(visibleCount, filtered.length)} / {filtered.length})</button>}
        </>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">{filters.liked ? "♡" : "⌕"}</span>
          <h2>
            {filters.liked && !state.favorites.length
              ? "아직 관심종목이 없어요"
              : "조건에 맞는 종목이 없어요"}
          </h2>
          <p>
            {filters.liked && !state.favorites.length
              ? "종목 카드의 하트를 눌러 관심 있는 기업을 모아 보세요."
              : "검색어를 바꾸거나 필터를 해제해 보세요."}
          </p>
          <button className="button secondary" onClick={reset}>
            검색어·필터 초기화
          </button>
        </div>
      )}
      <p className="page-footnote">
        {state.priceMode === "real" ? "공공데이터에서 조회된 국내 종목을 자동으로 검색합니다. 종가가 확인되는 국내 종목은 모의 거래할 수 있습니다." : "연습 가격 모드입니다. 실제 종가 모드에서 조회한 종목도 관심종목으로 보관할 수 있습니다."}
      </p>
    </div>
  );
}
