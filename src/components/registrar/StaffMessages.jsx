import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { useDraft } from "../../lib/useDraft.js";
import { usePaged, Pager } from "../shared/Pager.jsx";
import Select from "../shared/Select.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader } from "./StaffParts.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { errorText } from "./requestsApi.js";
import StaffMessageDialog from "./StaffMessageDialog.jsx";

const ROLE = { staff: "Registrar", superadmin: "Superadmin", student: "Student", alumni: "Alumni" };

const when = (iso) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const FILTERS = [
  { id: "all", label: "All" },
  { id: "todo", label: "Unread or needs reply" },
  { id: "requesters", label: "From requesters" },
  { id: "staff", label: "From registrars" },
  { id: "superadmin", label: "From superadmins" },
];

// tabs in "Start a message"
const GROUPS = [
  { role: "staff", label: "Registrars", empty: "There are no other registrar accounts to message yet." },
  { role: "superadmin", label: "Superadmins", empty: "There are no other superadmin accounts to message yet." },
];

// registrars and superadmins you can message, rows is null while loading
// uses message_contacts() in supabase/message_contacts.sql
function useContacts() {
  const [state, setState] = useState({ rows: null, error: "" });
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (!supabase || document.visibilityState !== "visible") return;
      const { data, error } = await supabase.rpc("message_contacts");
      if (!live) return;
      setState((s) =>
        error
          ? {
              ...s,
              error: /message_contacts|does not exist|schema cache/i.test(error.message || "") ? "The contact list is not set up yet. Run supabase/message_contacts.sql in Supabase." : errorText(error),
            }
          : { rows: data, error: "" },
      );
    };
    load();
    const timer = setInterval(load, 20 * 1000);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  return state;
}

// all messages sent to this account in one place
// uses staff_inbox() in supabase/staff_messages.sql
export default function StaffMessages() {
  const ws = getWorkspace();
  const contacts = useContacts();
  const [group, setGroup] = useDraft("message-group", "staff");
  const [state, setState] = useState({ status: "loading", data: null, error: "" });
  const [filter, setFilter] = useDraft("filter", "all");
  const [query, setQuery] = useDraft("search", "");
  const [chatId, setChatId] = useDraft("staff-chat-open", "");

  const load = useCallback(async () => {
    if (!supabase) return setState({ status: "error", data: null, error: "Supabase is not set up." });
    if (document.visibilityState !== "visible") return;
    const { data, error } = await supabase.rpc("staff_inbox");
    setState((s) =>
      error
        ? {
            status: s.data ? "ready" : "error",
            data: s.data,
            error: /staff_inbox|does not exist|schema cache/i.test(error.message || "") ? "Messages are not set up yet. Run supabase/staff_messages.sql in Supabase." : errorText(error),
          }
        : { status: "ready", data, error: "" },
    );
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15 * 1000);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [load]);

  // one list, newest first
  const items = useMemo(() => {
    const d = state.data;
    if (!d) return [];
    const fromRequests = (d.requests || []).map((r) => ({
      key: `r-${r.ref}`,
      kind: "requesters",
      title: `${r.ref} · ${r.doc}`,
      who: r.role === "student" || r.role === "alumni" ? `${r.name} (${ROLE[r.role] || r.role})` : `${r.name} (${ROLE[r.role] || r.role}, reply sent)`,
      tag: "Request",
      body: r.unsent ? "Message unsent" : r.body,
      unsent: !!r.unsent,
      at: r.at,
      count: r.count,
      todo: !!r.needs_reply,
      todoLabel: "Needs reply",
      href: `${ws.base}-request-${r.ref}`,
      search: `${r.ref} ${r.doc} ${r.name} ${r.unsent ? "" : r.body}`,
    }));
    const fromPeople = (d.people || []).map((p) => ({
      key: `p-${p.id}`,
      kind: p.role === "superadmin" ? "superadmin" : "staff",
      title: p.name,
      who: p.mine ? "You" : p.name,
      tag: ROLE[p.role] || "Staff",
      body: p.unsent ? "Message unsent" : p.body,
      unsent: !!p.unsent,
      at: p.at,
      count: null,
      todo: p.unread > 0,
      todoLabel: `${p.unread} unread`,
      personId: p.id,
      person: p,
      search: `${p.name} ${p.unsent ? "" : p.body}`,
    }));
    return [...fromRequests, ...fromPeople].sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [state.data, ws.base]);

  const inFilter = (i, id) => id === "all" || (id === "todo" ? i.todo : i.kind === id);
  const count = (id) => items.filter((i) => inFilter(i, id)).length;
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((i) => inFilter(i, filter) && words.every((w) => i.search.toLowerCase().includes(w)));
  }, [items, filter, query]);
  const paged = usePaged(rows, `${filter}|${query}`, 5, "page-messages");

  // who the chat is with. use Online staff if found, else the inbox
  const others = contacts.rows || [];
  const current = GROUPS.find((g) => g.role === group) || GROUPS[0];
  const shownContacts = others.filter((c) => c.role === current.role);
  // unread messages per tab, so none get missed in the hidden one
  const unreadIn = (role) => (state.data?.people || []).filter((p) => p.role === role).reduce((n, p) => n + Number(p.unread || 0), 0);
  const chatWith =
    others.find((s) => s.id === chatId) ||
    (chatId ? (() => { const p = state.data?.people?.find((x) => x.id === chatId); return p ? { id: p.id, name: p.name, email: "", online: false } : null; })() : null);

  return (
    <DashboardShell active="Messages" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow="From requesters, the Registrar and the superadmin" title="Messages">
        <label htmlFor="messages-search" className="sr-only">
          Search messages
        </label>
        <input
          id="messages-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search messages"
          className="glass w-full rounded-2xl px-5 py-3.5 text-sm text-fg outline-none placeholder:text-fg/45 focus:ring-2 focus:ring-accent/40 sm:w-80"
        />
      </StaffHeader>

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="new-message-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="new-message-title" className="font-display text-xl font-semibold">Start a message</h2>
          <div role="group" aria-label="Who to message" className="flex gap-1 rounded-full bg-fg/[0.06] p-1">
            {GROUPS.map((g) => (
              <button
                key={g.role}
                type="button"
                aria-pressed={current.role === g.role}
                onClick={() => setGroup(g.role)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  current.role === g.role ? "bg-brand-gradient text-onbrand" : "text-fg/80 hover:text-fg"
                }`}
              >
                {g.label}
                {unreadIn(g.role) > 0 && (
                  <span className="rounded-full bg-ink px-2 text-xs font-bold tabular-nums text-fg">
                    {unreadIn(g.role)}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        {contacts.error && <p className="mt-3 text-sm text-red-500" role="alert">{contacts.error}</p>}
        {contacts.rows === null ? (
          !contacts.error && <p className="mt-3 text-sm text-fg/65" role="status">Loading…</p>
        ) : shownContacts.length === 0 ? (
          <p className="mt-3 text-sm text-fg/65" role="status">{current.empty}</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {shownContacts.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setChatId(s.id)}
                  className="inline-flex items-center gap-2 rounded-full border border-fg/20 px-4 py-2 text-sm font-semibold transition hover:border-accent/70"
                >
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${s.online ? "bg-green-400" : "bg-fg/35"}`} />
                  {s.name}
                  <span className="sr-only">{s.online ? " (online)" : " (offline)"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10" aria-labelledby="inbox-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="inbox-title" className="font-display text-3xl font-semibold">Inbox</h2>
          <div className="w-full sm:w-72">
            <label htmlFor="messages-filter" className="sr-only">
              Filter messages
            </label>
            <Select
              id="messages-filter"
              name="messages-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              searchable={false}
              className="glass w-full rounded-full border border-fg/20 px-5 py-3 text-sm font-semibold tabular-nums outline-none transition hover:border-fg/45 focus:ring-2 focus:ring-accent/40"
            >
              {FILTERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} &middot; {count(f.id)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {state.error && (
          <p role="alert" className="mt-6 rounded-2xl bg-fg/[0.05] px-6 py-4 text-sm text-fg/80">
            {state.error}{" "}
            <button type="button" onClick={load} className="font-semibold text-accent hover:underline">
              Try again
            </button>
          </p>
        )}
        {state.status === "loading" && <p className="mt-6 text-sm text-fg/65" role="status">Loading messages…</p>}
        {state.status === "ready" && items.length === 0 && (
          <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-sm text-fg/65" role="status">
            No messages yet. Requesters can write on a delayed request, and you can message other staff above.
          </p>
        )}
        {state.status === "ready" && items.length > 0 && rows.length === 0 && (
          <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-sm text-fg/65" role="status">
            No messages match. Clear the search or pick another filter.
          </p>
        )}

        <ul className="mt-6 space-y-3">
          {paged.rows.map((i) => {
            const inner = (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="rounded-full bg-fg/10 px-3 py-0.5 text-xs font-semibold text-fg/75">{i.tag}</span>
                    <span className="min-w-0 truncate font-semibold">{i.title}</span>
                    {i.todo && <span className="rounded-full bg-accent/15 px-3 py-0.5 text-xs font-semibold text-accent">{i.todoLabel}</span>}
                  </p>
                  <time dateTime={i.at} className="shrink-0 text-xs text-fg/55">{when(i.at)}</time>
                </div>
                <p className={`mt-2 truncate text-sm ${i.unsent ? "italic text-fg/55" : "text-fg/75"}`}>
                  <span className="text-fg/55">{i.who}: </span>
                  {i.body}
                </p>
                {i.count > 1 && <p className="mt-1 text-xs text-fg/55">{i.count} messages in this conversation</p>}
              </>
            );
            const cls = "block w-full rounded-2xl border border-fg/10 bg-fg/[0.03] px-5 py-4 text-left transition hover:border-accent/50";
            return (
              <li key={i.key}>
                {i.href ? (
                  <a href={i.href} className={cls}>{inner}</a>
                ) : (
                  <button type="button" onClick={() => setChatId(i.personId)} className={cls}>{inner}</button>
                )}
              </li>
            );
          })}
        </ul>
        <Pager paged={paged} label="conversations" />
      </section>

      {chatWith && <StaffMessageDialog person={chatWith} onClose={() => { setChatId(""); load(); }} onRead={load} />}
    </DashboardShell>
  );
}