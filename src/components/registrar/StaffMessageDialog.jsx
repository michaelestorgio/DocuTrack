import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../lib/supabase.js";
import { useDraft } from "../../lib/useDraft.js";
import { errorText } from "./requestsApi.js";
import MessageMenu from "../shared/MessageMenu.jsx";

const EVERY = 5 * 1000; // check for new messages every 5 seconds

const when = (iso) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// unread count per staff member, for the Message badge
export function useStaffUnread() {
  const [counts, setCounts] = useState(() => new Map());
  const load = useCallback(async () => {
    if (!supabase || document.visibilityState !== "visible") return;
    const { data, error } = await supabase.rpc("staff_unread_counts");
    if (!error) setCounts(new Map((data || []).map((r) => [r.sender_id, Number(r.n)])));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 20 * 1000);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [load]);
  return [counts, load];
}

// private chat with another staff member
export default function StaffMessageDialog({ person, onClose, onRead }) {
  const [messages, setMessages] = useState(null);
  const [text, setText] = useDraft(`staff-chat-${person.id}`, "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // message being edited, kept apart from the unsent draft
  const [editing, setEditing] = useState(null); // { id, body }
  // asking "delete all messages?" before clearing the chat for this account only
  const [confirmClear, setConfirmClear] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    if (!supabase || document.visibilityState !== "visible") return;
    const { data, error: failed } = await supabase.rpc("get_staff_messages", { p_with: person.id });
    if (failed) {
      setError((e) => e || (/get_staff_messages|does not exist|schema cache/i.test(failed.message || "") ? "Messaging is not set up yet. Run supabase/staff_messages.sql in Supabase." : errorText(failed)));
      return setMessages((m) => m || []);
    }
    setMessages(data || []);
    onRead?.(); // opening the chat marks messages as read
  }, [person.id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, EVERY);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // keep the newest message in view
  const last = messages?.[messages.length - 1]?.id;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [last, messages === null]);

  const send = async (e) => {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    const { error: failed } = await supabase.rpc("send_staff_message", { p_to: person.id, p_body: text });
    setBusy(false);
    if (failed) return setError(errorText(failed));
    setText("");
    load();
  };

  const unsend = async (id) => {
    const { error: failed } = await supabase.rpc("unsend_staff_message", { p_id: id });
    if (failed) return errorText(failed);
    load();
    return "";
  };

  const startEdit = (m) => {
    setError("");
    setEditing({ id: m.id, body: m.body });
    inputRef.current?.focus();
  };

  const saveEdit = async (e) => {
    e?.preventDefault();
    if (!editing.body.trim() || busy) return;
    setBusy(true);
    setError("");
    const { error: failed } = await supabase.rpc("edit_staff_message", { p_id: editing.id, p_body: editing.body });
    setBusy(false);
    if (failed) {
      return setError(/edit_staff_message|does not exist|schema cache/i.test(failed.message || "") ? "Editing is not set up yet. Run supabase/edit_staff_message.sql in Supabase." : errorText(failed));
    }
    setEditing(null);
    load();
  };

  // delete the whole chat for me only, the other person keeps their messages
  const clearChat = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: failed } = await supabase.rpc("clear_staff_chat", { p_with: person.id });
    setBusy(false);
    setConfirmClear(false);
    if (failed) {
      return setError(/clear_staff_chat|does not exist|schema cache/i.test(failed.message || "") ? "Deleting chats is not set up yet. Run supabase/clear_staff_chat.sql in Supabase." : errorText(failed));
    }
    setMessages([]);
    setEditing(null);
    onRead?.();
  };

  // Enter sends, Shift+Enter is a new line, Esc cancels an edit
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) (editing ? saveEdit : send)(e);
    if (e.key === "Escape" && editing) {
      e.stopPropagation();
      setEditing(null);
      setError("");
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-chat-title"
        className="relative flex h-[min(36rem,calc(100dvh-2rem))] w-full max-w-lg flex-col overflow-hidden rounded-[2rem] border border-fg/15 bg-ink text-fg shadow-2xl"
      >
        <div className="shrink-0 border-b border-fg/10 px-6 py-5">
          <div className="flex items-center justify-between gap-4">
            <h2 id="staff-chat-title" className="min-w-0 truncate font-display text-xl font-semibold">{person.name}</h2>
            <div className="flex shrink-0 items-center gap-2">
              {messages?.length > 0 && !confirmClear && (
                <button type="button" onClick={() => setConfirmClear(true)} className="rounded-full border border-fg/25 px-4 py-1.5 text-sm font-semibold text-red-500 transition hover:border-red-500/60">
                  Delete all
                </button>
              )}
              <button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full border border-fg/25 px-4 py-1.5 text-sm font-semibold transition hover:border-fg/50">
                Close
              </button>
            </div>
          </div>
          {/* full width, so status and email stay on one line */}
          <p className="mt-1 flex items-center gap-2 text-sm text-fg/65">
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${person.online ? "bg-green-400" : "bg-fg/35"}`} />
            <span className="shrink-0 whitespace-nowrap">{person.online ? "Online" : "Offline"}{person.email && <> &middot;</>}</span>
            <span className="min-w-0 truncate">{person.email}</span>
          </p>
        </div>

        {confirmClear && (
          <div role="alertdialog" aria-label="Delete all messages" className="shrink-0 border-b border-fg/10 bg-red-500/10 px-6 py-4">
            <p className="text-sm font-semibold">Delete all messages in this chat?</p>
            <p className="mt-1 text-sm text-fg/70">This only removes them for you. {person.name.split(" ")[0]} will still see them.</p>
            <div className="mt-3 flex gap-3">
              <button type="button" onClick={() => setConfirmClear(false)} disabled={busy} className="rounded-full border border-fg/25 px-4 py-1.5 text-sm font-semibold transition hover:border-fg/50 disabled:opacity-60">
                Cancel
              </button>
              <button type="button" onClick={clearChat} disabled={busy} className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60">
                {busy ? "Deleting…" : "Delete all"}
              </button>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4" aria-live="polite">
          {messages === null ? (
            <p className="text-sm text-fg/65" role="status">Loading…</p>
          ) : messages.length === 0 ? (
            <p className="mt-8 text-center text-sm text-fg/65" role="status">No messages yet. Say hello to {person.name.split(" ")[0]}.</p>
          ) : (
            <ul className="space-y-3">
              {messages.map((m) => (
                <li key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
                  {m.unsent ? (
                    <p className="max-w-[85%] rounded-2xl border border-dashed border-fg/25 px-4 py-3 text-sm italic text-fg/55">
                      {m.mine ? "You unsent a message" : `${person.name.split(" ")[0]} unsent a message`}
                    </p>
                  ) : (
                    <div className={`flex max-w-[85%] items-center gap-1 ${editing?.id === m.id ? "rounded-2xl ring-2 ring-accent/50" : ""}`}>
                      {m.mine && <MessageMenu onEdit={() => startEdit(m)} onUnsend={() => unsend(m.id)} />}
                      <p className={`min-w-0 whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${m.mine ? "bg-accent/15" : "bg-fg/10"}`}>{m.body}</p>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-fg/55">
                    {m.mine ? "You" : person.name.split(" ")[0]} &middot; <time dateTime={m.at}>{when(m.at)}</time>
                    {m.edited && !m.unsent && <> &middot; Edited</>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={editing ? saveEdit : send} className="shrink-0 border-t border-fg/10 px-6 py-4">
          {error && <p className="mb-2 text-sm text-red-500" role="alert">{error}</p>}
          {editing && (
            <div className="mb-2 flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-accent">Editing message</span>
              <button type="button" onClick={() => { setEditing(null); setError(""); }} className="font-semibold text-fg/70 hover:underline">
                Cancel
              </button>
            </div>
          )}
          <label htmlFor="staff-chat-text" className="sr-only">Your message to {person.name}</label>
          <div className="flex items-end gap-3">
            <textarea
              id="staff-chat-text"
              ref={inputRef}
              rows={2}
              maxLength={1000}
              value={editing ? editing.body : text}
              onChange={(e) => (editing ? setEditing({ ...editing, body: e.target.value }) : setText(e.target.value))}
              onKeyDown={onKeyDown}
              placeholder="Write a message (Enter to send)"
              className="min-w-0 flex-1 resize-none rounded-2xl border border-fg/25 bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 focus:border-accent"
            />
            <button
              type="submit"
              disabled={busy || !(editing ? editing.body : text).trim()}
              className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {editing ? (busy ? "Saving…" : "Save") : busy ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}