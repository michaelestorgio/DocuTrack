import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useState } from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader } from "./StaffParts.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { useSelection, RowCheck, SelectBar, deleteSelectedClass } from "../shared/Selection.jsx";
import { staff } from "../../data.js";
import { useRecycleBin, loadRequestBins, restoreEntry, restoreMany, purgeEntry, purgeMany, kindLabel, formatWhen } from "./recycleStore.js";

const filters = [
  { id: "all", label: "All", match: () => true },
  { id: "request", label: "Requests", match: (e) => e.kind === "request" },
  { id: "account", label: "Accounts", match: (e) => e.kind === "account" },
  { id: "year", label: "School years", match: (e) => e.kind === "schoolYear" },
  { id: "option", label: "Options", match: (e) => !["request", "schoolYear", "account", "feedback"].includes(e.kind) },
  { id: "feedback", label: "Feedback", match: (e) => e.kind === "feedback" },
];

export default function StaffRecycleBin() {
  const entries = useRecycleBin();
  const [filter, setFilter] = useSavedState("filter", "all", { account: true });
  const [message, setMessage] = useState("");
  const [toPurge, setToPurge] = useState(null);
  const [purgingAll, setPurgingAll] = useState(false);
  const [restoringAll, setRestoringAll] = useState(false);
  const [restoringPicked, setRestoringPicked] = useState(false);
  const [purgingPicked, setPurgingPicked] = useState(false);
  const [query, setQuery] = useDraft("search", "");

  // get deleted requests each time the page opens
  useEffect(() => {
    loadRequestBins().then((error) => error && setMessage(error));
  }, []);

  const current = filters.find((f) => f.id === filter);
  const q = query.trim().toLowerCase();
  const rows = entries.filter(
    (e) =>
      current.match(e) &&
      (!q ||
        [e.title, e.detail, kindLabel[e.kind], e.deletedBy.name, e.deletedBy.id, formatWhen(e.deletedAt)].some((v) =>
          (v || "").toLowerCase().includes(q),
        )),
  );

  // list shows a few at a time, but "Restore all" and "Delete all" use every item
  const paged = usePaged(rows, `${filter}|${query}`);
  const sel = useSelection(rows, paged.rows, (e) => e.id, entries);

  const restore = (e) => {
    const res = restoreEntry(e.id);
    setMessage(res.ok ? `Restored ${e.title}.` : res.reason);
  };
  const purge = () => {
    purgeEntry(toPurge.id);
    setMessage(`${toPurge.title} was deleted forever and sent to the superadmin.`);
    setToPurge(null);
  };

  const restoreAll = () => {
    const { restored, failed } = restoreMany(rows.map((e) => e.id));
    const done = `Restored ${restored.length} ${restored.length === 1 ? "item" : "items"}.`;
    setMessage(failed.length ? `${done} ${failed.length} could not be restored: ${failed.map((f) => f.reason).join(" ")}` : done);
    setRestoringAll(false);
  };

  const purgeAll = () => {
    purgeMany(rows.map((e) => e.id));
    setMessage(`${rows.length} ${rows.length === 1 ? "item was" : "items were"} deleted forever and sent to the superadmin.`);
    setPurgingAll(false);
  };

  const restorePicked = () => {
    const { restored, failed } = restoreMany(sel.rows.map((e) => e.id));
    const done = `Restored ${restored.length} ${restored.length === 1 ? "item" : "items"}.`;
    setMessage(failed.length ? `${done} ${failed.length} could not be restored: ${failed.map((x) => x.reason).join(" ")}` : done);
    sel.clear();
    setRestoringPicked(false);
  };

  const purgePicked = () => {
    const n = sel.count;
    purgeMany(sel.rows.map((e) => e.id));
    setMessage(`${n} ${n === 1 ? "item was" : "items were"} deleted forever and sent to the superadmin.`);
    sel.clear();
    setPurgingPicked(false);
  };

  return (
    <DashboardShell active="Recycle bin" nav={staff.nav} office={staff.office} navLabel="Staff">
      <StaffHeader eyebrow="Registrar admin" title="Recycle bin">
        <label htmlFor="bin-search" className="sr-only">
          Search the recycle bin
        </label>
        <input
          id="bin-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search deleted items"
          className="glass w-full rounded-2xl px-5 py-3.5 text-sm text-fg outline-none placeholder:text-fg/45 focus:ring-2 focus:ring-accent/40 sm:w-80"
        />
      </StaffHeader>

      <p className="mt-6 max-w-2xl text-fg/70">
        Everything deleted on the registrar side lands here first, with who deleted it and when. Restore an item to put it
        back exactly where it was.
      </p>

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold">Deleted items</h2>
          <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
            {filters.map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full border px-5 py-3 text-sm font-semibold tabular-nums transition ${
                    on ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
                  }`}
                >
                  {f.label} &middot; {entries.filter(f.match).length}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="min-h-[1.5rem] min-w-0 text-sm text-accent" role="status" aria-live="polite">
            {message}
          </p>
          <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => setRestoringAll(true)}
            className="btn-outline !px-5 !py-2.5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Restore all{rows.length ? ` (${rows.length})` : ""}
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => setPurgingAll(true)}
            className="rounded-full border border-red-500/50 px-5 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            Delete all{rows.length ? ` (${rows.length})` : ""}
          </button>
          </div>
        </div>

        <SelectBar sel={sel} noun="deleted items">
          <button type="button" onClick={() => setRestoringPicked(true)} className="btn-outline !px-5 !py-2.5">
            Restore selected ({sel.count})
          </button>
          <button type="button" onClick={() => setPurgingPicked(true)} className={deleteSelectedClass}>
            Delete selected forever ({sel.count})
          </button>
        </SelectBar>

        <ul className="mt-2">
          {paged.rows.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b border-fg/10 py-5 last:border-b-0">
              <div className="mt-1">
                <RowCheck sel={sel} item={e} label={`Select ${e.title}`} />
              </div>
              <div className="min-w-0 flex-1 basis-72">
                <p className="text-xs font-semibold uppercase tracking-widest text-fg/55">{kindLabel[e.kind]}</p>
                <p className="mt-1 break-words text-lg font-semibold">{e.title}</p>
                {e.detail && <p className="mt-0.5 text-sm text-fg/65">{e.detail}</p>}
                <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-fg/75">
                  <span>
                    Deleted by <span className="font-semibold text-fg">{e.deletedBy.name}</span>{" "}
                    <span className="text-fg/55">({e.deletedBy.id})</span>
                  </span>
                  <time dateTime={e.deletedAt} className="tabular-nums text-fg/75">
                    {formatWhen(e.deletedAt)}
                  </time>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => restore(e)} className="btn-outline !px-6 !py-3">
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => setToPurge(e)}
                  aria-label={`Delete ${e.title} forever`}
                  className="text-sm font-semibold text-red-500 hover:underline"
                >
                  Delete forever
                </button>
              </div>
            </li>
          ))}
        </ul>

        <Pager paged={paged} label="deleted items" />

        {rows.length === 0 && (
          <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
            {entries.length === 0
              ? "The recycle bin is empty. Deleted requests, accounts and options will show up here."
              : "Nothing in the recycle bin matches your search or filter."}
          </p>
        )}
      </section>

      {restoringPicked && (
        <ConfirmDialog title={`Restore ${sel.count} selected ${sel.count === 1 ? "item" : "items"}?`} confirmLabel="Restore selected" onConfirm={restorePicked} onClose={() => setRestoringPicked(false)}>
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {sel.rows.map((e) => (
              <li key={e.id}>
                <strong className="text-fg">{e.title}</strong> &middot; {kindLabel[e.kind]}
              </li>
            ))}
          </ul>
          <p>Only these will be put back where they were; the rest stay in the recycle bin.</p>
        </ConfirmDialog>
      )}

      {purgingPicked && (
        <ConfirmDialog title={`Delete ${sel.count} selected ${sel.count === 1 ? "item" : "items"} for good?`} confirmLabel="Delete selected forever" onConfirm={purgePicked} onClose={() => setPurgingPicked(false)}>
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {sel.rows.map((e) => (
              <li key={e.id}>
                <strong className="text-fg">{e.title}</strong> &middot; {kindLabel[e.kind]}
              </li>
            ))}
          </ul>
          <p>
            They will be removed from the recycle bin and you will not be able to restore them yourself. They go to the superadmin’s recycle bin,
            where they are kept. The other items stay here.
          </p>
        </ConfirmDialog>
      )}

      {restoringAll && (
        <ConfirmDialog title="Restore all?" confirmLabel="Restore all" onConfirm={restoreAll} onClose={() => setRestoringAll(false)}>
          <p>
            <strong className="text-fg">{rows.length}</strong> {rows.length === 1 ? "item" : "items"}
            {q || filter !== "all" ? " matching your search or filter" : ""} will be put back where {rows.length === 1 ? "it was" : "they were"}.
          </p>
        </ConfirmDialog>
      )}

      {purgingAll && (
        <ConfirmDialog title="Delete all for good?" confirmLabel="Delete all forever" onConfirm={purgeAll} onClose={() => setPurgingAll(false)}>
          <p>
            <strong className="text-fg">{rows.length}</strong> {rows.length === 1 ? "item" : "items"}
            {q || filter !== "all" ? " matching your search or filter" : ""} will be removed from the recycle bin. You will not be able to restore {rows.length === 1 ? "it" : "them"} yourself. It goes to the
            superadmin’s recycle bin, where it is kept.
          </p>
        </ConfirmDialog>
      )}

      {toPurge && (
        <ConfirmDialog title="Delete this for good?" confirmLabel="Delete forever" onConfirm={purge} onClose={() => setToPurge(null)}>
          <p>
            <strong className="text-fg">{toPurge.title}</strong> will be removed from the recycle bin. You will not be able to restore it yourself. It goes to the superadmin’s recycle bin,
            where it is kept.
          </p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}