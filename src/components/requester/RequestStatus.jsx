import React, { useState } from "react";
import { Icon } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { requestStages, statusFlow, staffStatuses } from "../../data.js";
import { useRequestHistory, stageDates, stageActors, whenLabel } from "../registrar/historyStore.js";
import { useMyRequests, profileView, submitReceipt, submitCorrection, canCancel } from "./myRequestsStore.js";
import { isGcash, attachmentName, totalLabel } from "../registrar/requestsApi.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";
import RequestChat from "../shared/RequestChat.jsx";
import CancelRequestDialog from "./CancelRequestDialog.jsx";

const stageState = (i, current) => (i < current ? "done" : i === current ? "current" : "todo");

const dot = {
  done: "bg-fg",
  current: "bg-gold ring-[7px] ring-gold/25",
  todo: "border-2 border-fg/25",
};

const statusTone = {
  gold: "bg-accent/15 text-accent",
  green: "bg-leaf/20 text-fg",
  neutral: "bg-fg/10 text-fg/70",
  red: "bg-red-500/15 text-red-500",
};

// statuses not described yet
const fallbackFlow = (st) => ({
  stage: staffStatuses[st]?.stage ?? 1,
  note: "Staff are checking your request and requirements.",
  next: { title: "Processing", text: "After the review, staff start preparing your document. We send you an email when it moves forward." },
});

// how to pay while waiting for payment
function PaymentPanel({ item, onDone }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const when = item.receiptAt
    ? new Date(item.receiptAt).toLocaleString("en-US", { month: "short", day: "2-digit", hour: "numeric", minute: "2-digit" })
    : "";

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const message = await submitReceipt(item.ref, file);
    setBusy(false);
    if (message) return setError(message);
    setFile(null);
    setSent(true);
    onDone();
  };

  return (
    <div className="mt-8 rounded-3xl border border-accent/30 bg-accent/10 p-6">
      <h3 className="font-display text-xl font-semibold">Payment</h3>
      {item.total != null && (
        <p className="mt-2 text-fg/80">
          Amount to pay: <strong className="font-display text-2xl font-semibold tabular-nums text-fg">{totalLabel(item.total)}</strong>
        </p>
      )}
      {!isGcash(item) ? (
        <p className="mt-2 text-fg/80">
          Pay the document fee at the Registrar&rsquo;s Office. Staff confirm your payment and then start preparing your document.
        </p>
      ) : !item.gcashNumber ? (
        <p className="mt-2 text-fg/80">The Registrar will send you the GCash details soon. We email you when they are ready.</p>
      ) : (
        <>
          <p className="mt-2 text-fg/80">Send the document fee through GCash to this account, then upload a screenshot of your receipt.</p>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-fg/55">Account name</dt>
              <dd className="mt-1 break-words text-lg font-semibold">{item.gcashName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-fg/55">GCash number</dt>
              <dd className="mt-1 break-words text-lg font-semibold">{item.gcashNumber}</dd>
            </div>
          </dl>

          {item.paymentNote && !item.receipt && (
            <p className="mt-5 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-500" role="alert">
              The Registrar could not accept your receipt: {item.paymentNote} Please upload a new screenshot.
            </p>
          )}
          {item.receipt && (
            <p className="mt-5 rounded-2xl bg-leaf/20 px-4 py-3 text-sm" role="status">
              Receipt sent{when ? ` on ${when}` : ""}. Waiting for the Registrar to confirm your payment.
            </p>
          )}

          <form onSubmit={send} className="mt-5">
            <label htmlFor="receipt-file" className="block text-sm font-semibold">
              {item.receipt ? "Send a different screenshot" : "Screenshot of your receipt"}
            </label>
            <input
              id="receipt-file"
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(""); }}
              aria-invalid={error ? "true" : undefined}
              className={`mt-2 block w-full text-sm ${error ? "rounded-2xl border border-red-500 bg-red-500/5 p-2" : ""} file:mr-4 file:rounded-full file:border-0 file:bg-fg/10 file:px-5 file:py-2.5 file:text-sm file:font-semibold`}
            />
            <p className="mt-2 text-xs text-fg/60">PNG, JPG or PDF, 5 MB or less.</p>
            <button
              type="submit"
              disabled={busy || !file}
              className="mt-4 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-forest transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send receipt"}
            </button>
            <p className="mt-3 min-h-[1.25rem] text-sm" role={error ? "alert" : "status"} aria-live="polite">
              {error ? <span className="text-red-500">{error}</span> : sent ? "Receipt sent. Thank you!" : ""}
            </p>
          </form>
        </>
      )}
    </div>
  );
}

// shown when a corrected file is needed
function CorrectionPanel({ item, onDone }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = attachmentName(item.file);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const message = await submitCorrection(item.ref, file);
    setBusy(false);
    if (message) return setError(message);
    setFile(null);
    onDone();
  };

  return (
    <div className="mt-8 rounded-3xl border border-red-500/40 bg-red-500/10 p-6" role="region" aria-label="Action needed">
      <h3 className="font-display text-xl font-semibold">Action needed</h3>
      <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-fg/55">What the Registrar asked</p>
      <p className="mt-1 break-words text-lg">
        {item.correction || "Please send a new, clear copy of your attachment."}
      </p>
      {current && <p className="mt-4 text-sm text-fg/70">Your current file: <span className="break-all font-semibold">{current}</span></p>}

      <form onSubmit={send} className="mt-5">
        <label htmlFor="correction-file" className="block text-sm font-semibold">
          Upload the new file
        </label>
        <input
          id="correction-file"
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(""); }}
          aria-invalid={error ? "true" : undefined}
          className={`mt-2 block w-full text-sm ${error ? "rounded-2xl border border-red-500 bg-red-500/5 p-2" : ""} file:mr-4 file:rounded-full file:border-0 file:bg-fg/10 file:px-5 file:py-2.5 file:text-sm file:font-semibold`}
        />
        <p className="mt-2 text-xs text-fg/60">PNG, JPG or PDF, 5 MB or less. It replaces your current file.</p>
        <button
          type="submit"
          disabled={busy || !file}
          className="mt-4 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-forest transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Sending…" : "Send for review"}
        </button>
        <p className="mt-3 min-h-[1.25rem] text-sm" role={error ? "alert" : "status"} aria-live="polite">
          {error ? <span className="text-red-500">{error}</span> : ""}
        </p>
      </form>
    </div>
  );
}

// cancel button, only before processing
function CancelPanel({ item }) {
  const [open, setOpen] = useState(false);

  if (item.status === "Processing") {
    return (
      <p className="mt-8 rounded-2xl bg-fg/[0.05] px-5 py-4 text-sm text-fg/70">
        This request can no longer be cancelled because the Registrar is already processing it.
      </p>
    );
  }
  if (!canCancel(item.status)) return null;

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full border border-red-500/50 px-6 py-3 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
      >
        Cancel request
      </button>
      {open && <CancelRequestDialog item={item} onClose={() => setOpen(false)} onCancelled={() => (window.location.hash = "#my-requests")} />}
    </div>
  );
}

// where the user came from, so Back goes there
export default function RequestStatus({ reference, from }) {
  const { status, rows, profile, reload } = useMyRequests();
  const [correctionSent, setCorrectionSent] = useState(false);
  const user = profileView(profile);
  const found = rows.find((i) => i.ref === reference);
  const item = found && { ...found, tone: staffStatuses[found.status]?.tone || "neutral" };
  const flow = item && (statusFlow[item.status] || fallbackFlow(item.status));
  const fromNotifications = from === "notifications";
  const history = useRequestHistory(item?.ref, { refreshKey: `${item?.status}|${item?.receipt}` });
  const dates = stageDates(history.events, item?.filedAt);
  const actors = stageActors(history.events);

  return (
    <DashboardShell active={fromNotifications ? "Notifications" : "My requests"}>
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{fromNotifications ? "Notifications" : "My requests"}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Request status</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <ProfileMenu user={user} />
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
          <a
            href={fromNotifications ? "#notifications" : "#my-requests"}
            className="inline-flex items-center gap-3 rounded-2xl border border-fg/20 px-6 py-4 text-sm font-semibold transition hover:border-fg/45"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            {fromNotifications ? "Back to notifications" : "Back to my requests"}
          </a>

          {!item ? (
            <p className="mt-8 text-fg/70" role="status">
              {status === "loading" ? "Loading your request..." : "We could not find that request. Go back to your list and pick one."}
            </p>
          ) : (
            <>
              <div className="mt-9 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-3xl font-semibold sm:text-4xl">
                    {item.doc} &middot; {item.copies} {item.copies === 1 ? "copy" : "copies"}
                  </h2>
                  <p className="mt-3 text-fg/65">
                    {item.ref} &middot; Filed {item.filed}
                  </p>
                  {item.total != null && (
                    <p className="mt-2 text-lg">
                      <span className="text-fg/65">Total payment: </span>
                      <strong className="font-semibold tabular-nums">{totalLabel(item.total)}</strong>
                    </p>
                  )}
                  {item.note && (
                    <p className="mt-2 text-sm">
                      <span className="text-fg/65">Your note: </span>
                      <span className="whitespace-pre-wrap break-words">{item.note}</span>
                    </p>
                  )}
                </div>
                <span className={`rounded-full px-5 py-2 text-sm font-semibold ${statusTone[item.tone]}`}>
                  {item.status}
                </span>
              </div>

              {item.status === "Action needed" && (
                <CorrectionPanel
                  item={item}
                  onDone={() => {
                    setCorrectionSent(true);
                    reload();
                  }}
                />
              )}
              {correctionSent && item.status === "Under review" && (
                <p className="mt-8 rounded-2xl bg-leaf/20 px-5 py-4 text-sm" role="status">
                  Your new file was sent. Staff will review your request again and email you when it moves forward.
                </p>
              )}
              {item.status === "Awaiting payment" && <PaymentPanel item={item} onDone={reload} />}
              {item.status === "Cancelled" && (
                <div className="mt-8 rounded-3xl border border-fg/15 bg-fg/[0.04] p-6" role="region" aria-label="Cancelled">
                  <h3 className="font-display text-xl font-semibold">This request was cancelled</h3>
                  <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-fg/55">Your reason</p>
                  <p className="mt-1 break-words text-lg">{item.cancelReason || "No reason given."}</p>
                  <a href="#new-request" className="btn-primary mt-6 inline-flex">File a new request</a>
                </div>
              )}

              {item.status !== "Cancelled" && (
              <ol className="mt-10">
                {requestStages.map((title, i) => {
                  const state = stageState(i, flow.stage);
                  const last = i === requestStages.length - 1;
                  const note = state === "done" ? "Done" : state === "current" ? flow.note : "Waiting";
                  return (
                    <li key={title} className="flex gap-5" aria-current={state === "current" ? "step" : undefined}>
                      <div className="flex w-8 shrink-0 flex-col items-center">
                        <span className={`mt-1 h-8 w-8 shrink-0 rounded-full ${dot[state]}`} />
                        {!last && (
                          <span className={`my-1 w-0.5 flex-1 ${state === "done" ? "bg-fg" : "bg-fg/15"}`} />
                        )}
                      </div>
                      <div className={`min-w-0 ${last ? "" : "pb-8"}`}>
                        <p className="text-lg font-semibold leading-8">{title}</p>
                        <p className="mt-1 text-fg/65">{note}</p>
                        {state !== "todo" && dates[i] && (
                          <p className="mt-0.5 text-sm tabular-nums text-fg/55">{whenLabel(dates[i])}</p>
                        )}
                        {state !== "todo" && actors[i] && (
                          <p className="mt-0.5 text-sm text-fg/55">
                            {actors[i].label} <span className="font-semibold text-fg/80">{actors[i].name}</span>
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              )}

              <div className="flex justify-end">
                <CancelPanel key={item.ref} item={item} />
              </div>

              {item.status !== "Cancelled" && <RequestChat key={item.ref} reference={item.ref} className="mt-10" />}
            </>
          )}
        </section>

        {flow && item?.status !== "Cancelled" && (
          <aside className="glass rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">What happens next</p>
            <h2 className="mt-5 font-display text-3xl font-semibold">{flow.next.title}</h2>
            <p className="mt-5 text-lg leading-relaxed text-fg/85">{flow.next.text}</p>
          </aside>
        )}
      </div>
    </DashboardShell>
  );
}