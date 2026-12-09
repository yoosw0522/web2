import React, { useEffect, useRef, useState } from "react";

export default function UsSearch({ onImport, keyword }) {
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const pages = import.meta.env.MODE === "pages";
  useEffect(() => {
    setResults([]); setMessage(""); setBusy(false);
    return () => { request.current?.abort(); request.current = null; };
  }, [keyword]);
  function begin() {
    if (request.current) return null;
    const controller = new AbortController();
    request.current = controller; setBusy(true);
    return controller;
  }
  function finish(controller) {
    if (request.current === controller) { request.current = null; setBusy(false); }
  }
  async function search(event) {
    event.preventDefault();
    if (!keyword.trim()) { setMessage("위 검색창에 영문 기업명이나 티커를 입력해 주세요."); return; }
    const controller = begin();
    if (!controller) return;
    setMessage(""); setResults([]);
    try {
      const response = await fetch(`./api/us/search?q=${encodeURIComponent(keyword.trim())}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (controller.signal.aborted) return;
      setResults(data.catalog);
      setMessage(data.catalog.length ? `${data.catalog.length}개 검색 결과 · 종목을 선택하면 종가를 조회합니다.` : "검색 결과가 없습니다. 영문명이나 티커를 확인해 주세요.");
    } catch (error) { if (!controller.signal.aborted) setMessage(error.message || "미국 종목을 검색하지 못했습니다."); }
    finally { finish(controller); }
  }
  async function select(stock) {
    const controller = begin();
    if (!controller) return;
    try {
      const query = new URLSearchParams({ symbol: stock.ticker, exchange: stock.exchange });
      const response = await fetch(`./api/us/quote?${query}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (controller.signal.aborted) return;
      onImport(stock, data.quote);
      setMessage(`${stock.name} 종가를 불러왔습니다. 상세 화면에서 관심종목에 추가할 수 있습니다.`);
    } catch (error) { if (!controller.signal.aborted) setMessage(error.message || "종가를 조회하지 못했습니다."); }
    finally { finish(controller); }
  }
  return <section className="us-search" aria-label="미국 전체 종목 검색">
    <h2>미국 전체 종목에서 검색</h2>
    <p>아래 목록은 기본·조회한 종목입니다. 위 검색창에 영문 기업명이나 티커(예: MSFT, Microsoft, T)를 입력하고 미국 API 검색을 누르면 제공되는 미국 보통주를 더 찾을 수 있습니다.</p>
    {pages ? <p className="notice-box">이 배포본에서는 미국 전체 종목 검색을 제공하지 않습니다. 미국 API 검색은 로컬 실행에서 이용할 수 있습니다.</p> : <>
      <form id="us-search-form" onSubmit={search} className="us-search-form" aria-busy={busy}>
        <button className="small-button" disabled={busy}>{busy ? "조회 중…" : "미국 API 검색"}</button>
      </form>
      <p className="help">검색 버튼 또는 Enter로 조회합니다. 결과를 선택하면 달러 종가를 불러오며, 관심 등록이나 메모 저장을 해야 새로고침 후에도 목록에 남습니다. 관심·메모 필터는 아래 저장 목록에만 적용됩니다.</p>
      <p role="status">{message}</p>
      <div className="us-results">{results.map((stock) => <button className="small-button" key={stock.id} onClick={() => select(stock)} disabled={busy}>{stock.name} · {stock.ticker} <span className="muted">{stock.exchange}</span></button>)}</div>
    </>}
  </section>;
}
