import { useDraft } from "../../lib/useDraft.js";
import React, { useState } from "react";
import { Icon } from "../shared/Icons.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader, StatusBadge, DelayedBadge, copiesLabel } from "./StaffParts.jsx";
import { useRequestOptions } from "./optionsStore.js";
import { delayOf, daysWord } from "./delay.js";
import { getWorkspace } from "../superadmin/workspace.js";
import { correctionReasons, requestStages, staffStatuses } from "../../data.js";
import { useStaffRequests, useRequestsState, setRequestStatus, sendPaymentInfo, rejectReceipt } from "./staffStore.js";
import { trashRequest } from "./recycleStore.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { loadSavedGcash, saveGcash } from "./savedGcash.js";
import RequestChat from "../shared/RequestChat.jsx";
import { useRequestHistory, stageDates, stageActors, whenLabel } from "./historyStore.js";
import { attachmentName, hasStoredAttachment, attachmentLink, isGcash, totalLabel } from "./requestsApi.js";

const dot = {
  done: "bg-fg",
  current: "bg-gold ring-[7px] ring-gold/25",
  todo: "border-2 border-fg/25",
};
const stageState = (i, current) => (i < current ? "done" : i === current ? "current" : "todo");

export default function StaffRequestDetail({ reference }) {
  const requests = useStaffRequests();
  const { documents } = useRequestOptions();
  const { status: loadStatus, error: loadError } = useRequestsState();
  const ws = getWorkspace();
  const r = requests.find((x) => x.ref === reference);
  const history = useRequestHistory(r?.ref, { refreshKey: `${r?.status}|${r?.receipt}|${r?.gcashNumber}` });
  const dates = stageDates(history.events, r?.filedAt);
  const actors = stageActors(history.events);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useDraft(`asking-${reference}`, false);
  const [reason, setReason] = useDraft(`reason-${reference}`, correctionReasons[0]);
  const [extra, setExtra] = useDraft(`extra-${reference}`, "");
  const [fileError, setFileError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useDraft(`paying-${reference}`, false); // GCash details form
  const [gName, setGName] = useDraft(`gName-${reference}`, "");
  const [gNumber, setGNumber] = useDraft(`gNumber-${reference}`, "");
  const [remember, setRemember] = useState(true); // save the GCash details to my account
  const [checking, setChecking] = useState(false); // confirm the GCash details
  const [rejecting, setRejecting] = useDraft(`rejecting-${reference}`, false); // "send the receipt back" form
  const [rejectNote, setRejectNote] = useDraft(`rejectNote-${reference}`, "");
  const [payErrors, setPayErrors] = useState({}); // red errors for the GCash form
  const [noteError, setNoteError] = useState(""); // red error for the receipt note

  // server checks the step and saves it. true if status changed
  const move = async (to, note = "") => {
    setBusy(true);
    setMessage("");
    const res = await setRequestStatus(r.ref, to, note);
    setBusy(false);
    if (res.error) {
      setMessage(res.error);
      return false;
    }
    setMessage(
      res.mail
        ? `Status changed to ${to}. An email to ${res.mail.to} is on its way.`
        : `Status changed to ${to}. No email address on file, so no email was sent.`,
    );
    return true;
  };

  // shows the result of a payment step. true if it worked
  const finish = (res, done) => {
    if (res.error) {
      setMessage(res.error);
      return false;
    }
    setMessage(
      res.mail
        ? `${done} An email to ${res.mail.to} is on its way.`
        : `${done} No email address on file, so no email was sent.`,
    );
    return true;
  };

  // approve the review and ask for payment (or change GCash details)
  const requestPayment = async (name = "", number = "") => {
    const updating = r.status === "Awaiting payment";
    setBusy(true);
    setMessage("");
    const res = await sendPaymentInfo(r.ref, name, number);
    setBusy(false);
    return finish(res, updating ? "GCash details updated." : "Status changed to Awaiting payment.");
  };
  const openPaymentForm = async () => {
    setGName(r.gcashName || "");
    setGNumber(r.gcashNumber || "");
    setPaying(true);
    setAsking(false);
    setRejecting(false);
    // nothing sent for this request yet, so fill in my saved details
    if (r.gcashName || r.gcashNumber) return;
    const saved = await loadSavedGcash();
    setGName((current) => current || saved.name);
    setGNumber((current) => current || saved.number);
  };
  // double-check the details before anything is sent
  const submitPayment = (e) => {
    e.preventDefault();
    const er = {};
    if (!gName.trim()) er.name = "Enter the GCash account name.";
    if (!gNumber.trim()) er.number = "Enter the GCash number.";
    else if (!/^(09|\+639)\d{9}$/.test(gNumber.replace(/[\s-]/g, ""))) er.number = "Use the format 09171234567 or +639171234567.";
    setPayErrors(er);
    if (er.name) return document.getElementById("gcash-name")?.focus();
    if (er.number) return document.getElementById("gcash-number")?.focus();
    setChecking(true);
  };
  const confirmPayment = async () => {
    setChecking(false);
    const name = gName.trim();
    const number = gNumber.trim();
    if (!(await requestPayment(name, number))) return;
    setPaying(false);
    if (remember && !(await saveGcash(name, number))) {
      setMessage((current) => `${current} Your GCash details could not be saved for next time.`);
    }
  };
  const submitReject = async (e) => {
    e.preventDefault();
    if (!rejectNote.trim()) {
      setNoteError("Tell the requester what is wrong with the receipt.");
      return document.getElementById("receipt-note")?.focus();
    }
    setBusy(true);
    setMessage("");
    const res = await rejectReceipt(r.ref, rejectNote.trim());
    setBusy(false);
    if (finish(res, "Receipt sent back.")) {
      setRejecting(false);
      setRejectNote("");
    }
  };
  // main button. approving asks for payment
  const onPrimary = () => {
    if (info.action.to === "Awaiting payment") return isGcash(r) ? openPaymentForm() : requestPayment();
    return move(info.action.to);
  };

  // correction note: chosen reason plus anything the registrar adds
  const sendCorrection = async (e) => {
    e.preventDefault();
    const other = reason.startsWith("Other");
    if (other && !extra.trim()) return;
    if (await move("Action needed", [other ? "" : reason, extra.trim()].filter(Boolean).join(" "))) {
      setAsking(false);
      setExtra("");
    }
  };

  const confirmDelete = () => {
    trashRequest(r.ref);
    window.location.hash = ws.isSuper ? "#superadmin-requests" : "#staff-recycle";
  };

  // open an attachment or receipt in a new tab
  const openFile = async (path) => {
    setFileError("");
    const win = window.open("", "_blank"); // open first so the browser does not block it
    const res = await attachmentLink(path);
    if (res.error) {
      win?.close();
      return setFileError(res.error);
    }
    if (win) win.location.href = res.url;
    else window.location.href = res.url;
  };

  const info = r && staffStatuses[r.status];
  const late = r ? delayOf(r, documents) : null; // set when past the expected processing days
  const waitingReceipt = !!r && r.status === "Awaiting payment" && isGcash(r) && !r.receipt;
  const receiptTime = r?.receiptAt
    ? new Date(r.receiptAt).toLocaleString("en-US", { month: "short", day: "2-digit", hour: "numeric", minute: "2-digit" })
    : "";
  const looking = !r && (loadStatus === "loading" || loadStatus === "idle");
  const details = r && [
    ["Requester", `${r.student} (${r.type}${r.studentNumber ? `, ${r.studentNumber}` : ""})`],
    ["Email for updates", r.email || "None on file"],
    ...(r && r.status === "Action needed" && r.correction ? [["Correction asked", r.correction]] : []),
    ...(r && r.status === "Cancelled" ? [["Reason for cancelling", r.cancelReason || "No reason given"]] : []),
    ["Payment", r.payment],
    ["Total payment", totalLabel(r.total)],
    ...(isGcash(r) && r.gcashNumber ? [["GCash details sent", `${r.gcashName} · ${r.gcashNumber}`]] : []),
    ...(isGcash(r) && r.status === "Awaiting payment"
      ? [["Receipt", r.receipt ? (
          <span className="inline-flex flex-wrap items-center gap-3">
            <span>Uploaded {receiptTime}</span>
            <button type="button" onClick={() => openFile(r.receipt)} className="rounded-full border border-fg/25 px-4 py-1.5 text-xs font-semibold transition hover:border-fg/50">
              Open receipt
            </button>
          </span>
        ) : "Not uploaded yet"]]
      : []),
    ...(r.status === "Awaiting payment" && r.paymentNote ? [["Receipt sent back", r.paymentNote]] : []),
    ["Attachment", !r.file ? "None uploaded" : hasStoredAttachment(r.file) ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span className="break-all">{attachmentName(r.file)}</span>
        <button type="button" onClick={() => openFile(r.file)} className="rounded-full border border-fg/25 px-4 py-1.5 text-xs font-semibold transition hover:border-fg/50">
          Open file
        </button>
        {fileError && <span className="text-xs text-red-400" role="alert">{fileError}</span>}
      </span>
    ) : r.file],
    ...(r.note ? [["Note from requester", <span className="whitespace-pre-wrap">{r.note}</span>]] : []),
    ["Filed", r.filed],
  ];

  return (
    <DashboardShell active="Requests" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow="Requests" title="Review request" />

      <div className="mt-8 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
          <a
            href={`${ws.base}-requests`}
            className="inline-flex items-center gap-3 rounded-2xl border border-fg/20 px-6 py-4 text-sm font-semibold transition hover:border-fg/45"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            Back to requests
          </a>

          {!r ? (
            <p className="mt-8 text-fg/70" role={loadError ? "alert" : "status"}>
              {looking
                ? "Loading the request…"
                : loadError || "We could not find that request. Go back to the list and pick one."}
            </p>
          ) : (
            <>
              <div className="mt-9 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-3xl font-semibold sm:text-4xl">
                    {r.doc} &middot; {copiesLabel(r.copies)}
                  </h2>
                  <p className="mt-3 text-fg/65">{r.ref}</p>
                </div>
                <span className="flex flex-col items-end gap-2">
                  <StatusBadge status={r.status} />
                  <DelayedBadge info={late} />
                </span>
              </div>

              <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                {details.map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-widest text-fg/55">{k}</dt>
                    <dd className="mt-1 break-words text-lg">{v}</dd>
                  </div>
                ))}
              </dl>

              {r.status !== "Cancelled" && (
              <ol className="mt-10 border-t border-fg/10 pt-9">
                {requestStages.map((title, i) => {
                  const state = stageState(i, info.stage);
                  const last = i === requestStages.length - 1;
                  return (
                    <li key={title} className="flex gap-5" aria-current={state === "current" ? "step" : undefined}>
                      <div className="flex w-8 shrink-0 flex-col items-center">
                        <span className={`mt-1 h-8 w-8 shrink-0 rounded-full ${state === "current" && late ? "bg-red-500 ring-[7px] ring-red-500/25" : dot[state]}`} />
                        {!last && <span className={`my-1 w-0.5 flex-1 ${state === "done" ? "bg-fg" : "bg-fg/15"}`} />}
                      </div>
                      <div className={`min-w-0 ${last ? "" : "pb-7"}`}>
                        <p className="text-lg font-semibold leading-8">{title}</p>
                        <p className="mt-1 text-fg/65">
                          {state === "done" ? "Done" : state === "current" ? info.note : "Waiting"}
                        </p>
                        {state === "current" && late && (
                          <p className="mt-1 text-sm font-semibold text-red-500">
                            Delayed: {daysWord(late.late)} past the expected {daysWord(late.allowed)}.
                          </p>
                        )}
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

              {r.status !== "Cancelled" && <RequestChat key={r.ref} reference={r.ref} staffView className="mt-10" />}

              <div className="mt-10 border-t border-fg/10 pt-9">
                <h3 className="font-display text-xl font-semibold">History</h3>
                {history.status === "error" && (
                  <p className="mt-3 text-sm text-red-500" role="alert">
                    {history.error}
                  </p>
                )}
                {history.status === "ready" && history.events.length === 0 && (
                  <p className="mt-3 text-sm text-fg/65">No changes have been recorded yet.</p>
                )}
                <ul className="mt-2">
                  {[...history.events].reverse().map((e) => (
                    <li key={e.id} className="border-b border-fg/10 py-4 last:border-b-0">
                      <p className="font-semibold">
                        {!e.changed ? e.note || e.to : e.from ? `${e.from} → ${e.to}` : `Filed as ${e.to}`}
                      </p>
                      {e.changed && e.note && <p className="mt-1 text-sm text-fg/75">{e.note}</p>}
                      <p className="mt-1 text-sm text-fg/65">
                        {e.by ? (
                          <>
                            {e.by.name} <span className="text-fg/50">({e.by.id})</span>
                          </>
                        ) : (
                          "Recorded automatically"
                        )}{" "}
                        · <time dateTime={e.at} className="tabular-nums">{whenLabel(e.at)}</time>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>

        {r && (
          <aside className="glass rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Next step</p>
            <h2 className="mt-5 font-display text-3xl font-semibold">{info.action ? info.action.label : r.status === "Cancelled" ? "Cancelled" : "All done"}</h2>
            <p className="mt-4 text-lg leading-relaxed text-fg/85">{info.note}</p>

            <div className="mt-8 flex flex-col gap-3">
              {info.action && (
                <button
                  type="button"
                  disabled={busy || waitingReceipt}
                  onClick={onPrimary}
                  className="rounded-full bg-brand-gradient px-6 py-4 text-base font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60"
                >
                  {info.action.label}
                </button>
              )}
              {info.alt && !asking && (
                <button
                  type="button"
                  onClick={() => setAsking(true)}
                  className="rounded-full border border-fg/30 px-6 py-4 text-base font-semibold transition hover:border-fg/60"
                >
                  {info.alt.label}
                </button>
              )}
              {r.status === "Awaiting payment" && isGcash(r) && (
                <>
                  {r.receipt && !rejecting && (
                    <button
                      type="button"
                      onClick={() => { setRejecting(true); setPaying(false); setAsking(false); }}
                      className="rounded-full border border-fg/30 px-6 py-4 text-base font-semibold transition hover:border-fg/60"
                    >
                      Ask for a new receipt
                    </button>
                  )}
                  {!paying && (
                    <button
                      type="button"
                      onClick={openPaymentForm}
                      className="rounded-full border border-fg/30 px-6 py-4 text-base font-semibold transition hover:border-fg/60"
                    >
                      Change GCash details
                    </button>
                  )}
                </>
              )}
            </div>
            {waitingReceipt && (
              <p className="mt-4 text-sm text-fg/75">Waiting for the requester to upload the receipt before you can confirm the payment.</p>
            )}

            {paying && (
              <form onSubmit={submitPayment} noValidate className="mt-6 rounded-3xl border border-fg/20 bg-fg/[0.03] p-5">
                <h3 className="font-display text-xl font-semibold">GCash details for the requester</h3>
                <label htmlFor="gcash-name" className="mt-4 block text-sm font-semibold">Account name</label>
                <input
                  id="gcash-name"
                  value={gName}
                  onChange={(e) => {
                    setGName(e.target.value);
                    setPayErrors((x) => ({ ...x, name: undefined }));
                  }}
                  placeholder="e.g. College of St. Catherine"
                  aria-invalid={payErrors.name ? "true" : undefined}
                  aria-describedby={payErrors.name ? "gcash-name-error" : undefined}
                  className={`mt-1.5 w-full rounded-2xl border bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 ${
                    payErrors.name ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/30" : "border-fg/25 focus:border-accent"
                  }`}
                />
                {payErrors.name && <p id="gcash-name-error" role="alert" className="mt-2 text-sm text-red-500">{payErrors.name}</p>}
                <label htmlFor="gcash-number" className="mt-4 block text-sm font-semibold">GCash number</label>
                <input
                  id="gcash-number"
                  inputMode="tel"
                  value={gNumber}
                  onChange={(e) => {
                    setGNumber(e.target.value);
                    setPayErrors((x) => ({ ...x, number: undefined }));
                  }}
                  placeholder="e.g. 0917 123 4567"
                  aria-invalid={payErrors.number ? "true" : undefined}
                  aria-describedby={payErrors.number ? "gcash-number-error" : undefined}
                  className={`mt-1.5 w-full rounded-2xl border bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 ${
                    payErrors.number ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/30" : "border-fg/25 focus:border-accent"
                  }`}
                />
                {payErrors.number && <p id="gcash-number-error" role="alert" className="mt-2 text-sm text-red-500">{payErrors.number}</p>}
                <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 shrink-0 rounded accent-accent" />
                  Save this name and number for next time
                </label>
                <p className="mt-3 text-xs text-fg/70">
                  {r.status === "Awaiting payment"
                    ? `We email the new details to ${r.email || "the requester (no email on file)"}.`
                    : `We email these to ${r.email || "the requester (no email on file)"} and move the request to Awaiting payment.`}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="submit" disabled={busy} className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60">
                    {r.status === "Awaiting payment" ? "Save and email details" : "Send details and ask for payment"}
                  </button>
                  <button type="button" onClick={() => setPaying(false)} className="rounded-full border border-fg/30 px-6 py-3 text-sm font-semibold transition hover:border-fg/60">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {rejecting && (
              <form onSubmit={submitReject} noValidate className="mt-6 rounded-3xl border border-fg/20 bg-fg/[0.03] p-5">
                <label htmlFor="receipt-note" className="font-display text-xl font-semibold">What is wrong with the receipt?</label>
                <textarea
                  id="receipt-note"
                  rows={3}
                  value={rejectNote}
                  onChange={(e) => {
                    setRejectNote(e.target.value);
                    setNoteError("");
                  }}
                  placeholder="e.g. The amount does not match the document fee."
                  aria-invalid={noteError ? "true" : undefined}
                  aria-describedby={noteError ? "receipt-note-error" : undefined}
                  className={`mt-3 w-full rounded-2xl border bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 ${
                    noteError ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/30" : "border-fg/25 focus:border-accent"
                  }`}
                />
                {noteError && <p id="receipt-note-error" role="alert" className="mt-2 text-sm text-red-500">{noteError}</p>}
                <p className="mt-3 text-xs text-fg/70">
                  We email this to {r.email || "the requester (no email on file)"} and ask for a new screenshot. The request stays in Awaiting payment.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="submit" disabled={busy} className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60">
                    Send back
                  </button>
                  <button type="button" onClick={() => setRejecting(false)} className="rounded-full border border-fg/30 px-6 py-3 text-sm font-semibold transition hover:border-fg/60">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {asking && (
              <form onSubmit={sendCorrection} className="mt-6 rounded-3xl border border-fg/20 bg-fg/[0.03] p-5">
                <fieldset>
                  <legend className="font-display text-xl font-semibold">What needs to be fixed?</legend>
                  <div className="mt-4 space-y-2">
                    {correctionReasons.map((c) => (
                      <label key={c} className="flex cursor-pointer items-start gap-3 text-sm leading-snug text-fg/90">
                        <input
                          type="radio"
                          name="reason"
                          checked={reason === c}
                          onChange={() => setReason(c)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label htmlFor="correction-note" className="mt-4 block text-sm font-semibold">
                  Extra note for the requester {reason.startsWith("Other") ? "" : "(optional)"}
                </label>
                <textarea
                  id="correction-note"
                  rows={3}
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                  required={reason.startsWith("Other")}
                  placeholder="e.g. Photo the whole page in good light."
                  className="mt-1.5 w-full rounded-2xl border border-fg/25 bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 focus:border-accent"
                />
                <p className="mt-3 text-xs text-fg/70">
                  We email this to {r.email || "the requester (no email on file)"} and move the request to Action needed.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="submit" disabled={busy} className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60">
                    Send correction request
                  </button>
                  <button type="button" onClick={() => setAsking(false)} className="rounded-full border border-fg/30 px-6 py-3 text-sm font-semibold transition hover:border-fg/60">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="mt-6 text-sm font-semibold text-fg/75 underline-offset-4 hover:text-fg hover:underline"
            >
              Delete this request
            </button>

            <p className="mt-4 min-h-[1.5rem] text-sm text-accent" role="status" aria-live="polite">
              {message}
            </p>
          </aside>
        )}
      </div>
      {checking && r && (
        <ConfirmDialog
          title="Are these GCash details correct?"
          confirmLabel="Yes, send"
          confirmDisabled={busy}
          onConfirm={confirmPayment}
          onClose={() => setChecking(false)}
        >
          <p>
            Account name: <strong className="break-words text-fg">{gName.trim()}</strong>
          </p>
          <p>
            GCash number: <strong className="break-words text-fg">{gNumber.trim()}</strong>
          </p>
          <p>These will be sent to {r.email || "the requester (no email on file)"}.</p>
        </ConfirmDialog>
      )}
      {deleting && r && (
        <ConfirmDialog title="Move this request to the recycle bin?" confirmLabel="Move to recycle bin" onConfirm={confirmDelete} onClose={() => setDeleting(false)}>
          <p>
            <strong className="text-fg">{r.ref}</strong> · {r.doc} for {r.student}
          </p>
          <p>Your name and the time are recorded. {ws.isSuper ? "It can be restored from the registrar’s recycle bin." : "You can restore it from the recycle bin."}</p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}