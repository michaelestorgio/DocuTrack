import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDraft } from "../../lib/useDraft.js";
import { submitFeedback } from "./myRequestsStore.js";
import { SERVICE_QUESTIONS, SYSTEM_QUESTIONS } from "../../lib/feedbackQuestions.js";

const WORDS = ["Poor", "Fair", "Good", "Very good", "Excellent"];

// five clickable stars
function Stars({ label, value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const onKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(5, (value || 0) + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(1, (value || 2) - 1));
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-fg/10 bg-fg/[0.03] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <p className="text-sm leading-snug sm:flex-1">{label}</p>
      <div className="flex shrink-0 items-center gap-2">
        <div role="radiogroup" aria-label={label} onKeyDown={onKey} onMouseLeave={() => setHover(0)} className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} ${n === 1 ? "star" : "stars"}, ${WORDS[n - 1]}`}
              tabIndex={value === n || (!value && n === 1) ? 0 : -1}
              onClick={() => onChange(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-md p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <svg viewBox="0 0 24 24" className={`h-7 w-7 transition ${n <= shown ? "text-accent" : "text-fg/30"}`} fill={n <= shown ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
              </svg>
            </button>
          ))}
        </div>
        <span className="w-[4.5rem] text-xs text-fg/65" aria-live="polite">{shown ? WORDS[shown - 1] : ""}</span>
      </div>
    </div>
  );
}

// feedback after a request is completed
export default function FeedbackDialog({ item, onClose, onSaved }) {
  // answers are saved per request in the tab
  const [draft, setDraft, resetDraft] = useDraft(`feedback-${item.ref}`, {
    service: SERVICE_QUESTIONS.map(() => 0),
    system: SYSTEM_QUESTIONS.map(() => 0),
    comment: "",
  });
  const { service, system, comment } = draft;
  const setService = (list) => setDraft((d) => ({ ...d, service: list }));
  const setSystem = (list) => setDraft((d) => ({ ...d, system: list }));
  const setComment = (text) => setDraft((d) => ({ ...d, comment: text }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  const set = (list, setList, i) => (v) => setList(list.map((x, j) => (j === i ? v : x)));
  const left = [...service, ...system].filter((v) => !v).length;
  const ready = left === 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const message = await submitFeedback(item.ref, service, system, comment.trim());
    if (message) {
      setBusy(false);
      return setError(message);
    }
    resetDraft(); // sent, so clear the draft
    onSaved();
  };

  // only the questions scroll
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !busy && onClose()} aria-hidden="true" />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        onSubmit={submit}
        className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-fg/15 bg-ink text-fg shadow-2xl"
      >
        <div className="shrink-0 border-b border-fg/10 px-6 py-5 sm:px-8">
          <h2 id="feedback-title" className="font-display text-2xl font-semibold">How was your experience?</h2>
          <p className="mt-1 text-sm text-fg/70">
            {item.doc} &middot; {item.ref}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8">
          <fieldset>
            <legend className="font-display text-lg font-semibold">The Registrar's Office service</legend>
            <div className="mt-3 space-y-2">
              {SERVICE_QUESTIONS.map((q, i) => (
                <Stars key={q} label={q} value={service[i]} onChange={set(service, setService, i)} />
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="font-display text-lg font-semibold">The DocuTrack system</legend>
            <div className="mt-3 space-y-2">
              {SYSTEM_QUESTIONS.map((q, i) => (
                <Stars key={q} label={q} value={system[i]} onChange={set(system, setSystem, i)} />
              ))}
            </div>
          </fieldset>

          <div className="mt-6">
            <label htmlFor="feedback-comment" className="text-sm font-semibold">
              Comments <span className="font-normal text-fg/60">(optional)</span>
            </label>
            <textarea
              id="feedback-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Tell us what went well or what we can improve"
              className="mt-2 w-full resize-none rounded-2xl border border-fg/20 bg-fg/[0.04] px-4 py-3 text-sm text-fg placeholder:text-fg/45 outline-none focus:ring-2 focus:ring-accent/40"
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-fg/10 px-6 py-4 sm:px-8">
          {error && <p className="mb-3 text-sm text-red-500" role="alert">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg/65" role="status">{left > 0 ? `${left} ${left === 1 ? "question" : "questions"} left` : "All answered"}</p>
            <div className="flex flex-wrap justify-end gap-3">
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                disabled={busy}
                className="rounded-full border border-fg/25 px-6 py-3 text-sm font-semibold transition hover:border-fg/50 disabled:opacity-50"
              >
                Not now
              </button>
              <button type="submit" disabled={!ready || busy} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}