import { useDraft } from "../../lib/useDraft.js";
import { usePaged, Pager } from "../shared/Pager.jsx";
import React, { useEffect, useState } from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader, UndoNotice } from "./StaffParts.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { trashOption, trashOptions, trashAllOptions } from "./recycleStore.js";
import { useSelection, RowCheck, SelectBar, deleteSelectedClass } from "../shared/Selection.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { useStaffRequests, payKey } from "./staffStore.js";
import { useRequestOptions, useOptionsState, loadOptions, activeOf, setOptionEnabled, addOption, editOption } from "./optionsStore.js";
import { useHelp, loadHelp, addHelpItem, editHelpItem, deleteHelpItem, setHelpEnabled } from "./helpStore.js";

const field =
  "w-full rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 py-3 text-sm text-fg placeholder:text-fg/40 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";

const fieldError = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";
const bad = (e) => (e ? fieldError : "");

// checks one option before it is saved. returns { title, fee, days } messages
function checkOption(kind, { title, fee, days }, noun) {
  const er = {};
  if (!String(title).trim()) er.title = `Enter a name for the ${noun}.`;
  if (kind === "documents") {
    if (String(fee).trim() !== "" && !(Number(fee) >= 0)) er.fee = "Enter a fee of 0 or more.";
    if (String(days).trim() !== "" && !(Number.isInteger(Number(days)) && Number(days) >= 1)) er.days = "Enter a whole number of 1 or more.";
  }
  return er;
}

// red error line under a field
function FieldError({ id, children }) {
  return children ? (
    <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-red-500">
      {children}
    </p>
  ) : null;
}

function Switch({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      title={disabled ? "Keep at least one option on" : undefined}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
        on ? "bg-brand-gradient" : "bg-fg/20"
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`}
      />
    </button>
  );
}

// fee and days inputs, same style as the name input
function DocumentNumbers({ id, fee, setFee, days, setDays, errors = {}, clear = () => {} }) {
  return (
    <>
      <div>
        <label htmlFor={`${id}-fee`} className="sr-only">
          Fee per copy in pesos
        </label>
        <input id={`${id}-fee`} type="number" min="0" step="0.01" value={fee} onChange={(e) => { setFee(e.target.value); clear("fee"); }} placeholder="Fee per copy (₱)"
          aria-invalid={errors.fee ? "true" : undefined} aria-describedby={errors.fee ? `${id}-fee-error` : undefined} className={`${field} ${bad(errors.fee)}`} />
        <FieldError id={`${id}-fee`}>{errors.fee}</FieldError>
      </div>
      <div>
        <label htmlFor={`${id}-days`} className="sr-only">
          Processing time in working days
        </label>
        <input id={`${id}-days`} type="number" min="1" step="1" value={days} onChange={(e) => { setDays(e.target.value); clear("days"); }} placeholder="Processing (working days)"
          aria-invalid={errors.days ? "true" : undefined} aria-describedby={errors.days ? `${id}-days-error` : undefined} className={`${field} ${bad(errors.days)}`} />
        <FieldError id={`${id}-days`}>{errors.days}</FieldError>
      </div>
    </>
  );
}

function AddForm({ kind, noun, withText, onAdd }) {
  const [title, setTitle] = useDraft(`add-${kind}-title`, "");
  const [text, setText] = useDraft(`add-${kind}-text`, "");
  const [fee, setFee] = useDraft(`add-${kind}-fee`, "");
  const [days, setDays] = useDraft(`add-${kind}-days`, "");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const clear = (key) => errors[key] && setErrors((x) => ({ ...x, [key]: undefined, form: undefined }));

  const submit = async (e) => {
    e.preventDefault();
    const er = checkOption(kind, { title, fee, days }, noun);
    if (Object.keys(er).length) {
      setErrors(er);
      const first = er.title ? `add-${kind}` : er.fee ? "add-fee" : "add-days";
      return document.getElementById(first)?.focus();
    }
    setBusy(true);
    const res = await addOption(kind, { title, text, fee, days });
    setBusy(false);
    if (!res.ok) {
      // a name problem (like a repeated name) belongs to the name field
      setErrors(/name/i.test(res.error) ? { title: res.error } : { form: res.error });
      return /name/i.test(res.error) && document.getElementById(`add-${kind}`)?.focus();
    }
    setTitle("");
    setText("");
    setFee("");
    setDays("");
    setErrors({});
    onAdd?.();
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 border-t border-fg/10 pt-6">
      <div className={`grid gap-3 ${kind === "documents" ? "md:grid-cols-[1fr_1.4fr]" : withText ? "md:grid-cols-[1fr_1.4fr_auto]" : "md:grid-cols-[1fr_auto]"}`}>
        <div>
          <label htmlFor={`add-${kind}`} className="sr-only">
            New {noun} name
          </label>
          <input
            id={`add-${kind}`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clear("title");
            }}
            placeholder={`New ${noun}`}
            aria-invalid={errors.title ? "true" : undefined}
            aria-describedby={errors.title ? `add-${kind}-error` : undefined}
            className={`${field} ${bad(errors.title)}`}
          />
          <FieldError id={`add-${kind}`}>{errors.title}</FieldError>
        </div>
        {withText && (
          <div>
            <label htmlFor={`add-${kind}-text`} className="sr-only">
              Short description
            </label>
            <input
              id={`add-${kind}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Short description (optional)"
              className={field}
            />
          </div>
        )}
        <button type="submit" disabled={busy} className={`btn-outline !px-6 !py-3 disabled:opacity-50 ${kind === "documents" ? "order-last md:col-span-2 md:justify-self-end" : ""}`}>
          Add {noun}
        </button>
        {kind === "documents" && <DocumentNumbers id="add" fee={fee} setFee={setFee} days={days} setDays={setDays} errors={errors} clear={clear} />}
      </div>
      {errors.form && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {errors.form}
        </p>
      )}
    </form>
  );
}

// form that replaces the row while editing
function RowEditor({ kind, option, noun, withText, onDone }) {
  const [title, setTitle, resetTitle] = useDraft(`edit-${option.id}-title`, option.title);
  const [text, setText, resetText] = useDraft(`edit-${option.id}-text`, option.text || "");
  const [fee, setFee, resetFee] = useDraft(`edit-${option.id}-fee`, option.fee ?? "");
  const [days, setDays, resetDays] = useDraft(`edit-${option.id}-days`, option.days ?? "");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const clear = (key) => errors[key] && setErrors((x) => ({ ...x, [key]: undefined, form: undefined }));

  // saving or cancelling drops the unsaved text
  const close = (saved) => {
    resetTitle();
    resetText();
    resetFee();
    resetDays();
    onDone(saved);
  };

  const save = async (e) => {
    e.preventDefault();
    const er = checkOption(kind, { title, fee, days }, noun);
    if (Object.keys(er).length) {
      setErrors(er);
      const first = er.title ? `edit-${kind}-${option.id}` : er.fee ? `edit-${option.id}-fee` : `edit-${option.id}-days`;
      return document.getElementById(first)?.focus();
    }
    setBusy(true);
    const res = await editOption(kind, option.id, { title, text, fee, days });
    setBusy(false);
    if (!res.ok) {
      setErrors(/name/i.test(res.error) ? { title: res.error } : { form: res.error });
      return /name/i.test(res.error) && document.getElementById(`edit-${kind}-${option.id}`)?.focus();
    }
    close(true);
  };

  return (
    <form onSubmit={save} noValidate className="w-full">
      <div className={`grid gap-3 ${withText ? "md:grid-cols-[1fr_1.4fr]" : ""}`}>
        <div>
          <label htmlFor={`edit-${kind}-${option.id}`} className="sr-only">
            {noun} name
          </label>
          <input id={`edit-${kind}-${option.id}`} value={title} onChange={(e) => { setTitle(e.target.value); clear("title"); }} autoFocus
            aria-invalid={errors.title ? "true" : undefined} aria-describedby={errors.title ? `edit-${kind}-${option.id}-error` : undefined} className={`${field} ${bad(errors.title)}`} />
          <FieldError id={`edit-${kind}-${option.id}`}>{errors.title}</FieldError>
        </div>
        {withText && (
          <div>
            <label htmlFor={`edit-${kind}-${option.id}-text`} className="sr-only">
              Short description
            </label>
            <input
              id={`edit-${kind}-${option.id}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Short description (optional)"
              className={field}
            />
          </div>
        )}
        {kind === "documents" && (
          <DocumentNumbers id={`edit-${option.id}`} fee={fee} setFee={setFee} days={days} setDays={setDays} errors={errors} clear={clear} />
        )}
      </div>
      {errors.form && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      <p className="mt-3 text-xs text-fg/60">Requests that were already filed keep the name they were filed with.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-primary !px-6 !py-3 disabled:opacity-50">
          Save changes
        </button>
        <button type="button" onClick={() => close(false)} className="btn-outline !px-6 !py-3">
          Cancel
        </button>
      </div>
    </form>
  );
}

// every word typed must be in the item text
const matches = (query, ...parts) => {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hay = parts.map((p) => String(p ?? "")).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
};

function Group({ kind, title, hint, noun, withText, items, usage, onDelete, onDeleteAll, onDeleteSelected, onSaved, query = "" }) {
  const onCount = activeOf(items).length;
  const [editing, setEditing] = useDraft(`editing-${kind}`, null);
  // search box filters this list. "Delete all" still means every item
  const rows = query.trim() ? items.filter((o) => matches(query, o.title, o.text, o.fee, o.days)) : items;
  const paged = usePaged(rows, query, 4, `page-${kind}`);
  const sel = useSelection(rows, paged.rows, (o) => o.id);
  return (
    <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow !text-[11px]">{hint}</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-sm text-fg/65 tabular-nums">
            {onCount} of {items.length} shown to students
          </p>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => onDeleteAll(kind, items, title, noun)}
            aria-label={`Delete all ${title.toLowerCase()}`}
            className="rounded-full border border-red-500/50 px-5 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            Delete all{items.length ? ` (${items.length})` : ""}
          </button>
        </div>
      </div>

      {items.length === 0 && (
        <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
          No {title.toLowerCase()} here. Students cannot file requests until you add one below or restore one from the recycle bin.
        </p>
      )}

      {items.length > 0 && rows.length === 0 && (
        <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
          No {title.toLowerCase()} match &ldquo;{query.trim()}&rdquo;. Clear the search to see them all.
        </p>
      )}

      <SelectBar sel={sel} noun={`${title.toLowerCase()} to delete`}>
        <button type="button" onClick={() => onDeleteSelected(kind, sel.rows, title, noun)} className={deleteSelectedClass}>
          Delete selected ({sel.count})
        </button>
      </SelectBar>

      <ul className="mt-2">
        {paged.rows.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-b border-fg/10 py-4 last:border-b-0">
            {editing === o.id ? (
              <RowEditor
                kind={kind}
                option={o}
                noun={noun}
                withText={withText}
                onDone={(saved) => {
                  setEditing(null);
                  if (saved) onSaved();
                }}
              />
            ) : (
              <>
                <RowCheck sel={sel} item={o} label={`Select ${o.title}`} />
                <div className={`min-w-0 flex-1 basis-60 ${o.enabled ? "" : "opacity-55"}`}>
                  <p className="font-semibold">{o.title}</p>
                  <p className="mt-1 text-sm text-fg/65">
                    {o.text ? `${o.text} · ` : ""}
                    <span className="tabular-nums">{usage(o)}</span> {usage(o) === 1 ? "request" : "requests"} so far
                  </p>
                  {kind === "documents" && (
                    <p className="mt-1 text-sm text-fg/65 tabular-nums">
                      Fee: {o.fee == null ? "To be set" : `\u20b1${o.fee.toLocaleString("en-PH")}`} per copy. Processing:{" "}
                      {o.days == null ? "To be set" : `${o.days} working ${o.days === 1 ? "day" : "days"}`}.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden text-sm text-fg/65 sm:inline">{o.enabled ? "On" : "Off"}</span>
                  <Switch
                    on={o.enabled}
                    label={`${o.title}: ${o.enabled ? "on" : "off"}`}
                    disabled={o.enabled && onCount <= 1}
                    onChange={(v) => setOptionEnabled(kind, o.id, v)}
                  />
                  <button
                    type="button"
                    onClick={() => setEditing(o.id)}
                    aria-label={`Edit ${o.title}`}
                    className="text-sm font-semibold hover:text-accent hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(kind, o, noun)}
                    aria-label={`Delete ${o.title}`}
                    className="text-sm font-semibold text-red-500 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <Pager paged={paged} label={title.toLowerCase()} />

      {/* new option goes at the end, so show the last page */}
      <AddForm kind={kind} noun={noun} withText={withText} onAdd={() => paged.setPage(Math.ceil((items.length + 1) / paged.size))} />
    </section>
  );
}

// add, edit and delete the questions on the Help page
// deleting is permanent, so ask first
function HelpGroup({ query = "" }) {
  const { items, loading, error: loadError } = useHelp();
  const [editing, setEditing] = useDraft("editing-help", null);
  const rows = query.trim() ? items.filter((h) => matches(query, h.question, h.answer)) : items;
  const paged = usePaged(rows, query, 4, "page-help");
  const sel = useSelection(rows, paged.rows, (h) => h.id);
  const [deletingPicked, setDeletingPicked] = useState(false);
  const [message, setMessage] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadHelp();
  }, []);

  const toggle = async (h, on) => {
    setMessage("");
    const res = await setHelpEnabled(h.id, on);
    if (!res.ok) setMessage(res.error);
  };

  const remove = async () => {
    setBusy(true);
    const res = await deleteHelpItem(toDelete.id);
    setBusy(false);
    setMessage(res.ok ? "The question was deleted." : res.error);
    setToDelete(null);
  };

  // delete the ticked questions one by one. stop at the first error
  const removePicked = async () => {
    setBusy(true);
    const list = sel.rows;
    let done = 0;
    let error = "";
    for (const h of list) {
      const res = await deleteHelpItem(h.id);
      if (!res.ok) {
        error = res.error;
        break;
      }
      done += 1;
    }
    setBusy(false);
    setMessage(error ? `${done} of ${list.length} questions were deleted. ${error}` : `${done} ${done === 1 ? "question was" : "questions were"} deleted.`);
    sel.clear();
    setDeletingPicked(false);
  };

  return (
    <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow !text-[11px]">What students read on Help</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">Help</h2>
        </div>
        <p className="text-sm text-fg/65 tabular-nums">
          {items.filter((h) => h.enabled).length} of {items.length} shown to students
        </p>
      </div>

      <p className="mt-3 text-sm text-fg/65" role="status" aria-live="polite">
        {message}
      </p>

      {loadError && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-500/10 px-6 py-4 text-sm text-red-500">
          {loadError}{" "}
          <button type="button" onClick={loadHelp} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}
      {loading && <p className="mt-6 text-sm text-fg/65">Loading…</p>}
      {!loading && !loadError && items.length === 0 && (
        <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
          No help questions yet. Add one below.
        </p>
      )}

      {!loading && !loadError && items.length > 0 && rows.length === 0 && (
        <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
          No questions match &ldquo;{query.trim()}&rdquo;. Clear the search to see them all.
        </p>
      )}

      <SelectBar sel={sel} noun="questions to delete">
        <button type="button" onClick={() => setDeletingPicked(true)} className={deleteSelectedClass}>
          Delete selected ({sel.count})
        </button>
      </SelectBar>

      <ul className="mt-2">
        {paged.rows.map((h) => (
          <li key={h.id} className="border-b border-fg/10 py-4 last:border-b-0">
            {editing === h.id ? (
              <HelpEditor
                item={h}
                onDone={(saved) => {
                  setEditing(null);
                  if (saved) setMessage("Changes saved.");
                }}
              />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
                <div className="mt-1">
                  <RowCheck sel={sel} item={h} label={`Select ${h.question}`} />
                </div>
                <div className={`min-w-0 flex-1 basis-72 ${h.enabled ? "" : "opacity-55"}`}>
                  <p className="font-semibold">{h.question}</p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-fg/65">{h.answer}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden text-sm text-fg/65 sm:inline">{h.enabled ? "On" : "Off"}</span>
                  <Switch on={h.enabled} label={`${h.question}: ${h.enabled ? "on" : "off"}`} onChange={(v) => toggle(h, v)} />
                  <button
                    type="button"
                    onClick={() => {
                      setMessage("");
                      setEditing(h.id);
                    }}
                    aria-label={`Edit ${h.question}`}
                    className="text-sm font-semibold hover:text-accent hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(h)}
                    aria-label={`Delete ${h.question}`}
                    className="text-sm font-semibold text-red-500 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <Pager paged={paged} label="questions" />

      <HelpAddForm
        onAdded={() => {
          setMessage("The question was added.");
          paged.setPage(Math.ceil((items.length + 1) / paged.size));
        }}
      />

      {deletingPicked && (
        <ConfirmDialog
          title={`Delete ${sel.count} selected ${sel.count === 1 ? "question" : "questions"}?`}
          confirmLabel="Delete selected"
          confirmDisabled={busy}
          onConfirm={removePicked}
          onClose={() => setDeletingPicked(false)}
        >
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {sel.rows.map((h) => (
              <li key={h.id}>
                <strong className="text-fg">{h.question}</strong>
              </li>
            ))}
          </ul>
          <p>They will no longer appear on the Help page. The other questions stay.</p>
          <p>This cannot be undone. They do not go to the recycle bin.</p>
        </ConfirmDialog>
      )}

      {toDelete && (
        <ConfirmDialog title="Delete this question?" confirmLabel="Delete question" confirmDisabled={busy} onConfirm={remove} onClose={() => setToDelete(null)}>
          <p>
            <strong className="text-fg">{toDelete.question}</strong> will no longer appear on the Help page.
          </p>
          <p>This cannot be undone. It does not go to the recycle bin.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

const checkHelp = ({ question, answer }) => {
  const er = {};
  if (!String(question).trim()) er.question = "Enter the question.";
  if (!String(answer).trim()) er.answer = "Enter the answer.";
  return er;
};

function HelpFields({ id, question, setQuestion, answer, setAnswer, errors = {}, clear = () => {} }) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <div>
        <label htmlFor={`${id}-q`} className="sr-only">
          Question
        </label>
        <input id={`${id}-q`} value={question} onChange={(e) => { setQuestion(e.target.value); clear("question"); }} placeholder="Question"
          aria-invalid={errors.question ? "true" : undefined} aria-describedby={errors.question ? `${id}-q-error` : undefined} className={`${field} ${bad(errors.question)}`} />
        <FieldError id={`${id}-q`}>{errors.question}</FieldError>
      </div>
      <div>
        <label htmlFor={`${id}-a`} className="sr-only">
          Answer
        </label>
        <textarea id={`${id}-a`} rows={3} value={answer} onChange={(e) => { setAnswer(e.target.value); clear("answer"); }} placeholder="Answer"
          aria-invalid={errors.answer ? "true" : undefined} aria-describedby={errors.answer ? `${id}-a-error` : undefined} className={`${field} resize-y ${bad(errors.answer)}`} />
        <FieldError id={`${id}-a`}>{errors.answer}</FieldError>
      </div>
    </div>
  );
}

function HelpAddForm({ onAdded }) {
  const [question, setQuestion] = useDraft("add-help-question", "");
  const [answer, setAnswer] = useDraft("add-help-answer", "");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const clear = (key) => errors[key] && setErrors((x) => ({ ...x, [key]: undefined, form: undefined }));

  const submit = async (e) => {
    e.preventDefault();
    const er = checkHelp({ question, answer });
    if (Object.keys(er).length) {
      setErrors(er);
      return document.getElementById(er.question ? "add-help-q" : "add-help-a")?.focus();
    }
    setBusy(true);
    const res = await addHelpItem({ question, answer });
    setBusy(false);
    if (!res.ok) return setErrors({ form: res.error });
    setQuestion("");
    setAnswer("");
    setErrors({});
    onAdded();
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 border-t border-fg/10 pt-6">
      <HelpFields id="add-help" question={question} setQuestion={setQuestion} answer={answer} setAnswer={setAnswer} errors={errors} clear={clear} />
      {errors.form && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={busy} className="btn-outline !px-6 !py-3 disabled:opacity-50">
          Add question
        </button>
      </div>
    </form>
  );
}

function HelpEditor({ item, onDone }) {
  const [question, setQuestion, resetQuestion] = useDraft(`edit-help-${item.id}-question`, item.question);
  const [answer, setAnswer, resetAnswer] = useDraft(`edit-help-${item.id}-answer`, item.answer);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const clear = (key) => errors[key] && setErrors((x) => ({ ...x, [key]: undefined, form: undefined }));

  const close = (saved) => {
    resetQuestion();
    resetAnswer();
    onDone(saved);
  };

  const save = async (e) => {
    e.preventDefault();
    const er = checkHelp({ question, answer });
    if (Object.keys(er).length) {
      setErrors(er);
      return document.getElementById(`edit-help-${item.id}-${er.question ? "q" : "a"}`)?.focus();
    }
    setBusy(true);
    const res = await editHelpItem(item.id, { question, answer });
    setBusy(false);
    if (!res.ok) return setErrors({ form: res.error });
    close(true);
  };

  return (
    <form onSubmit={save} noValidate className="w-full">
      <HelpFields id={`edit-help-${item.id}`} question={question} setQuestion={setQuestion} answer={answer} setAnswer={setAnswer} errors={errors} clear={clear} />
      {errors.form && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-primary !px-6 !py-3 disabled:opacity-50">
          Save changes
        </button>
        <button type="button" onClick={() => close(false)} className="btn-outline !px-6 !py-3">
          Cancel
        </button>
      </div>
    </form>
  );
}

// shown while the options load or failed to load
function OptionsNotReady({ status, error }) {
  if (status === "error") {
    return (
      <p role="alert" className="glass rounded-[2rem] px-6 py-6 text-sm text-red-500">
        {error}{" "}
        <button type="button" onClick={loadOptions} className="font-semibold underline">
          Try again
        </button>
      </p>
    );
  }
  return <p className="glass rounded-[2rem] px-6 py-6 text-sm text-fg/65">Loading…</p>;
}

export default function StaffManage() {
  const ws = getWorkspace();
  const requests = useStaffRequests();
  const options = useRequestOptions();
  const { status: optionsStatus, error: optionsError } = useOptionsState();
  const { documents, payments } = options;
  const count = (fn) => requests.filter(fn).length;
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState(null);
  const [savedTab, setTab] = useSavedState("tab", "documents", { account: true });
  // Purposes tab was removed, so start on Documents
  const tab = savedTab === "purposes" ? "documents" : savedTab;
  const { items: helpItems } = useHelp();
  const [query, setQuery] = useDraft("search", "");
  const searchLabel = { documents: "Search documents", payments: "Search payment methods", help: "Search help questions" }[tab] || "Search";
  useEffect(() => {
    loadHelp();
  }, []);
  const tabs = [
    { id: "documents", label: "Documents", count: documents.length },
    { id: "payments", label: "Payment methods", count: payments.length },
    { id: "help", label: "Help", count: helpItems.length },
  ];
  // left and right arrow keys switch tabs
  const onTabKey = (e) => {
    const i = tabs.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next].id);
    document.getElementById(`manage-tab-${tabs[next].id}`)?.focus();
  };

  const confirmDelete = () => {
    if (toDelete.selected) {
      const entries = trashOptions(toDelete.kind, toDelete.selected.map((o) => o.id));
      setNotice(
        entries.length
          ? { text: `${entries.length} ${entries.length === 1 ? toDelete.noun : toDelete.title.toLowerCase()} ${entries.length === 1 ? "was" : "were"} moved to the recycle bin.`, ids: entries.map((e) => e.id) }
          : null,
      );
    } else if (toDelete.all) {
      const entries = trashAllOptions(toDelete.kind);
      setNotice(
        entries.length
          ? { text: `All ${toDelete.title.toLowerCase()} (${entries.length}) were moved to the recycle bin.`, ids: entries.map((e) => e.id) }
          : null,
      );
    } else {
      const entry = trashOption(toDelete.kind, toDelete.option.id);
      setNotice(entry ? { text: `${toDelete.option.title} was moved to the recycle bin.`, id: entry.id } : null);
    }
    setToDelete(null);
  };
  const ask = (kind, option, noun) => {
    const items = options[kind];
    setToDelete({ kind, option, noun, last: option.enabled && activeOf(items).length <= 1 });
  };
  const askSelected = (kind, picked, title, noun) =>
    setToDelete({
      kind, selected: picked, count: picked.length, title, noun,
      // everything switched on is going away, so students cannot file requests
      last: activeOf(options[kind]).every((o) => picked.some((p) => p.id === o.id)),
    });
  const askAll = (kind, items, title, noun) => setToDelete({ kind, all: true, count: items.length, title, noun, last: true });

  return (
    <DashboardShell active="Manage options" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow={ws.isSuper ? "Superadmin" : "Registrar admin"} title="Manage options">
        <a href={ws.base} className="btn-outline !px-6 !py-3">
          Back to overview
        </a>
      </StaffHeader>

      <p className="mt-6 max-w-2xl text-fg/70">
        Choose what students and alumni can pick on the New request form, and edit the questions and answers on their
        Help page. Turning an option off hides it from new requests only; existing requests keep their details.
      </p>

      <UndoNotice notice={notice} setNotice={setNotice} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <div role="tablist" aria-label="Manage options" onKeyDown={onTabKey} className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              id={`manage-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`manage-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-5 py-3 text-sm font-semibold tabular-nums transition ${
                on ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
              }`}
            >
              {t.label} &middot; {t.count}
            </button>
          );
        })}
      </div>
        <label htmlFor="manage-search" className="sr-only">
          {searchLabel}
        </label>
        <input
          id="manage-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchLabel}
          className="glass w-full rounded-2xl px-5 py-3 text-sm text-fg outline-none placeholder:text-fg/45 focus:ring-2 focus:ring-accent/40 sm:ml-auto sm:w-72"
        />
      </div>

      <div role="tabpanel" id={`manage-panel-${tab}`} aria-labelledby={`manage-tab-${tab}`} className="mt-6">
        {tab === "documents" && optionsStatus !== "ready" && <OptionsNotReady status={optionsStatus} error={optionsError} />}
        {tab === "documents" && optionsStatus === "ready" && (
          <Group
            kind="documents"
            title="Documents"
            hint="What can be requested"
            noun="document"
            withText
            items={documents}
            onDelete={ask}
            onDeleteAll={askAll}
            onDeleteSelected={askSelected}
            onSaved={() => setNotice({ text: "Changes saved." })}
            query={query}
            usage={(o) => count((r) => r.doc === o.title)}
          />
        )}
        {tab === "payments" && optionsStatus !== "ready" && <OptionsNotReady status={optionsStatus} error={optionsError} />}
        {tab === "payments" && optionsStatus === "ready" && (
          <Group
            kind="payments"
            title="Payment methods"
            hint="How students can pay"
            noun="payment method"
            withText
            items={payments}
            onDelete={ask}
            onDeleteAll={askAll}
            onDeleteSelected={askSelected}
            onSaved={() => setNotice({ text: "Changes saved." })}
            query={query}
            usage={(o) => count((r) => payKey(r.payment) === payKey(o.title))}
          />
        )}
        {tab === "help" && <HelpGroup query={query} />}
      </div>
      {toDelete && (
        <ConfirmDialog
          title={
            toDelete.selected
              ? `Move ${toDelete.count} selected ${toDelete.count === 1 ? toDelete.noun : toDelete.title.toLowerCase()} to the recycle bin?`
              : toDelete.all
                ? `Move all ${toDelete.title.toLowerCase()} to the recycle bin?`
                : `Move this ${toDelete.noun} to the recycle bin?`
          }
          confirmLabel={toDelete.selected ? "Move selected to recycle bin" : toDelete.all ? "Move all to recycle bin" : "Move to recycle bin"}
          onConfirm={confirmDelete}
          onClose={() => setToDelete(null)}
        >
          {toDelete.selected ? (
            <>
              <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                {toDelete.selected.map((o) => (
                  <li key={o.id}>
                    <strong className="text-fg">{o.title}</strong>
                  </li>
                ))}
              </ul>
              <p>These will no longer appear on the New request form; the others stay. Existing requests keep their details.</p>
            </>
          ) : toDelete.all ? (
            <p>
              All <strong className="text-fg">{toDelete.count}</strong> {toDelete.title.toLowerCase()} will no longer appear on the New request form.
              Existing requests keep their details.
            </p>
          ) : (
            <p>
              <strong className="text-fg">{toDelete.option.title}</strong> will no longer appear on the New request form. Existing requests keep their details.
            </p>
          )}
          {toDelete.last && (
            <p className="text-red-500">
              Students will not be able to file new requests until you add or restore at least one {toDelete.noun}.
            </p>
          )}
          <p>
            Your name and the time are recorded.{" "}
            {ws.isSuper
              ? `Use Undo right after, or restore ${toDelete.all || toDelete.selected ? "them" : "it"} from the registrar’s recycle bin.`
              : `You can restore ${toDelete.all || toDelete.selected ? "them" : "it"} from the recycle bin.`}
          </p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}