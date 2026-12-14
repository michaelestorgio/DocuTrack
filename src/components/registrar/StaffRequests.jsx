import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useMemo, useState } from "react";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { useSavedState } from "../../lib/useSavedState.js";
import StatusFilter from "../shared/StatusFilter.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader, StatusBadge, DelayedBadge, UndoNotice, copiesLabel } from "./StaffParts.jsx";
import { useRequestOptions } from "./optionsStore.js";
import { delayOf } from "./delay.js";
import { getWorkspace } from "../superadmin/workspace.js";
import { staff } from "../../data.js";
import { useStaffRequests, useRequestsState, loadRequests, groupOf } from "./staffStore.js";
import { trashRequest, trashRequests } from "./recycleStore.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { useSelection, checkboxClass } from "../shared/Selection.jsx";
import { markRequestsSeen } from "./newRequestsStore.js";
import { totalLabel } from "./requestsApi.js";
import { useNeedsReply } from "../shared/RequestChat.jsx";

const cols = "grid-cols-[1.75rem_1.1fr_1.4fr_1.8fr_0.6fr_1.2fr_1fr]";

const box = checkboxClass;

// shown when the requester sent the last message and nobody answered
const ReplyBadge = ({ show }) =>
  show ? <span className="inline-block whitespace-nowrap rounded-full bg-accent/15 px-4 py-1.5 text-sm font-semibold text-accent">Needs reply</span> : null;

export default function StaffRequests() {
  const requests = useStaffRequests();
  const needsReply = useNeedsReply();
  const { documents } = useRequestOptions();
  // requests past the expected days (ref -> details)
  const delayed = useMemo(() => {
    const now = new Date();
    return new Map(requests.map((r) => [r.ref, delayOf(r, documents, now)]).filter(([, d]) => d));
  }, [requests, documents]);
  const tabs = useMemo(() => [...staff.filters, { id: "delayed", label: "Delayed" }], []);
  const { status: loadStatus, error: loadError } = useRequestsState();
  const ws = getWorkspace();
  const [filter, setFilter] = useSavedState("filter", "all", { account: true });
  const [query, setQuery] = useDraft("search", "");
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deletingPicked, setDeletingPicked] = useState(false);

  // opening this page clears the new requests number in the menu
  useEffect(() => {
    markRequestsSeen();
  }, []);

  // coming from an Overview card: open that tab and clear old search
  useEffect(() => {
    const tab = sessionStorage.getItem("docutrack:requests-tab");
    if (!tab) return;
    sessionStorage.removeItem("docutrack:requests-tab");
    if (tabs.some((f) => f.id === tab)) {
      setFilter(tab);
      setQuery("");
    }
  }, []);

  const confirmDelete = () => {
    const entry = trashRequest(toDelete.ref);
    setNotice(entry ? { text: `${toDelete.ref} was moved to the recycle bin.`, id: entry.id } : null);
    setToDelete(null);
  };

  const confirmDeleteAll = () => {
    const entries = trashRequests(rows.map((r) => r.ref));
    setNotice(
      entries.length
        ? { text: `${entries.length} ${entries.length === 1 ? "request was" : "requests were"} moved to the recycle bin.`, ids: entries.map((e) => e.id) }
        : null,
    );
    setDeletingAll(false);
  };

  const confirmDeletePicked = () => {
    const entries = trashRequests(sel.rows.map((r) => r.ref));
    setNotice(
      entries.length
        ? { text: `${entries.length} ${entries.length === 1 ? "request was" : "requests were"} moved to the recycle bin.`, ids: entries.map((e) => e.id) }
        : null,
    );
    sel.clear();
    setDeletingPicked(false);
  };

  const inTab = (r, id) => (id === "all" ? true : id === "delayed" ? delayed.has(r.ref) : id === "awaiting" ? r.status === "Awaiting payment" : groupOf(r) === id);
  const count = (id) => requests.filter((r) => inTab(r, id)).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter(
      (r) =>
        inTab(r, filter) &&
        (!q ||
          [r.ref, r.student, r.shortName, r.studentNumber, r.type, r.doc].some((v) => (v || "").toLowerCase().includes(q))),
    );
  }, [requests, filter, query, delayed]);
  const paged = usePaged(rows, `${filter}|${query}`);

  // ticks stay when changing pages, searching or filtering
  const sel = useSelection(rows, paged.rows, (r) => r.ref, requests);
  const pickedRows = sel.rows;
  const picked = { has: (ref) => sel.has({ ref }) };
  const togglePick = (ref) => sel.toggle({ ref });
  const allOnPage = sel.pageAll;
  const pagePicked = sel.pageSome ? 1 : 0;
  const togglePage = sel.togglePage;
  const pageRefs = paged.rows;

  return (
    <DashboardShell active="Requests" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow="Every request from students and alumni" title="Requests">
        <label htmlFor="staff-search" className="sr-only">
          Search requests
        </label>
        <input
          id="staff-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search requests"
          className="glass w-full rounded-2xl px-5 py-3.5 text-sm text-fg outline-none placeholder:text-fg/45 focus:ring-2 focus:ring-accent/40 sm:w-80"
        />
      </StaffHeader>

      <UndoNotice notice={notice} setNotice={setNotice} />

      {loadError && (
        <p role="alert" className="glass mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-6 py-4 text-sm text-red-500">
          <span>{loadError}</span>
          <button type="button" onClick={loadRequests} className="border-b-2 border-accent font-semibold text-fg hover:text-accent">
            Try again
          </button>
        </p>
      )}

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold">All requests</h2>
          <StatusFilter filters={tabs} value={filter} onChange={setFilter} count={count} />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-fg/70" role="status">
            {pickedRows.length > 0 ? (
              <>
                <span className="font-semibold tabular-nums text-fg">{pickedRows.length}</span> selected{" "}
                {sel.hidden > 0 && <span className="text-fg/60"> ({sel.hidden} not shown by your search or filter)</span>}
                <button type="button" onClick={sel.clear} className="ml-2 font-semibold text-accent hover:underline">
                  Clear
                </button>
              </>
            ) : (
              rows.length > 0 && "Tick the boxes to delete several requests at once."
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {pickedRows.length > 0 && (
              <button
                type="button"
                onClick={() => setDeletingPicked(true)}
                className="rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600"
              >
                Delete selected ({pickedRows.length})
              </button>
            )}
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => setDeletingAll(true)}
              className="rounded-full border border-red-500/50 px-5 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Delete all{rows.length ? ` (${rows.length})` : ""}
            </button>
          </div>
        </div>

        <div className="mt-6 hidden lg:block">
          <div className={`grid ${cols} gap-4 rounded-2xl bg-fg/[0.06] px-6 py-4 text-xs font-semibold uppercase tracking-widest text-fg/65`}>
            <input
              type="checkbox"
              aria-label="Select all requests on this page"
              checked={allOnPage}
              ref={(el) => el && (el.indeterminate = pagePicked > 0 && !allOnPage)}
              onChange={togglePage}
              disabled={pageRefs.length === 0}
              className={box}
            />
            <span>Reference</span>
            <span>Requester</span>
            <span>Document</span>
            <span>Filed</span>
            <span>Status</span>
            <span className="sr-only">Actions</span>
          </div>
          <ul>
            {paged.rows.map((r) => (
              <li key={r.ref} className={`grid ${cols} items-center gap-4 border-b border-fg/10 px-6 py-5 ${picked.has(r.ref) ? "bg-fg/[0.05]" : ""}`}>
                <input type="checkbox" aria-label={`Select ${r.ref}`} checked={picked.has(r.ref)} onChange={() => togglePick(r.ref)} className={box} />
                <span className="whitespace-nowrap font-semibold tabular-nums">{r.ref}</span>
                <span className="min-w-0">
                  <span className="block break-words font-medium">{r.shortName}</span>
                  <span className="block text-sm text-fg/60">{r.type}{r.studentNumber ? <> &middot; <span className="whitespace-nowrap tabular-nums">{r.studentNumber}</span></> : null}</span>
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{r.doc}</span>
                  <span className="block text-sm text-fg/60">{copiesLabel(r.copies)} &middot; {totalLabel(r.total)}</span>
                </span>
                <span className="text-fg/70">{r.filed}</span>
                <span className="flex flex-col items-start gap-2">
                  {delayed.has(r.ref) ? <DelayedBadge info={delayed.get(r.ref)} /> : <StatusBadge status={r.status} />}
                  <ReplyBadge show={needsReply.has(r.ref)} />
                </span>
                <span className="flex items-center justify-self-end gap-4">
                  <a
                    href={`${ws.base}-request-${r.ref}`}
                    className="border-b-2 border-accent px-1 pb-1 text-sm font-semibold hover:text-accent"
                  >
                    Open
                  </a>
                  <button type="button" onClick={() => setToDelete(r)} aria-label={`Delete ${r.ref}`} className="text-sm font-semibold text-red-500 hover:underline">
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <ul className="mt-8 space-y-3 lg:hidden">
          {paged.rows.map((r) => (
            <li key={r.ref} className={`rounded-2xl border p-4 ${picked.has(r.ref) ? "border-accent/60 bg-fg/[0.07]" : "border-fg/10 bg-fg/[0.03]"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <label className="flex items-center gap-3 whitespace-nowrap font-semibold tabular-nums">
                  <input type="checkbox" aria-label={`Select ${r.ref}`} checked={picked.has(r.ref)} onChange={() => togglePick(r.ref)} className={box} />
                  {r.ref}
                </label>
                <span className="flex flex-col items-end gap-2">
                  {delayed.has(r.ref) ? <DelayedBadge info={delayed.get(r.ref)} /> : <StatusBadge status={r.status} />}
                  <ReplyBadge show={needsReply.has(r.ref)} />
                </span>
              </div>
              <p className="mt-2 font-medium">{r.shortName} <span className="font-normal text-fg/60">&middot; {r.type}{r.studentNumber ? ` · ${r.studentNumber}` : ""}</span></p>
              <p className="text-sm text-fg/60">
                {r.doc} &middot; {copiesLabel(r.copies)} &middot; {totalLabel(r.total)}
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-fg/60">
                <span>Filed {r.filed}</span>
                <span className="flex items-center gap-4">
                  <a href={`${ws.base}-request-${r.ref}`} className="border-b-2 border-accent font-semibold text-fg">
                    Open
                  </a>
                  <button type="button" onClick={() => setToDelete(r)} aria-label={`Delete ${r.ref}`} className="font-semibold text-red-500">
                    Delete
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>

        {rows.length === 0 && (
          <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
            {loadStatus === "loading" || loadStatus === "idle"
              ? "Loading requests…"
              : requests.length === 0
                ? loadError ? "" : "No requests yet. New requests show up here."
                : "No requests match your search. Clear it or pick another filter."}
          </p>
        )}
        <Pager paged={paged} label="requests" />
      </section>
      {deletingAll && (
        <ConfirmDialog title="Move all these requests to the recycle bin?" confirmLabel="Move all to recycle bin" onConfirm={confirmDeleteAll} onClose={() => setDeletingAll(false)}>
          <p>
            <strong className="text-fg">{rows.length}</strong> {rows.length === 1 ? "request" : "requests"}
            {query.trim() || filter !== "all" ? " shown in the list" : ""} will leave the Requests list.
          </p>
          <p>Your name and the time are recorded for each one. {ws.isSuper ? "Use Undo right after, or restore them from the registrar’s recycle bin." : "You can restore them from the recycle bin."}</p>
        </ConfirmDialog>
      )}

      {deletingPicked && (
        <ConfirmDialog
          title={`Move ${pickedRows.length} selected ${pickedRows.length === 1 ? "request" : "requests"} to the recycle bin?`}
          confirmLabel="Move selected to recycle bin"
          onConfirm={confirmDeletePicked}
          onClose={() => setDeletingPicked(false)}
        >
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {pickedRows.map((r) => (
              <li key={r.ref}>
                <strong className="text-fg">{r.ref}</strong> &middot; {r.doc} for {r.student}
              </li>
            ))}
          </ul>
          <p>Only these will leave the Requests list; the other requests stay. Your name and the time are recorded for each one. {ws.isSuper ? "Use Undo right after, or restore them from the registrar’s recycle bin." : "You can restore them from the recycle bin."}</p>
        </ConfirmDialog>
      )}

      {toDelete && (
        <ConfirmDialog title="Move this request to the recycle bin?" confirmLabel="Move to recycle bin" onConfirm={confirmDelete} onClose={() => setToDelete(null)}>
          <p>
            <strong className="text-fg">{toDelete.ref}</strong> · {toDelete.doc} for {toDelete.student}
          </p>
          <p>It will leave the Requests list. Your name and the time are recorded. {ws.isSuper ? "Use Undo right after, or restore it from the registrar’s recycle bin." : "You can restore it from the recycle bin."}</p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}