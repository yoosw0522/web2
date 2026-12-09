import React, { useEffect, useRef, useState } from "react";
import { getStocks, stateForStorage, switchAccount, validCatalog } from "./catalog.js";
import {
  advancePrices,
  applyTrade,
  createInitialState,
  loadSaved,
  resetInvestment,
  STORAGE_KEY,
  won,
} from "./investment.js";
import { ThemeProvider, ThemeButton } from "./ThemeContext.jsx";
import HomePage from "./pages/HomePage.jsx";
import StocksPage from "./pages/StocksPage.jsx";
import PortfolioPage from "./pages/PortfolioPage.jsx";
import StockDialog from "./components/StockDialog.jsx";
import Modal from "./components/Modal.jsx";
import {
  mergeQuotes,
  MODE_STORAGE_KEY,
  REAL_STORAGE_KEY,
} from "./realQuotes.js";

const routes = {
  "/": "홈·시장 현황",
  "/stocks": "종목 탐색",
  "/portfolio": "내 모의투자",
};
const readRoute = () => window.location.hash.slice(1) || "/";
const pagesMode = import.meta.env.MODE === "pages";

export default function App() {
  const [loaded] = useState(() => {
    try {
      const mode =
        window.localStorage.getItem(MODE_STORAGE_KEY) === "practice"
          ? "practice"
          : "real";
      const saved = loadSaved(window.localStorage, mode);
      if (mode === "real" && !window.localStorage.getItem(REAL_STORAGE_KEY)) {
        const previous = loadSaved(window.localStorage).state;
        saved.state = switchAccount(previous, saved.state);
      }
      return saved;
    } catch {
      return {
        state: createInitialState("real"),
        notice:
          "브라우저 저장소를 사용할 수 없습니다. 새로고침하면 기록이 사라질 수 있습니다.",
      };
    }
  });
  const [state, setState] = useState(loaded.state);
  const stocks = getStocks(state);
  const latest = useRef(state);
  const [route, setRoute] = useState(readRoute);
  const [filters, setFilters] = useState({
    keyword: "",
    market: "전체",
    liked: false,
    noted: false,
    sort: "default",
  });
  const [notes, setNotes] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem("stockhub-notes-v1") || "{}");
      if (!data || typeof data !== "object" || Array.isArray(data)) return {};
      return Object.fromEntries(Object.entries(data || {}).filter(([id, value]) => typeof value === "string" && value.length <= 1000));
    } catch { return {}; }
  });
  const [noteSaveError, setNoteSaveError] = useState(false);
  useEffect(() => {
    try { localStorage.setItem("stockhub-notes-v1", JSON.stringify(notes)); setNoteSaveError(false); }
    catch { setNoteSaveError(true); }
  }, [notes]);
  function saveNote(id, value) {
    setNotes(current => {
      const next = { ...current };
      if (value) next[id] = value; else delete next[id];
      return next;
    });
  }
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);
  const [notice, setNotice] = useState(loaded.notice);
  const [saveError, setSaveError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pricePaused, setPricePaused] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [quoteNotice, setQuoteNotice] = useState("");
  const [usCatalog, setUsCatalog] = useState({ loading: true, count: 0, error: "" });
  const [catalogRetry, setCatalogRetry] = useState(0);
  const isReal = state.priceMode === "real";
  const main = useRef(null);
  const dialogTrigger = useRef(null);
  const firstRoute = useRef(true);

  // 수업의 State 끌어올리기: 세 페이지가 같은 투자 상태를 Props로 받는다.
  // ref는 연속 클릭과 타이머에서도 최신 상태로 주문을 검사하기 위해 사용한다.
  function updateState(next) {
    latest.current = typeof next === "function" ? next(latest.current) : next;
    setState(latest.current);
  }

  useEffect(() => {
    const controller = new AbortController();
    setUsCatalog(current => ({ ...current, loading: true, error: "" }));
    async function loadCatalog() {
      try {
        const response = await fetch(pagesMode ? "./us-stocks.json" : "./api/us/catalog", { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok || !validCatalog(payload.catalog) || !payload.catalog.length) throw new Error();
        if (controller.signal.aborted) return;
        updateState(current => mergeQuotes(current, { partial: true, catalog: payload.catalog }));
        setUsCatalog({ loading: false, count: payload.catalog.length, error: "" });
      } catch {
        if (!controller.signal.aborted) setUsCatalog({ loading: false, count: 0, error: "미국 전체 목록을 불러오지 못했습니다. 현재는 기본·저장했거나 이미 불러온 종목만 표시합니다." });
      }
    }
    loadCatalog();
    return () => controller.abort();
  }, [catalogRetry]);

  useEffect(() => {
    function navigate() {
      setRoute(readRoute());
      setDialog(null);
      setMenuOpen(false);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    document.title = (routes[route] || "페이지 없음") + " | StockHub";
    if (firstRoute.current) firstRoute.current = false;
    else {
      window.scrollTo({ top: 0, behavior: "instant" });
      main.current?.focus({ preventScroll: true });
    }
  }, [route]);
  useEffect(() => {
    try {
      window.localStorage.setItem(
        isReal ? REAL_STORAGE_KEY : STORAGE_KEY,
        JSON.stringify(stateForStorage(state, Object.keys(notes))),
      );
      window.localStorage.setItem(
        MODE_STORAGE_KEY,
        isReal ? "real" : "practice",
      );
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [state, notes]);
  useEffect(() => {
    if (pricePaused || isReal) return;
    const timer = setInterval(() => {
      if (!document.hidden) updateState((current) => advancePrices(current));
    }, 5000);
    return () => clearInterval(timer);
  }, [pricePaused, isReal]);
  useEffect(() => {
    if (!isReal) return;
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy) return;
      busy = true;
      setLoadingQuotes(true);
      try {
        const response = await fetch(
          pagesMode ? "./prices.json" : "./api/quotes",
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );
        if (!response.ok) throw new Error("조회 실패");
        const payload = await response.json();
        if (!payload.quotes || !Number.isFinite(Date.parse(payload.checkedAt)))
          throw new Error("잘못된 응답");
        if (controller.signal.aborted) return;
        updateState((current) => mergeQuotes(current, payload));
        const failed = Object.entries(payload.quotes).filter(
          ([id, row]) => id !== "spacex" && row.error && !row.unsupported,
        ).length;
        setQuoteNotice(
          failed
            ? `${failed}개 종목·지수를 조회하지 못했습니다. 이전 조회값은 평가에만 사용하며 해당 종목의 주문은 중지됩니다.`
            : "",
        );
      } catch {
        if (!controller.signal.aborted) {
          updateState((current) => mergeQuotes(current, null));
          setQuoteNotice(
            "시세를 가져오지 못했습니다. 서버와 인터넷 연결을 확인한 뒤 새로고침해 주세요. 이전 조회값이 있으면 평가에만 사용합니다.",
          );
        }
      } finally {
        busy = false;
        if (!controller.signal.aborted) setLoadingQuotes(false);
      }
    }
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 300000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [isReal, refreshCount]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6500);
    return () => clearTimeout(timer);
  }, [toast]);

  function toggleFavorite(id) {
    updateState((current) => ({
      ...current,
      favorites: current.favorites.includes(id)
        ? current.favorites.filter((item) => item !== id)
        : [...current.favorites, id],
    }));
  }
  function changeMode(mode) {
    let restored;
    try {
      restored = loadSaved(window.localStorage, mode);
    } catch {
      restored = {
        state: createInitialState(mode),
        notice: "저장소를 사용할 수 없습니다.",
      };
    }
    // 관심종목과 테마는 공통으로, 투자 기록과 가격은 방식별로 보관한다.
    updateState(switchAccount(latest.current, restored.state));
    setNotice(restored.notice);
    setQuoteNotice("");
    setLoadingQuotes(false);
    setDialog(null);
  }
  function showDialog(next) {
    dialogTrigger.current = document.activeElement;
    setDialog(next);
  }
  function openStock(id, side = "buy") {
    showDialog({ type: "stock", id, side });
    const stock = getStocks(latest.current).find((item) => item.id === id);
    if (latest.current.priceMode === "real" && !pagesMode && stock?.exchange) {
      const query = new URLSearchParams({ symbol: stock.ticker, exchange: stock.exchange });
      fetch(`./api/us/quote?${query}`).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (latest.current.priceMode === "real") updateState((current) => mergeQuotes(current, { partial: true, quotes: { [id]: data.quote } }));
      }).catch(() => {
        if (latest.current.priceMode === "real") updateState((current) => mergeQuotes(current, { partial: true, quotes: { [id]: { error: "미국 종가를 다시 조회하지 못했습니다." } } }));
      });
    }
  }
  function trade(id, side, quantity) {
    const result = applyTrade(latest.current, id, side, quantity);
    if (result.error) return result.error;
    updateState(result.state);
    const name = stocks.find((stock) => stock.id === id).name;
    setToast({
      text: `${name} ${result.trade.quantity}주 ${side === "buy" ? "매수" : "매도"} 완료 · 단가 ${won(result.trade.price)} · 총 ${won(result.trade.amount)}`,
    });
    setDialog(null);
    return "";
  }
  function reset() {
    updateState((current) => resetInvestment(current));
    setDialog(null);
    setToast({
      text: "투자 기록을 초기화했습니다. 가상 투자금 1,000만 원으로 다시 시작합니다.",
    });
  }

  return (
    <ThemeProvider theme={state.theme} onToggle={() => updateState(current => ({ ...current, theme: current.theme === "light" ? "dark" : "light" }))}>
      <div className="app-shell" inert={dialog ? true : undefined}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            main.current?.focus();
          }}
        >
          본문으로 이동
        </a>
        <header className="site-header">
          <nav className="nav-container" aria-label="주 메뉴">
            <a href="#/" className="logo" aria-label="StockHub 홈">
              <span className="logo-icon" aria-hidden="true">
                📊
              </span>
              <span className="logo-text">StockHub</span>
            </a>
            <div
              className={"main-menu " + (menuOpen ? "menu-open" : "")}
              id="main-menu"
            >
              {Object.entries(routes).map(([path, label]) => (
                <a
                  href={"#" + path}
                  key={path}
                  className={route === path ? "active" : ""}
                  aria-current={route === path ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {label}
                </a>
              ))}
            </div>
            <div className="nav-actions">
              <a
                className="favorite-count"
                href="#/stocks"
                aria-label={"관심종목 " + state.favorites.length + "개 보기"}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    keyword: "",
                    market: "전체",
                    liked: true,
                    noted: false,
                  }))
                }
              >
                ♥ {state.favorites.length}
              </a>
              <ThemeButton />
              <button
                className="icon-button mobile-menu-button"
                aria-label="메뉴 열기/닫기"
                aria-expanded={menuOpen}
                aria-controls="main-menu"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? "✕" : "☰"}
              </button>
            </div>
          </nav>
        </header>
        <div className="simulation-bar">
          <div className="container">
            <span>
              <b>{isReal ? "실제 종가" : "연습 가격"}</b>{" "}
              {isReal
                ? "제공기관의 최신 기준일 · 거래는 가상입니다."
                : "임의 가격으로 연습합니다 · 거래는 가상입니다."}
            </span>
            <div className="simulation-controls">
              <label className="price-mode-label">
                가격 기준
                <select
                  aria-label="가격 기준"
                  value={isReal ? "real" : "practice"}
                  onChange={(event) => changeMode(event.target.value)}
                >
                  <option value="real">실제 종가</option>
                  <option value="practice">연습 가격</option>
                </select>
              </label>
              <span>
                {state.updatedAt
                  ? new Date(state.updatedAt).toLocaleTimeString("ko-KR", {
                      hour12: false,
                    }) + " 갱신"
                  : isReal
                    ? "조회 대기"
                    : "시작 가격"}{" "}
                ·{" "}
                {isReal
                  ? pagesMode
                    ? "배포된 종가 파일 조회"
                    : "5분마다 조회"
                  : pricePaused
                    ? "일시정지"
                    : "5초마다 갱신"}
              </span>
              <button
                onClick={() =>
                  isReal
                    ? setRefreshCount((count) => count + 1)
                    : setPricePaused(!pricePaused)
                }
                aria-pressed={isReal ? undefined : pricePaused}
                disabled={isReal && loadingQuotes}
              >
                {isReal
                  ? loadingQuotes
                    ? "조회 중…"
                    : "가격 새로고침"
                  : pricePaused
                    ? "시세 재생"
                    : "시세 정지"}
              </button>
            </div>
          </div>
        </div>
        {isReal && (
          <div className="quote-explanation container">
            국내: 금융위원회 · 한국거래소 / 다음 영업일 오후 1시 이후 갱신 ·
            기준일은 종목별 표시
            {pagesMode
              ? " · 해외 종목과 지수는 이 API에서 제공하지 않습니다."
              : " · 기본 해외·지수: Yahoo Finance · 미국 검색: Twelve Data"}
          </div>
        )}
        {isReal && quoteNotice && (
          <div className="storage-notice" role="status">
            {quoteNotice}
          </div>
        )}
        {notice && (
          <div className="storage-notice" role="status">
            {notice}
            <button onClick={() => setNotice("")} aria-label="저장 안내 닫기">
              ✕
            </button>
          </div>
        )}
        {(saveError || noteSaveError) && (
          <div className="storage-notice" role="alert">
            기록을 저장하지 못했습니다. 현재 화면에서는 이용할 수 있지만
            새로고침하면 유지되지 않을 수 있습니다.
          </div>
        )}
        <main id="main-content" ref={main} tabIndex={-1}>
          {route === "/" && (
            <HomePage
              state={state}
              onOpen={openStock}
              onNews={(item) => showDialog({ type: "news", item })}
            />
          )}
          {route === "/stocks" && (
            <StocksPage
              state={state}
              filters={filters}
              onFilters={setFilters}
              onOpen={openStock}
              onToggle={toggleFavorite}
              usCatalog={usCatalog}
              onCatalogRetry={() => setCatalogRetry(value => value + 1)}
              notes={notes}
            />
          )}
          {route === "/portfolio" && (
            <PortfolioPage
              state={state}
              onOpen={openStock}
              onReset={() => showDialog({ type: "reset" })}
            />
          )}
          {!routes[route] && (
            <div className="empty-state page-section">
              <h1>페이지를 찾을 수 없습니다</h1>
              <a className="button" href="#/">
                홈으로 돌아가기
              </a>
            </div>
          )}
        </main>
        <footer className="site-footer">
          <div className="container footer-top">
            <div>
              <a href="#/" className="logo">
                <span aria-hidden="true">📊</span>
                <span className="logo-text">StockHub</span>
              </a>
              <p>
                관심종목부터 모의투자까지,
                <br />
                배우면서 시작하는 나의 투자.
              </p>
            </div>
            <div>
              <h3>둘러보기</h3>
              {Object.entries(routes).map(([path, label]) => (
                <a key={path} href={"#" + path}>
                  {label}
                </a>
              ))}
            </div>
            <div>
              <h3>이용 안내</h3>
              <p>
                {isReal ? (
                  <>
                    종가 제공:{" "}
                    <a
                      href="https://www.data.go.kr/data/15094808/openapi.do"
                      target="_blank"
                      rel="noreferrer"
                    >
                      금융위원회 · 한국거래소
                    </a>{" "}
                    · 실제 거래는 없습니다.{" "}
                    {!pagesMode && "기본 해외·지수: Yahoo Finance · 미국 검색: Twelve Data."}
                  </>
                ) : (
                  "시세와 거래는 학습용입니다."
                )}
                <br />
                기록은 이 브라우저에 저장됩니다.
                <br />
                브라우저 데이터를 지우면 기록도 삭제됩니다.
              </p>
            </div>
          </div>
          <div className="container footer-bottom">
            <span>© 2026 StockHub</span>
            <span>웹프로그래밍활용 · 유성원 · 2601110293</span>
          </div>
        </footer>
      </div>
      {dialog?.type === "stock" && (
        <StockDialog
          key={dialog.id}
          stock={stocks.find((stock) => stock.id === dialog.id)}
          state={state}
          initialSide={dialog.side}
          memo={notes[dialog.id] || ""}
          onSaveMemo={value => saveNote(dialog.id, value)}
          onClose={() => setDialog(null)}
          onToggle={toggleFavorite}
          onTrade={trade}
          returnFocus={dialogTrigger.current}
        />
      )}
      {dialog?.type === "news" && (
        <Modal
          title={dialog.item.title}
          onClose={() => setDialog(null)}
          returnFocus={dialogTrigger.current}
        >
          <span className="news-category">
            {dialog.item.category} · 학습용 콘텐츠
          </span>
          <p className="news-detail">{dialog.item.detail}</p>
          <button className="button secondary" onClick={() => setDialog(null)}>
            닫기
          </button>
        </Modal>
      )}
      {dialog?.type === "reset" && (
        <Modal
          title="투자 기록을 초기화할까요?"
          onClose={() => setDialog(null)}
          returnFocus={dialogTrigger.current}
        >
          <p className="reset-description">
            보유 종목, 거래 내역, 누적 실현손익이 삭제되고 잔액이{" "}
            <strong>1,000만 원</strong>으로 돌아갑니다. 이 작업은 되돌릴 수
            없습니다.
          </p>
          <div className="notice-box">
            현재 선택한 방식의 투자 기록만 초기화합니다. 관심종목, 테마, 조회
            가격과 투자 메모는 유지됩니다.
          </div>
          <div className="dialog-actions">
            <button
              className="button secondary"
              data-initial-focus
              onClick={() => setDialog(null)}
            >
              취소
            </button>
            <button className="button danger-button" onClick={reset}>
              투자 기록 초기화
            </button>
          </div>
        </Modal>
      )}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className="toast">
            <span className="toast-check">✓</span>
            <p>{toast.text}</p>
            <button onClick={() => setToast(null)} aria-label="거래 알림 닫기">
              ✕
            </button>
          </div>
        )}
      </div>
    </ThemeProvider>
  );
}
