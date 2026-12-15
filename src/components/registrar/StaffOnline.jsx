import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "./requestsApi.js";
import { formatWhen } from "./recycleStore.js";
import { useDraft } from "../../lib/useDraft.js";
import StaffMessageDialog, { useStaffUnread } from "./StaffMessageDialog.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import StatusFilter from "../shared/StatusFilter.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";

// choices for the dropdown, only superadmins see it
const FILTERS = [
  { id: "all", label: "All accounts" },
  { id: "staff", label: "Registrars only" },
  { id: "superadmin", label: "Superadmins only" },
];

// who is online
// registrar staff only see the superadmins, superadmins see the registrar staff and the other superadmins
// (the server decides who is listed, see staff_online in the database)
// rows is null while loading
export function useOnlineStaff() {
  const [state, setState] = useState({ rows: null, error: "" });
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (!supabase || document.visibilityState !== "visible") return;
      const { data, error } = await supabase.rpc("staff_online");
      if (!live) return;
      setState((s) => (error ? { ...s, error: errorText(error) } : { rows: data, error: "" }));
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

export default function StaffOnline({ rows, error }) {
  const [unread, reloadUnread] = useStaffUnread();
  // person whose chat is open. kept after refresh
  const [chatId, setChatId] = useDraft("staff-chat-open", "");
  const chatWith = rows?.find((s) => s.id === chatId) || null;
  const isSuper = getWorkspace().isSuper;
  // which accounts to list. kept after refresh
  const [filter, setFilter] = useDraft("online-filter", "all");
  const picked = FILTERS.some((f) => f.id === filter) ? filter : "all";
  const byRole = rows && isSuper && picked !== "all" ? rows.filter((s) => s.role === picked) : rows;
  // search by name or email. kept after refresh
  const [query, setQuery] = useDraft("online-search", "");
  const q = query.trim().toLowerCase();
  const shown = byRole && q ? byRole.filter((s) => `${s.name} ${s.email}`.toLowerCase().includes(q)) : byRole;
  const countOf = (id) => (rows || []).filter((s) => id === "all" || s.role === id).length;
  // 4 accounts per page. goes back to page 1 when the search or dropdown changes
  const paged = usePaged(shown ?? [], `${picked}|${q}`, 4, "page-online");
  return (
    <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="online-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow !text-[11px]">{isSuper ? "Registrar staff and superadmins" : "Superadmins"}</p>
          <h2 id="online-title" className="mt-2 font-display text-3xl font-semibold">Who’s online</h2>
        </div>
        {rows && rows.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <div className="w-full sm:w-72">
              <label htmlFor="online-search" className="sr-only">
                Search by name or email
              </label>
              <input
                id="online-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or email"
                className="glass w-full rounded-full border border-fg/20 px-5 py-3 text-sm font-semibold text-fg outline-none transition placeholder:font-normal placeholder:text-fg/45 hover:border-fg/45 focus:ring-2 focus:ring-accent/40"
              />
            </div>
            {isSuper && (
              <StatusFilter id="online-filter" label="Show registrars or superadmins" filters={FILTERS} value={picked} onChange={setFilter} count={countOf} width="sm:w-64" />
            )}
          </div>
        )}
      </div>
      {error && <p className="mt-4 text-sm text-red-500" role="alert">{error}</p>}
      {!rows ? (
        !error && <p className="mt-6 text-sm text-fg/65" role="status">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 text-sm text-fg/65" role="status">
          {isSuper ? "There are no other registrar staff or superadmin accounts yet." : "There are no superadmin accounts yet."}
        </p>
      ) : shown.length === 0 && q ? (
        <p className="mt-6 text-sm text-fg/65" role="status">
          No accounts match “{query.trim()}”.
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-6 text-sm text-fg/65" role="status">
          {isSuper && picked === "staff" ? "There are no other registrar staff accounts yet." : "There are no other superadmin accounts yet."}
        </p>
      ) : (
        <>
        <ul className="mt-4">
          {paged.rows.map((s) => (
            <li
              key={s.id}
              className={`flex flex-wrap items-center justify-between gap-3 border-b border-fg/10 pt-4 last:border-b-0 ${!s.online && s.last_seen ? "pb-10" : "pb-4"}`}
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {s.name}
                  {s.role && (
                    <span className="ml-2 rounded-full bg-fg/10 px-2.5 py-0.5 align-middle text-xs font-semibold text-fg/70">
                      {s.role === "superadmin" ? "Superadmin" : "Registrar"}
                    </span>
                  )}
                </p>
                <p className="mt-1 break-words text-sm text-fg/65">{s.email}</p>
              </div>
              <div className="flex flex-wrap items-start justify-end gap-3">
              <button
                type="button"
                onClick={() => setChatId(s.id)}
                aria-label={`Message ${s.name}${unread.get(s.id) ? `, ${unread.get(s.id)} unread` : ""}`}
                className="inline-flex items-center gap-2 rounded-full border border-accent/60 px-5 py-1.5 text-sm font-semibold text-accent transition hover:bg-accent/10"
              >
                Message
                {unread.get(s.id) > 0 && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold tabular-nums text-onbrand">{unread.get(s.id)}</span>
                )}
              </button>
              {/* the pill is a fixed width so every Message button lines up beside it.
                  "Last seen" hangs below the pill without changing the row's width (the row has extra bottom padding for it) */}
              <div className="relative">
                <span className={`inline-flex min-w-[7.5rem] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${s.online ? "bg-leaf/20 text-fg" : "bg-fg/10 text-fg/60"}`}>
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${s.online ? "bg-green-400" : "bg-fg/35"}`} />
                  {s.online ? "Online" : "Offline"}
                </span>
                {!s.online && s.last_seen && (
                  <span className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs text-fg/55">Last seen {formatWhen(s.last_seen)}</span>
                )}
              </div>
              </div>
            </li>
          ))}
        </ul>
        <Pager paged={paged} label="accounts" />
        </>
      )}
      {chatWith && <StaffMessageDialog person={chatWith} onClose={() => setChatId("")} onRead={reloadUnread} />}
    </section>
  );
}