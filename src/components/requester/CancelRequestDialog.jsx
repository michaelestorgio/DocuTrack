import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cancelReasons, CANCEL_OTHER } from "../../data.js";
import { cancelRequest } from "./myRequestsStore.js";

// pick a reason then confirm
export default function CancelRequestDialog({ item, onClose, onCancelled }) {
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keepRef = useRef(null);

  useEffect(() => {
    keepRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  const isOther = reason === CANCEL_OTHER;
  const final = isOther ? `${CANCEL_OTHER}: ${other.trim()}` : reason;
  const ready = !!reason && (!isOther || other.trim().length > 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const message = await cancelRequest(item.ref, final);
    if (message) {
      setBusy(false);
      return setError(message);
    }
    onCancelled();
  };

  // drawn on the page so it is centered
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} aria-hidden="true" />
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cancel-title"
        onSubmit={submit}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-fg/15 bg-ink p-6 text-fg shadow-2xl sm:p-8"
      >
        <h2 id="cancel-title" className="font-display text-2xl font-semibold">Cancel this request?</h2>
        <p className="mt-2 text-sm text-fg/70">
          {item.doc} &middot; {item.ref}
        </p>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Why are you cancelling?</legend>
          <div className="mt-3 space-y-2">
            {[...cancelReasons, CANCEL_OTHER].map((r) => {
              const on = reason === r;
              return (
                <label
                  key={r}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                    on ? "border-accent bg-accent/10" : "border-fg/15 hover:border-fg/40"
                  }`}
                >
                  <input type="radio" name="cancel-reason" value={r} checked={on} onChange={() => setReason(r)} className="h-4 w-4 accent-[#e0b03c]" />
                  <span>{r === CANCEL_OTHER ? "Other (tell us why)" : r}</span>
                </label>
              );
            })}
          </div>
          {isOther && (
            <div className="mt-3">
              <label htmlFor="cancel-other" className="sr-only">Your reason</label>
              <textarea
                id="cancel-other"
                value={other}
                onChange={(e) => { setOther(e.target.value); setError(""); }}
                aria-invalid={error && !other.trim() ? "true" : undefined}
                maxLength={250}
                rows={3}
                autoFocus
                placeholder="Write your reason"
                className={`w-full rounded-2xl border bg-fg/[0.04] px-4 py-3 text-sm text-fg placeholder:text-fg/45 outline-none focus:ring-2 ${
                  error && !other.trim() ? "border-red-500 focus:ring-red-500/30" : "border-fg/20 focus:ring-accent/40"
                }`}
              />
            </div>
          )}
        </fieldset>

        <p className="mt-5 text-sm text-fg/65">
          The request, your attachment and its messages will be removed. This cannot be undone. If you still need the document, you will have to file a new request.
        </p>
        <p className="mt-3 min-h-[1.25rem] text-sm text-red-500" role="alert" aria-live="polite">{error}</p>

        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <button
            ref={keepRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-fg/25 px-6 py-3 text-sm font-semibold transition hover:border-fg/50 disabled:opacity-50"
          >
            Keep request
          </button>
          <button
            type="submit"
            disabled={!ready || busy}
            className="rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}