import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const item = "block w-full px-4 py-2.5 text-left text-sm font-semibold transition hover:bg-fg/10 disabled:opacity-50";

// three-dot menu beside your own message: edit or unsend
// leave out onEdit to offer unsend only
export default function MessageMenu({ onEdit, onUnsend }) {
  const [place, setPlace] = useState(null); // where the open menu sits, null = closed
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const open = !!place;

  const close = () => {
    setPlace(null);
    setAsking(false);
    setError("");
  };

  // close on outside click, scroll or resize
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target) && close();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => {
    if (open) return close();
    // fixed to the screen, so a short chat box cannot cut it off
    const at = buttonRef.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(at.right - 176, window.innerWidth - 184));
    setPlace(at.top > 160 ? { left, bottom: window.innerHeight - at.top + 4 } : { left, top: at.bottom + 4 });
  };

  const unsend = async () => {
    setBusy(true);
    const message = await onUnsend();
    setBusy(false);
    if (message) return setError(message);
    close();
  };

  const onKeyDown = (e) => {
    if (e.key !== "Escape" || !open) return;
    e.stopPropagation(); // close the menu, not the chat
    close();
    buttonRef.current?.focus();
  };

  return (
    <div className="shrink-0" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label="Message options"
        aria-expanded={open}
        className={`grid h-8 w-8 place-items-center rounded-full transition hover:bg-fg/10 hover:text-fg ${open ? "bg-fg/10 text-fg" : "text-fg/50"}`}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
          <circle cx="10" cy="4" r="1.7" />
          <circle cx="10" cy="10" r="1.7" />
          <circle cx="10" cy="16" r="1.7" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div ref={menuRef} style={place} className="fixed z-[60] w-44 overflow-hidden rounded-2xl border border-fg/15 bg-ink py-1 text-fg shadow-2xl">
            {asking ? (
              <>
                <p className="px-4 py-2 text-xs text-fg/70">Unsend this message?</p>
                <button type="button" disabled={busy} onClick={unsend} className={`${item} text-red-500`}>
                  {busy ? "Unsending…" : "Yes, unsend"}
                </button>
                <button type="button" disabled={busy} onClick={close} className={item}>
                  Keep
                </button>
                {error && <p className="px-4 py-2 text-xs text-red-500" role="alert">{error}</p>}
              </>
            ) : (
              <>
                {onEdit && (
                  <button type="button" onClick={() => { close(); onEdit(); }} className={item}>
                    Edit
                  </button>
                )}
                <button type="button" onClick={() => setAsking(true)} className={item}>
                  Unsend
                </button>
              </>
            )}
          </div>,
          // stay inside a popup chat if there is one
          buttonRef.current.closest('[role="dialog"]') || document.body,
        )}
    </div>
  );
}