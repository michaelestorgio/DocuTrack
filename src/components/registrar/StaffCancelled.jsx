import React from "react";
import { Icon } from "../shared/Icons.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { CANCEL_OTHER } from "../../data.js";
import { copiesLabel } from "./StaffParts.jsx";

const LIST_LIMIT = 5;
const NO_REASON = "No reason given";

// "Other: something typed" is grouped under "Other", the typed text stays in the list below
const groupOf = (reason) => {
  const text = (reason || "").trim();
  if (!text) return NO_REASON;
  return text === CANCEL_OTHER || text.startsWith(`${CANCEL_OTHER}:`) ? CANCEL_OTHER : text;
};

// text shown for one cancelled request
const reasonText = (reason) => (reason || "").trim() || NO_REASON;

// cancelled = the cancelled requests (from useStaffRequests)
export default function StaffCancelled({ cancelled }) {
  const total = cancelled.length;

  // count per reason, biggest first
  const counts = {};
  cancelled.forEach((r) => {
    const key = groupOf(r.cancelReason);
    counts[key] = (counts[key] || 0) + 1;
  });
  const rows = Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const top = rows[0];
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  // newest first
  const list = [...cancelled].sort((a, b) => new Date(b.filedAt) - new Date(a.filedAt));
  const paged = usePaged(list, total, LIST_LIMIT, "cancelled-page");

  return (
    <section aria-label="Cancelled requests" className="mt-8">
      <div>
        <p className="eyebrow !text-[11px]">
          {total} {total === 1 ? "request" : "requests"} cancelled
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Cancelled requests</h2>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* reasons, ranked */}
        <article className="glass flex min-w-0 flex-col rounded-[2rem] p-5 min-[420px]:p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Icon name="cancel" className="h-[18px] w-[18px]" />
            </span>
            <p className="eyebrow !text-[11px]">Reasons for cancelling</p>
          </div>

          {top ? (
            <>
              <p className="mt-5 font-display text-2xl font-semibold leading-tight sm:text-3xl">{top.name}</p>
              <p className="mt-2 text-sm text-fg/70">
                <span className="font-semibold tabular-nums text-fg">{top.count}</span> {top.count === 1 ? "request" : "requests"} &middot;{" "}
                {pct(top.count)}% of cancelled
              </p>

              <ol className="mt-6 space-y-4" aria-label="Cancellation reasons ranking">
                {rows.map((r) => (
                  <li key={r.name}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className="min-w-0 break-words">{r.name}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{r.count}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fg/10">
                      <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(r.count / top.count) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="mt-5 text-sm text-fg/65">No cancelled requests yet.</p>
          )}
        </article>

        {/* each cancelled request with its reason */}
        <article className="glass flex min-w-0 flex-col rounded-[2rem] p-5 min-[420px]:p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Icon name="file" className="h-[18px] w-[18px]" />
            </span>
            <p className="eyebrow !text-[11px]">Recently cancelled</p>
          </div>

          {total > 0 ? (
            <>
              <ul className="mt-6 space-y-5">
                {paged.rows.map((r) => (
                  <li key={r.ref} className="min-w-0 border-b border-fg/10 pb-5 last:border-b-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span className="min-w-0 break-words font-semibold">{r.doc}</span>
                      <span className="shrink-0 text-sm tabular-nums text-fg/65">{r.ref}</span>
                    </div>
                    <p className="mt-1 text-sm text-fg/65">
                      {r.student} &middot; {copiesLabel(r.copies)} &middot; filed {r.filed}
                    </p>
                    <p className="mt-2 break-words text-sm">
                      <span className="text-fg/65">Reason: </span>
                      {reasonText(r.cancelReason)}
                    </p>
                  </li>
                ))}
              </ul>
              <Pager paged={paged} label="cancelled requests" />
            </>
          ) : (
            <p className="mt-5 text-sm text-fg/65">No cancelled requests yet.</p>
          )}
        </article>
      </div>
    </section>
  );
}