import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useState } from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader } from "../registrar/StaffParts.jsx";
import ConfirmDialog from "../registrar/ConfirmDialog.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { useSelection, RowCheck, SelectBar, deleteSelectedClass } from "../shared/Selection.jsx";
import { getWorkspace } from "./workspace.js";
import {
  useSuperBin, useOwnBin, useRecycleBin, loadRequestBins, purgeEntry, purgeMany, sendBackToRegistrar, sendBackManyToRegistrar, restoreMany, restoreEntry, purgeFromSuperBin, purgeManyFromSuper,
  purgeOwnEntry, purgeManyOwn, kindLabel, formatWhen,
} from "../registrar/recycleStore.js";

const filters = [
  { id: "all", label: "All", match: () => true },
  { id: "request", label: "Requests", match: (e) => e.kind === "request" },
  { id: "account", label: "Accounts", match: (e) => e.kind === "account" },
  { id: "year", label: "School years", match: (e) => e.kind === "schoolYear" },
  { id: "option", label: "Options", match: (e) => !["request", "schoolYear", "account", "feedback"].includes(e.kind) },
  { id: "feedback", label: "Feedback", match: (e) => e.kind === "feedback" },
];

// superadmin recycle bins, three lists
// registrar's bin: restore or delete forever
// deleted forever by registrar: can restore
// superadmins' bin: shared by all superadmins
export default function SuperRecycleBin() {
  const ws = getWorkspace();
  const fromRegistrar = useSuperBin();
  const mineEntries = useOwnBin();
  const registrarBin = useRecycleBin();
  const [view, setView] = useSavedState("view", "registrar", { account: true });
  const mine = view === "mine";
  const staffBin = view === "staffbin";
  const inPlace = mine || staffBin; // restore puts the item back in place
  const entries = mine ? mineEntries : staffBin ? registrarBin : fromRegistrar;
  const [filter, setFilter] = useSavedState("filter", "all", { account: true });
  const [query, setQuery] = useDraft("search", "");
  const [message, setMessage] = useState("");
  const [toPurge, setToPurge] = useState(null);
  const [purgingAll, setPurgingAll] = useState(false);
  const [restoringAll, setRestoringAll] = useState(false);
  const [restoringPicked, setRestoringPicked] = useState(false);
  const [purgingPicked, setPurgingPicked] = useState(false);

  // load the registrar's deleted requests on open
  useEffect(() => {
    loadRequestBins().then((error) => error && setMessage(error));
  }, []);

  const current = filters.find((f) => f.id === filter);
  const q = query.trim().toLowerCase();
  const rows = entries.filter(
    (e) =>
      current.match(e) &&
      (!q ||
        [e.title, e.detail, kindLabel[e.kind], e.deletedBy.name, e.deletedBy.id, e.purgedBy?.name, e.purgedBy?.id, e.purgedAt && formatWhen(e.purgedAt)].some((v) =>
          (v || "").toLowerCase().includes(q),
        )),
  );

  // list is paged, but Restore all and Delete all use every row
  const paged = usePaged(rows, `${view}|${filter}|${query}`);
  const sel = useSelection(rows, paged.rows, (e) => e.id, entries);

  const switchView = (next) => {
    setView(next);
    setFilter("all");
    setQuery("");
    setMessage("");
  };
  const sendBack = (e) => {
    const res = inPlace ? restoreEntry(e.id) : sendBackToRegistrar(e.id);
    setMessage(
      res.ok ? (inPlace ? `${e.title} was restored to where it was.` : `${e.title} was restored to the registrar’s recycle bin.`) : res.reason,
    );
  };
  const purge = () => {
    (mine ? purgeOwnEntry : staffBin ? purgeEntry : purgeFromSuperBin)(toPurge.id);
    setMessage(staffBin ? `${toPurge.title} was moved to “Deleted forever by the registrar”.` : `${toPurge.title} was deleted for good.`);
    setToPurge(null);
  };
  const restoreAll = () => {
    const ids = rows.map((e) => e.id);
    const { restored, failed } = inPlace ? restoreMany(ids) : sendBackManyToRegistrar(ids);
    const n = restored.length;
    const done = `${n} ${n === 1 ? "item was" : "items were"} ${inPlace ? "restored to where they were" : "restored to the registrar’s recycle bin"}.`;
    setMessage(failed.length ? `${done} ${failed.length} could not be restored: ${failed.map((f) => f.reason).join(" ")}` : done);
    setRestoringAll(false);
  };
  const restorePicked = () => {
    const ids = sel.rows.map((e) => e.id);
    const { restored, failed } = inPlace ? restoreMany(ids) : sendBackManyToRegistrar(ids);
    const n = restored.length;
    const done = `${n} ${n === 1 ? "item was" : "items were"} ${inPlace ? "restored to where they were" : "restored to the registrar’s recycle bin"}.`;
    setMessage(failed.length ? `${done} ${failed.length} could not be restored: ${failed.map((x) => x.reason).join(" ")}` : done);
    sel.clear();
    setRestoringPicked(false);
  };
  const purgePicked = () => {
    const n = sel.count;
    (mine ? purgeManyOwn : staffBin ? purgeMany : purgeManyFromSuper)(sel.rows.map((e) => e.id));
    setMessage(`${n} ${n === 1 ? "item was" : "items were"} ${staffBin ? "moved to “Deleted forever by the registrar”" : "deleted for good"}.`);
    sel.clear();
    setPurgingPicked(false);
  };
  const purgeAll = () => {
    (mine ? purgeManyOwn : staffBin ? purgeMany : purgeManyFromSuper)(rows.map((e) => e.id));
    setMessage(
      `${rows.length} ${rows.length === 1 ? "item was" : "items were"} ${staffBin ? "moved to “Deleted forever by the registrar”" : "deleted for good"}.`,
    );
    setPurgingAll(false);
  };

  return (
    <DashboardShell active="Recycle bin" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow="Superadmin" title="Recycle bin">
        <label htmlFor="sbin-search" className="sr-only">
          Search the recycle bin
        </label>
        <input
          id="sbin-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search deleted items"
          className="glass w-full rounded-2xl px-5 py-3.5 text-sm text-fg outline-none placeholder:text-fg/45 focus:ring-2 focus:ring-accent/40 sm:w-80"
        />
      </StaffHeader>

      <div role="group" aria-label="Choose a recycle bin" className="mt-6 flex flex-wrap gap-2">
        {[
          ["registrar", "Deleted forever by the registrar", fromRegistrar.length],
          ["mine", "Deleted by superadmins", mineEntries.length],
          ["staffbin", "Registrar’s recycle bin", registrarBin.length],
        ].map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => switchView(id)}
            className={`rounded-full border px-6 py-3 text-sm font-semibold tabular-nums transition ${
              view === id ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
            }`}
          >
            {label} &middot; {count}
          </button>
        ))}
      </div>

      <p className="mt-6 max-w-2xl text-fg/70">
        {staffBin ? (
          <>
            This is the registrar’s own recycle bin: everything deleted on the registrar side lands here first, with who deleted it and when.
            <strong className="text-fg"> Restore</strong> puts it back where it was.
            <strong className="text-fg"> Delete forever</strong> moves it to “Deleted forever by the registrar”, with your name on it.
          </>
        ) : mine ? (
          <>
            This recycle bin is shared by all superadmins. Whatever a superadmin deletes goes here instead of the registrar’s recycle bin,
            with the name of the superadmin who deleted it.
            <strong className="text-fg"> Restore</strong> puts it back where it was.
            <strong className="text-fg"> Delete forever</strong> removes it for good.
          </>
        ) : (
          <>
            When the registrar deletes something forever from the registrar’s recycle bin, it comes here instead of disappearing.
            <strong className="text-fg"> Restore</strong> puts it back in the registrar’s recycle bin, where the registrar can restore it to where it was.
            <strong className="text-fg"> Delete forever</strong> here removes it for good.
          </>
        )}
      </p>

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold">{staffBin ? "Registrar’s recycle bin" : mine ? "Deleted by superadmins" : "Deleted forever by the registrar"}</h2>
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
                <p className="mt-3 text-sm text-fg/75">
                  Deleted by <span className="font-semibold text-fg">{e.deletedBy.name}</span> <span className="text-fg/55">({e.deletedBy.id})</span> ·{" "}
                  <span className="tabular-nums">{formatWhen(e.deletedAt)}</span>
                </p>
                {e.purgedBy && (
                  <p className="mt-1 text-sm text-fg/75">
                    Deleted forever by <span className="font-semibold text-fg">{e.purgedBy.name}</span> <span className="text-fg/55">({e.purgedBy.id})</span> ·{" "}
                    <time dateTime={e.purgedAt} className="tabular-nums">
                      {formatWhen(e.purgedAt)}
                    </time>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => sendBack(e)} aria-label={inPlace ? `Restore ${e.title}` : `Restore ${e.title} to the registrar’s recycle bin`} className="btn-outline !px-6 !py-3">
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
              ? staffBin
                ? "The registrar’s recycle bin is empty. Items the registrar deletes will show up here first."
                : mine
                ? "Nothing here yet. Items deleted by a superadmin will show up here."
                : "Nothing here yet. Items the registrar deletes forever will show up here."
              : "Nothing here matches your search or filter."}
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
          <p>Only these will be {inPlace ? "put back where they were" : "sent back to the registrar’s recycle bin"}; the rest stay here.</p>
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
            {staffBin ? "These will be moved to “Deleted forever by the registrar”. They can still be sent back from there." : "These will be removed for good. This cannot be undone."} The other items stay.
          </p>
        </ConfirmDialog>
      )}
      {restoringAll && (
        <ConfirmDialog title="Restore all?" confirmLabel="Restore all" onConfirm={restoreAll} onClose={() => setRestoringAll(false)}>
          <p>
            <strong className="text-fg">{rows.length}</strong> {rows.length === 1 ? "item" : "items"}
            {q || filter !== "all" ? " matching your search or filter" : ""} will be {inPlace ? "put back where they were" : "sent back to the registrar’s recycle bin"}.
          </p>
        </ConfirmDialog>
      )}
      {purgingAll && (
        <ConfirmDialog title="Delete all for good?" confirmLabel="Delete all forever" onConfirm={purgeAll} onClose={() => setPurgingAll(false)}>
          <p>
            <strong className="text-fg">{rows.length}</strong> {rows.length === 1 ? "item" : "items"}
            {q || filter !== "all" ? " matching your search or filter" : ""}{" "}
            {staffBin ? "will be moved to “Deleted forever by the registrar”. They can still be sent back from there." : "will be removed for good. This cannot be undone."}
          </p>
        </ConfirmDialog>
      )}
      {toPurge && (
        <ConfirmDialog title="Delete this for good?" confirmLabel="Delete forever" onConfirm={purge} onClose={() => setToPurge(null)}>
          <p>
            <strong className="text-fg">{toPurge.title}</strong> {staffBin ? "will be moved to “Deleted forever by the registrar”. It can still be sent back from there." : "will be removed for good. This one cannot be undone."}
          </p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}