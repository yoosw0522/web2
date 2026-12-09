import React, { useEffect, useRef } from "react";

export default function Modal({ title, onClose, returnFocus, children }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = returnFocus || document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const element = box.current;
    const focusable = () => [
      ...element.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]',
      ),
    ];
    (
      element.querySelector("[data-initial-focus]") ||
      focusable()[0] ||
      element
    ).focus();
    function handleKey(event) {
      if (event.key === "Escape") close.current();
      if (event.key === "Tab") {
        const items = focusable();
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) {
          event.preventDefault();
          element.focus();
        } else if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === element)
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = oldOverflow;
      // 배경의 inert가 해제된 뒤, 팝업을 열었던 버튼으로 돌아간다.
      requestAnimationFrame(() => {
        if (document.querySelector('[role="dialog"]')) return;
        const target = previous?.isConnected
          ? previous
          : document.getElementById("main-content");
        target?.focus({ preventScroll: true });
      });
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabIndex={-1}
        ref={box}
      >
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="팝업 닫기"
          >
            ✕
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
