import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useMemo, useState } from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import StatusFilter from "../shared/StatusFilter.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { myRequests, staffStatuses, statuses } from "../../data.js";
import { useMyRequests, profileView, canCancel } from "./myRequestsStore.js";
import CancelRequestDialog from "./CancelRequestDialog.jsx";
import FeedbackDialog from "./FeedbackDialog.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";
import ProfileMenu from "../shared/ProfileMenu.jsx";
import { useRequestOptions } from "../registrar/optionsStore.js";
import { delayOf } from "../registrar/delay.js";

// list badges use the same colors as "What each status means" (see statusGuide below)
function Badge({ status, children }) {
  // grey if a status is not in the guide
  const colors = guideTone[guideLabelTone[status] || "cancelled"];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${colors}`}>
      {children}
    </span>
  );
}

// which filter a request belongs to
const STATUS_FILTER = { "Awaiting payment": "awaiting", "Under review": "review", Processing: "processing" };
const inFilter = (item, id) =>
  // All includes cancelled too
  id === "all" ? true : item.group === id || STATUS_FILTER[item.status] === id || (id === "delayed" && item.delayed);

const copiesLabel = (n) => `${n} ${n === 1 ? "copy" : "copies"}`;

// what each status means
const statusGuide = [
  ...statuses.flatMap((s) =>
    s.label === "Ready for pick-up"
      ? [s, { label: "Completed", tone: "white", text: "You claimed your document. This request is done." }]
      : [s]
  ),
  {
    label: "Delayed",
    tone: "delayed",
    text: "Your request is taking longer than the expected working days. You can message the Registrar from your request page.",
  },
  {
    label: "Cancelled",
    tone: "cancelled",
    text: "You cancelled this request. You can cancel only before the Registrar starts processing it.",
  },
];

const guideTone = {
  white: "bg-fg text-ink",
  gold: "bg-gold-soft text-gold-deep",
  mist: "bg-emerald-50 text-forest",
  green: "bg-emerald-100 text-forest",
  red: "bg-rose-100 text-rose-800",
  delayed: "bg-red-600 text-white",
  cancelled: "bg-fg/15 text-fg",
};

// each status label to its guide color, used by the badges in the list
const guideLabelTone = Object.fromEntries(statusGuide.map((s) => [s.label, s.tone]));

function StatusGuide() {
  // stays open after refresh
  const [shown, setShown] = useSavedState("status-guide", "closed", { account: true });
  return (
    <details
      open={shown === "open"}
      onToggle={(e) => setShown(e.currentTarget.open ? "open" : "closed")}
      className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10"
    >
      <summary className="cursor-pointer font-display text-2xl font-semibold">What each status means</summary>
      <ul className="mt-5 space-y-3">
        {statusGuide.map((s) => (
          <li key={s.label} className="flex flex-col gap-3 rounded-3xl border border-fg/10 bg-fg/[0.04] px-6 py-4 sm:flex-row sm:items-center sm:gap-6">
            <span className={`inline-flex w-fit shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold sm:w-36 sm:justify-center ${guideTone[s.tone]}`}>
              {s.label}
            </span>
            <p className="text-sm leading-relaxed text-fg/80">{s.text}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function MyRequests() {
  const { filters } = myRequests;
  const { status, rows: loaded, error, profile, reload } = useMyRequests();
  const user = profileView(profile);
  const { documents } = useRequestOptions();
  const items = useMemo(() => {
    const now = new Date();
    return loaded.map((r) => {
      const info = staffStatuses[r.status];
      return {
        ...r,
        tone: info?.tone || "neutral",
        group: !info || info.group === "review" ? "progress" : info.group,
        delayed: !!delayOf(r, documents, now),
      };
    });
  }, [loaded, documents]);
  const [filter, setFilter] = useSavedState("filter", "all", { account: true });
  const [query, setQuery] = useDraft("search", "");
  const [cancelling, setCancelling] = useState(null); // request with cancel dialog open
  // request with feedback dialog open
  const [ratingRef, setRatingRef] = useDraft("feedback-open", "");
  const rating = items.find((i) => i.ref === ratingRef && i.status === "Completed" && !i.rated) || null;
  const setRating = (r) => setRatingRef(r ? r.ref : "");

  // from a dashboard tile, open that filter
  useEffect(() => {
    const tab = sessionStorage.getItem("docutrack:requests-tab");
    if (!tab) return;
    sessionStorage.removeItem("docutrack:requests-tab");
    if (filters.some((f) => f.id === tab)) {
      setFilter(tab);
      setQuery("");
    }
  }, []);

  const count = (id) => items.filter((i) => inFilter(i, id)).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (i) =>
        inFilter(i, filter) &&
        (!q || i.ref.toLowerCase().includes(q) || i.doc.toLowerCase().includes(q)),
    );
  }, [items, filter, query]);
  const paged = usePaged(shown, `${filter}|${query}`);

  return (
    <DashboardShell active="My requests">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{myRequests.eyebrow}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            {myRequests.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <label htmlFor="request-search" className="sr-only">
            Search requests
          </label>
          <input
            id="request-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={myRequests.searchPlaceholder}
            className="glass w-full rounded-2xl px-5 py-3.5 text-sm text-fg placeholder:text-fg/45 outline-none focus:ring-2 focus:ring-accent/40 sm:w-72"
          />
          <ProfileMenu user={user} />
        </div>
      </header>

      <StatusGuide />

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold">All requests</h2>
          <StatusFilter filters={filters} value={filter} onChange={setFilter} count={count} />
        </div>

        {/* Table on wide screens */}
        <div className="mt-8 hidden md:block">
          <div className="grid grid-cols-[1.1fr_1.8fr_0.6fr_1.3fr_1.1fr] gap-4 rounded-2xl bg-fg/[0.06] px-6 py-4 text-xs font-semibold uppercase tracking-widest text-fg/65">
            <span>Reference</span>
            <span>Document</span>
            <span>Filed</span>
            <span>Status</span>
            <span className="sr-only">Actions</span>
          </div>
          <ul>
            {paged.rows.map((r) => (
              <li
                key={r.ref}
                className="grid grid-cols-[1.1fr_1.8fr_0.6fr_1.3fr_1.1fr] items-center gap-4 border-b border-fg/10 px-6 py-5"
              >
                <span className="whitespace-nowrap font-semibold tabular-nums">{r.ref}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{r.doc}</span>
                  <span className="block text-sm text-fg/60">{copiesLabel(r.copies)}</span>
                </span>
                <span className="text-fg/70">{r.filed}</span>
                <span>
                  <Badge status={r.status}>{r.status}</Badge>
                </span>
                <span className="flex items-center justify-self-end gap-3">
                  <a
                    href={`#request-${r.ref}`}
                    className="border-b-2 border-accent pb-1 px-3 text-sm font-semibold hover:text-accent"
                  >
                    {r.status === "Action needed" ? "Fix now" : "View"}
                  </a>
                  {canCancel(r.status) && (
                    <button
                      type="button"
                      onClick={() => setCancelling(r)}
                      className="rounded-full border border-red-500/50 px-4 py-1.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
                    >
                      Cancel
                    </button>
                  )}
                  {r.status === "Completed" &&
                    (r.rated ? (
                      <span className="rounded-full bg-leaf/20 px-4 py-1.5 text-sm font-semibold">Rated</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRating(r)}
                        className="rounded-full border border-accent/60 px-4 py-1.5 text-sm font-semibold text-accent transition hover:bg-accent/10"
                      >
                        Rate
                      </button>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Cards on small screens */}
        <ul className="mt-8 space-y-3 md:hidden">
          {paged.rows.map((r) => (
            <li key={r.ref} className="rounded-2xl border border-fg/10 bg-fg/[0.03] p-4">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <span className="whitespace-nowrap font-semibold tabular-nums">{r.ref}</span>
                <Badge status={r.status}>{r.status}</Badge>
              </div>
              <p className="mt-2 font-medium">{r.doc}</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-fg/60">
                <span>
                  {copiesLabel(r.copies)} &middot; Filed {r.filed}
                </span>
                <span className="flex items-center gap-4">
                  <a href={`#request-${r.ref}`} className="border-b-2 border-accent font-semibold text-fg">
                    {r.status === "Action needed" ? "Fix now" : "View"}
                  </a>
                  {canCancel(r.status) && (
                    <button type="button" onClick={() => setCancelling(r)} className="font-semibold text-red-500">
                      Cancel
                    </button>
                  )}
                  {r.status === "Completed" &&
                    (r.rated ? (
                      <span className="font-semibold text-fg/70">Rated</span>
                    ) : (
                      <button type="button" onClick={() => setRating(r)} className="font-semibold text-accent">
                        Rate
                      </button>
                    ))}
                </span>
              </div>
            </li>
          ))}
        </ul>

        {status === "loading" && (
          <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
            Loading your requests...
          </p>
        )}
        {status === "error" && (
          <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/80" role="alert">
            Could not load your requests. {error}
          </p>
        )}
        {status === "ready" && items.length === 0 && (
          <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
            You have not filed a request yet. <a href="#new-request" className="border-b-2 border-accent font-semibold text-fg">File a new request</a>.
          </p>
        )}
        {status === "ready" && items.length > 0 && shown.length === 0 && (
          <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
            No requests match your search. Clear it or pick another filter.
          </p>
        )}
        <Pager paged={paged} label="requests" />
      </section>

      {rating && (
        <FeedbackDialog
          item={rating}
          onClose={() => setRating(null)}
          onSaved={() => {
            setRating(null);
            reload();
          }}
        />
      )}

      {cancelling && (
        <CancelRequestDialog
          item={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={() => {
            setCancelling(null);
            reload();
          }}
        />
      )}

    </DashboardShell>
  );
}