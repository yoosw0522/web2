import React, { useState } from "react";

export default function InvestmentMemo({ value, onSave }) {
  const [draft, setDraft] = useState(value);
  const [message, setMessage] = useState("");
  const changed = draft !== value;
  function save(event) {
    event.preventDefault();
    const next = draft.trim();
    onSave(next);
    setDraft(next);
    setMessage(next ? "메모를 저장했습니다." : "메모를 삭제했습니다.");
  }
  return <section className="investment-memo">
    <h3>투자 메모</h3>
    <p className="help">관심을 가진 이유와 다음에 확인할 내용을 기록하세요.</p>
    <form onSubmit={save}>
      <label className="field-label" htmlFor="investment-memo">종목별 메모</label>
      <textarea id="investment-memo" value={draft} maxLength={1000} rows={3} onChange={e => { setDraft(e.target.value); setMessage(""); }} placeholder="예: 다음 실적 발표에서 매출 변화를 확인하기" />
      <p className="help">{draft.length} / 1,000자{changed ? " · 저장하지 않은 변경사항이 있습니다." : ""}</p>
      <div className="memo-actions">
        <button className="small-button" type="submit" disabled={!changed}>저장</button>
        <button className="small-button" type="button" disabled={!changed} onClick={() => { setDraft(value); setMessage("변경사항을 취소했습니다."); }}>취소</button>
        <button className="small-button" type="button" disabled={!value} onClick={() => { onSave(""); setDraft(""); setMessage("메모를 삭제했습니다."); }}>삭제</button>
      </div>
      <p className="help" role="status">{message}</p>
    </form>
  </section>;
}
