import React, { useRef, useState } from "react";

export default function UsSearch({ onImport }) {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pages = import.meta.env.MODE === "pages";
  async function search(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage(""); setResults([]);
    try {
      const response = await fetch(`./api/us/search?q=${encodeURIComponent(keyword.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResults(data.catalog);
      setMessage(data.catalog.length ? `${data.catalog.length}개 검색 결과 · 종목을 선택하면 종가를 조회합니다.` : "검색 결과가 없습니다. 영문명이나 티커를 확인해 주세요.");
    } catch (error) { setMessage(error.message || "미국 종목을 검색하지 못했습니다."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function select(stock) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const query = new URLSearchParams({ symbol: stock.ticker, exchange: stock.exchange });
      const response = await fetch(`./api/us/quote?${query}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      onImport(stock, data.quote);
      setMessage(`${stock.name} 종가를 불러왔습니다. 상세 화면에서 관심종목에 추가할 수 있습니다.`);
    } catch (error) { setMessage(error.message || "종가를 조회하지 못했습니다."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="us-search" aria-label="미국 전체 종목 검색">
    <h2>미국 종목 더 찾기</h2>
    <p>영문 기업명·티커로 미국 보통주를 검색합니다. 가격은 달러 기준 종가이며 관심종목 등록을 지원합니다.</p>
    {pages ? <p className="notice-box">이 배포본에서는 미국 전체 종목 검색을 제공하지 않습니다. 미국 API 검색은 로컬 실행에서 이용할 수 있습니다.</p> : <>
      <form onSubmit={search} className="us-search-form">
        <input aria-label="미국 영문명 또는 티커" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="예: Microsoft, MSFT" minLength={2} maxLength={80} required />
        <button className="small-button" disabled={busy}>{busy ? "조회 중…" : "미국 API 검색"}</button>
      </form>
      <p role="status">{message}</p>
      <div className="us-results">{results.map((stock) => <button className="small-button" key={stock.id} onClick={() => select(stock)} disabled={busy}>{stock.name} · {stock.ticker} <span className="muted">{stock.exchange}</span></button>)}</div>
    </>}
  </section>;
}
