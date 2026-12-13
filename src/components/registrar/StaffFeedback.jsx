import React, { useEffect, useState } from "react";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { supabase } from "../../lib/supabase.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { clearFeedback } from "./recycleStore.js";
import { getWorkspace } from "../superadmin/workspace.js";
import { SERVICE_QUESTIONS, SYSTEM_QUESTIONS } from "../../lib/feedbackQuestions.js";

const dateLabel = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// what an average out of 5 means in words
export function ratingWord(v) {
  if (v == null || Number.isNaN(Number(v))) return "";
  const n = Number(v);
  return n >= 4.2 ? "Excellent" : n >= 3.4 ? "Very good" : n >= 2.6 ? "Good" : n >= 1.8 ? "Fair" : "Poor";
}

function Stars({ value, size = "h-5 w-5" }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1))); // partly filled stars for averages like 4.3
        return (
          <span key={n} className={`relative inline-block ${size}`}>
            <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full text-fg/25" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
            </svg>
            <span className="absolute inset-0 overflow-hidden text-accent" style={{ width: `${fill * 100}%` }}>
              <svg viewBox="0 0 24 24" className={`${size} max-w-none`} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.2Z" />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Score({ label, value }) {
  return (
    <div className="rounded-3xl border border-fg/10 bg-fg/[0.04] p-5">
      <p className="text-sm text-fg/70">{label}</p>
      <p className="mt-2 font-display text-5xl font-medium tabular-nums">
        {value == null ? "–" : Number(value).toFixed(1)}
        <span className="ml-1 text-lg text-fg/55">/ 5</span>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={Number(value) || 0} />
        {value != null && <span className="text-sm font-semibold text-accent">{ratingWord(value)}</span>}
      </div>
    </div>
  );
}

function Breakdown({ title, questions, averages }) {
  return (
    <div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <ul className="mt-3 space-y-4">
        {questions.map((q, i) => {
          const v = averages?.[i];
          return (
            <li key={q}>
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="min-w-0">{q}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {v == null ? "–" : Number(v).toFixed(1)}
                  {v != null && <span className="ml-2 font-normal text-fg/65">{ratingWord(v)}</span>}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fg/10">
                <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${v == null ? 0 : (Number(v) / 5) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// overview section: everyone's feedback in total
// uses feedback_summary() in supabase/feedback.sql
export default function StaffFeedback() {
  const [state, setState] = useState({ status: "loading", data: null, error: "" });

  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!supabase) return setState({ status: "error", data: null, error: "Supabase is not set up." });
    const { data, error } = await supabase.rpc("feedback_summary");
    setState(
      error
        ? { status: "error", data: null, error: /feedback_summary|does not exist|schema cache/i.test(error.message || "") ? "Feedback is not set up yet. Run supabase/feedback.sql in Supabase." : error.message }
        : { status: "ready", data, error: "" },
    );
  };

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const { status, data, error } = state;
  const total = data?.total ?? 0;
  // comments, newest first, four at a time
  const comments = data?.recent || [];
  const paged = usePaged(comments, comments.length, 4, "feedback-comments-page");
  const responses = `${total} ${total === 1 ? "response" : "responses"}`;
  const bin = getWorkspace().isSuper ? "superadmins\u2019 recycle bin" : "recycle bin";

  const clear = async () => {
    setClearing(true);
    const res = await clearFeedback();
    setClearing(false);
    setConfirming(false);
    setMessage(res.error || `Feedback cleared. You can restore it from the ${bin}.`);
    load();
  };

  return (
    <>
    <section aria-labelledby="feedback-heading" className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-3">
        <div>
          <p className="eyebrow !text-[11px]">What requesters say</p>
          <h2 id="feedback-heading" className="mt-2 font-display text-3xl font-semibold">User feedback</h2>
        </div>
        {status === "ready" && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-sm text-fg/65 tabular-nums">
              <span className="font-semibold text-fg">{total}</span> {total === 1 ? "response" : "responses"}
            </p>
            {total > 0 && (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="rounded-full border border-red-500/50 px-4 py-1.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      <p className="text-sm text-accent" role="status" aria-live="polite">
        {message}
      </p>

      {status === "loading" && <p className="mt-6 text-sm text-fg/65" role="status">Loading feedback…</p>}
      {status === "error" && (
        <p role="alert" className="mt-6 rounded-2xl bg-fg/[0.05] px-6 py-4 text-sm text-fg/80">
          {error}{" "}
          <button type="button" onClick={load} className="font-semibold text-accent hover:underline">
            Try again
          </button>
        </p>
      )}
      {status === "ready" && total === 0 && (
        <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
          No feedback yet. Requesters can rate a request once it is completed.
        </p>
      )}

      {status === "ready" && total > 0 && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Score label="Service of the Registrar's Office" value={data.avg_service} />
            <Score label="DocuTrack system" value={data.avg_system} />
          </div>
          <p className="mt-3 text-xs text-fg/60">
            Scale: 4.2–5.0 Excellent · 3.4–4.1 Very good · 2.6–3.3 Good · 1.8–2.5 Fair · 1.0–1.7 Poor
          </p>

          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Breakdown title="Service, by question" questions={SERVICE_QUESTIONS} averages={data.service_questions} />
            <Breakdown title="System, by question" questions={SYSTEM_QUESTIONS} averages={data.system_questions} />
          </div>

          {comments.length > 0 && (
            <div className="mt-8">
              <h3 className="font-display text-lg font-semibold">Comments</h3>
              <ul className="mt-3 space-y-3">
                {paged.rows.map((c) => (
                  <li key={c.ref} className="rounded-2xl border border-fg/10 bg-fg/[0.03] px-5 py-4">
                    <p className="whitespace-pre-line break-words text-sm leading-relaxed">{c.comment}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg/60">
                      <span className="tabular-nums">{c.ref}</span>
                      <span>{dateLabel(c.created_at)}</span>
                      <span className="inline-flex items-center gap-1.5">Service <Stars value={c.service_rating} size="h-3.5 w-3.5" /></span>
                      <span className="inline-flex items-center gap-1.5">System <Stars value={c.system_rating} size="h-3.5 w-3.5" /></span>
                    </p>
                  </li>
                ))}
              </ul>
              <Pager paged={paged} label="comments" />
            </div>
          )}
        </>
      )}
    </section>
    {/* outside the section, so the dialog covers the whole screen */}
    {confirming && (
      <ConfirmDialog
        title="Clear all feedback?"
        confirmLabel="Yes, clear"
        confirmDisabled={clearing}
        onConfirm={clear}
        onClose={() => setConfirming(false)}
      >
        <p>
          All <strong className="text-fg">{responses}</strong>, including ratings and comments, will be moved to the {bin}. You can restore them from there.
        </p>
      </ConfirmDialog>
    )}
    </>
  );
}