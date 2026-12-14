import { useDraft } from "../../lib/useDraft.js";
import { usePaged, Pager } from "../shared/Pager.jsx";
import React, { useState } from "react";
import { Icon } from "../shared/Icons.jsx";
import { useSchoolYears, nextYearLabel, isYearLabel } from "./archiveStore.js";
import { saveYearTotals, startNewYear } from "./overviewStore.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { UndoNotice } from "./StaffParts.jsx";
import { trashYear } from "./recycleStore.js";
import { useRequestOptions, activeOf } from "./optionsStore.js";

const CARD_LIMIT = 5;
const YEAR_LIMIT = 6;

function InsightCard({ kind, label, noun, icon, rows, total, open, onToggle }) {
  // ranked list, a few rows at a time
  const paged = usePaged(rows, rows.length, CARD_LIMIT, `insight-page-${kind}`);
  const shown = paged.rows;
  const top = rows[0];
  // options with 0 requests are listed too
  const hasData = !!top && top.count > 0;
  const tied = hasData ? rows.filter((r) => r.count === top.count).length - 1 : 0;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <article className={`glass flex min-w-0 flex-col rounded-[2rem] p-5 transition min-[420px]:p-6 sm:p-7 ${open ? "ring-2 ring-accent/60" : ""}`}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
        <p className="eyebrow !text-[11px]">{label}</p>
      </div>

      {top ? (
        <>
          {hasData ? (
            <>
              <p className="mt-5 font-display text-2xl font-semibold leading-tight sm:text-3xl">{top.name}</p>
              <p className="mt-2 text-sm text-fg/70">
                <span className="font-semibold tabular-nums text-fg">{top.count}</span>{" "}
                {top.count === 1 ? "request" : "requests"} &middot; {pct(top.count)}% of all
                {tied > 0 && <span className="text-accent"> &middot; tied with {tied} other{tied > 1 ? "s" : ""}</span>}
              </p>
            </>
          ) : (
            <p className="mt-5 text-sm text-fg/65">No requests yet.</p>
          )}

          <ol className="mt-6 space-y-4" aria-label={`${label} ranking`}>
            {shown.map((r) => (
              <li key={r.name}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="min-w-0 truncate">{r.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{r.count}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fg/10">
                  <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${hasData ? (r.count / top.count) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <Pager paged={paged} label={noun} />
        </>
      ) : (
        <p className="mt-5 text-sm text-fg/65">No requests yet.</p>
      )}

      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="mt-auto inline-flex items-center gap-2 self-start pt-6 text-sm font-semibold text-accent hover:underline"
      >
        {open ? "Hide school-year timeline" : "See school-year timeline"}
        <Icon name="arrow" className={`h-4 w-4 transition ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
    </article>
  );
}

const toRows = (obj) =>
  Object.entries(obj)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

function YearEntry({ kind, year, total, rows, badge, last, onDelete, children }) {
  const paged = usePaged(rows, rows.length, YEAR_LIMIT, `year-page-${kind}-${year}`);
  const shown = paged.rows;
  const top = rows[0];
  return (
    <li className="flex gap-3 sm:gap-5">
      <div className="flex w-4 shrink-0 flex-col items-center sm:w-5">
        <span className={`mt-1.5 h-4 w-4 shrink-0 rounded-full ${badge ? "bg-gold ring-[6px] ring-gold/25" : "bg-fg"}`} />
        {!last && <span className="my-1 w-0.5 flex-1 bg-fg/15" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? "" : "pb-8"}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-display text-xl font-semibold tabular-nums sm:text-2xl">{year}</h3>
          {badge && <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">{badge}</span>}
          <span className="text-sm text-fg/65">
            <span className="font-semibold tabular-nums text-fg">{total}</span> requests in total
          </span>
          {onDelete && (
            <button type="button" onClick={onDelete} aria-label={`Delete school year ${year}`} className="text-sm font-semibold text-red-500 hover:underline">
              Delete
            </button>
          )}
        </div>
        {top && top.count > 0 && (
          <p className="mt-2 text-sm text-fg/70">
            Most requested: <span className="font-semibold text-fg">{top.name}</span> ({top.count})
          </p>
        )}
        <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {shown.map((r) => (
            <li key={r.name}>
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="min-w-0 truncate">{r.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{r.count}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-fg/10">
                <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${top.count ? (r.count / top.count) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <Pager paged={paged} label="options" />
        {children}
      </div>
    </li>
  );
}

// totals per school year for each category
function Timeline({ kind, label, current, total, names = [] }) {
  const { current: year, archive } = useSchoolYears();
  const [confirming, setConfirming] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState(null);
  const saved = archive.some((a) => a.year === year);
  const past = archive.filter((a) => a.year !== year);
  // list every option for every year, 0 if none
  const zeros = Object.fromEntries(names.map((n) => [n, 0]));
  const currentRows = toRows({ ...zeros, ...Object.fromEntries(current.map((r) => [r.name, r.count])) });

  return (
    <section aria-label={`${label} by school year`} className="glass min-w-0 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8 xl:order-last xl:col-span-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow !text-[11px]">Timeline of records</p>
          <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{label} by school year</h3>
        </div>
        <button type="button" onClick={() => setConfirming(true)} className="btn-outline !px-6 !py-3">
          {saved ? `Update saved totals for ${year}` : `Save totals for ${year}`}
        </button>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-fg/65">
        Finished school years keep only their totals, not the individual requests.
        {saved ? ` The totals for ${year} are saved.` : ` The totals for ${year} are not saved yet.`}
      </p>

      <UndoNotice notice={notice} setNotice={setNotice} />

      <ol className="mt-6 sm:mt-8">
        <YearEntry
          kind={kind}
          year={year}
          total={total}
          rows={currentRows}
          badge="In progress"
          last={past.length === 0}
          onDelete={past.length ? () => setToDelete({ year, total, open: true, reopened: past[0].year }) : undefined}
        />
        {past.map((a, i) => (
          <YearEntry key={a.year} kind={kind} year={a.year} total={a.total} rows={toRows({ ...zeros, ...a[kind] })} last={i === past.length - 1} onDelete={() => setToDelete(a)} />
        ))}
      </ol>

      {toDelete && (
        <ConfirmDialog
          title={`Move school year ${toDelete.year} to the recycle bin?`}
          confirmLabel="Move to recycle bin"
          onClose={() => setToDelete(null)}
          onConfirm={() => {
            const entry = trashYear(toDelete.year);
            setNotice(entry ? { text: `School year ${toDelete.year} was moved to the recycle bin.`, id: entry.id } : null);
            setToDelete(null);
          }}
        >
          <p>
            {toDelete.open ? (
              <>
                This is the school year that is open now. Deleting it, for example because it was started by mistake, reopens{" "}
                {toDelete.reopened} and moves its {toDelete.total} {toDelete.total === 1 ? "request" : "requests"} back to {toDelete.reopened}.
              </>
            ) : (
              <>
                This removes the saved totals of {toDelete.year} ({toDelete.total} {toDelete.total === 1 ? "request" : "requests"}) from every
                timeline and from the overall counts.
              </>
            )}{" "}
            Your name and the time are recorded. {getWorkspace().isSuper ? "Use Undo right after, or restore it from the registrar’s recycle bin." : "You can restore it from the recycle bin."}
          </p>
        </ConfirmDialog>
      )}

      {confirming && (
        <ConfirmDialog
          title={`Save totals for ${year}?`}
          confirmLabel="Yes, save totals"
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false);
            const error = await saveYearTotals();
            setNotice({ text: error || `Saved the totals for ${year}.` });
          }}
        >
          <p>
            This saves the totals of {total} {total === 1 ? "request" : "requests"} for {year}
            {saved ? " and replaces the totals saved before" : ""}. The school year stays open.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

// registrar closes the year and opens the next one
function NewYearControl({ total }) {
  const { current, archive } = useSchoolYears();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const taken = archive.some((a) => a.year === label) || label === current;
  const valid = isYearLabel(label) && !taken;
  // red once something is typed, or when saving failed
  const showBad = (label !== "" && !valid) || !!error;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLabel(nextYearLabel(current));
          setError("");
          setOpen(true);
        }}
        className="btn-outline !px-6 !py-3"
      >
        Start new school year
      </button>

      {open && (
        <ConfirmDialog
          title="Start a new school year?"
          confirmLabel="Yes, start new school year"
          confirmDisabled={!valid}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            const failed = await startNewYear(label);
            if (failed) setError(failed);
            else setOpen(false);
          }}
        >
          <p>
            This closes {current} and saves its totals ({total} {total === 1 ? "request" : "requests"}). The
            &ldquo;Most requested&rdquo; counts then start again from zero for the new year. If you start one by mistake, delete it from the timeline and it moves to the recycle bin.
          </p>
          <div>
            <label htmlFor="new-year" className="text-sm font-semibold text-fg">
              New school year
            </label>
            <input
              id="new-year"
              value={label}
              onChange={(e) => setLabel(e.target.value.trim())}
              placeholder="2027-2028"
              inputMode="numeric"
              aria-invalid={showBad}
              className={`mt-1.5 w-full rounded-2xl border bg-fg/[0.04] px-5 py-3 text-base text-fg outline-none focus:ring-2 ${
                showBad ? "border-red-500 focus:border-red-500 focus:ring-red-500/30" : "border-fg/20 focus:border-accent focus:ring-accent/30"
              }`}
            />
            {showBad && (
              <p role="alert" className="mt-2 text-sm text-red-500">
                {error || (taken && isYearLabel(label) ? "That school year already exists." : "Use the format 2027-2028.")}
              </p>
            )}
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

const toCounts = (obj) => toRows(obj || {});

// overview comes from staff_overview() in overviewStore.js
export default function StaffInsights({ overview }) {
  const [open, setOpen] = useDraft("insight", null);
  const { current: year, archive } = useSchoolYears();
  const { year_total: yearTotal, year_tallies: tallies } = overview;
  // every option starts at 0
  const opts = useRequestOptions();
  const offered = {
    documents: activeOf(opts.documents).map((o) => o.title),
    payments: activeOf(opts.payments).map((o) => o.short || o.title),
  };
  // cards show totals of finished years plus the open year
  const past = archive.filter((a) => a.year !== year);
  const overallTotal = past.reduce((n, a) => n + a.total, 0) + yearTotal;
  const overall = (kind, live) => {
    const sum = {};
    (offered[kind] || []).forEach((name) => (sum[name] = 0));
    past.forEach((a) => Object.entries(a[kind]).forEach(([k, n]) => (sum[k] = (sum[k] || 0) + n)));
    live.forEach((r) => (sum[r.name] = (sum[r.name] || 0) + r.count));
    return toRows(sum);
  };

  const cards = [
    { kind: "documents", label: "Document", noun: "documents", icon: "file", rows: toCounts(tallies.documents) },
    { kind: "payments", label: "Payment method", noun: "payment methods", icon: "card", rows: toCounts(tallies.payments) },
  ];
  cards.forEach((c) => {
    c.yearRows = c.rows;
    c.rows = overall(c.kind, c.rows);
  });

  return (
    <section aria-label="Request insights" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow !text-[11px]">
            Overall &middot; {overallTotal} {overallTotal === 1 ? "request" : "requests"} &middot; school year {year}
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Most requested</h2>
        </div>
        <NewYearControl total={yearTotal} />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* the timeline sits right under its card on small screens, below both cards on wide ones */}
        {cards.map((c) => (
          <React.Fragment key={c.kind}>
            <InsightCard
              kind={c.kind}
              label={c.label}
              noun={c.noun}
              icon={c.icon}
              rows={c.rows}
              total={overallTotal}
              open={open === c.kind}
              onToggle={() => setOpen(open === c.kind ? null : c.kind)}
            />
            {open === c.kind && <Timeline kind={c.kind} label={c.label} current={c.yearRows} total={yearTotal} names={offered[c.kind]} />}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}