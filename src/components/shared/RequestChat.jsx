import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { useDraft } from "../../lib/useDraft.js";
import { errorText } from "../registrar/requestsApi.js";
import UnsendLink from "./UnsendLink.jsx";

// messages on a delayed request
const EVERY = 10 * 1000; // check for new messages every 10 seconds

const when = (iso) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const ROLE = { staff: "Registrar", superadmin: "Superadmin", student: "Student", alumni: "Alumni" };

// runs load now, on a timer, and when tab is visible
function usePolling(load, every) {
  useEffect(() => {
    load();
    const tick = () => document.visibilityState === "visible" && load();
    const timer = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load, every]);
}

// staff: requests where the requester wrote last
export function useNeedsReply() {
  const [refs, setRefs] = useState(() => new Set());
  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("requests_needing_reply");
    if (!error) setRefs(new Set(data));
  }, []);
  usePolling(load, 3 * EVERY);
  return refs;
}

export default function RequestChat({ reference, staffView = false, card = false, className = "" }) {
  const [chat, setChat] = useState(null);
  const [text, setText] = useDraft(`chat-${reference}`, "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const res = await supabase.rpc("get_request_messages", { p_ref: reference });
    if (!res.error) setChat({ ref: reference, ...res.data });
  }, [reference]);
  usePolling(load, EVERY);

  // show only if delayed or has messages
  if (!chat || chat.ref !== reference || (!chat.canSend && chat.messages.length === 0)) return null;

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    const { error: failed } = await supabase.rpc("send_request_message", { p_ref: reference, p_body: text });
    setBusy(false);
    if (failed) return setError(errorText(failed));
    setText("");
    load();
  };

  const unsend = async (id) => {
    const { error: failed } = await supabase.rpc("unsend_request_message", { p_id: id });
    if (failed) return errorText(failed);
    load();
    return "";
  };

  const who = (m) => {
    if (m.mine) return "You";
    const role = ROLE[m.role] || m.role;
    return m.name ? `${m.name} (${role})` : role;
  };

  return (
    <div className={`${card ? "glass rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10" : "border-t border-fg/10 pt-9"} ${className}`}>
      <h3 className="font-display text-xl font-semibold">Messages</h3>
      <p className="mt-2 text-sm text-fg/65">
        {!chat.delayed
          ? "Your conversation about this request."
          : staffView
            ? "This request is delayed. You can message the requester here."
            : "Your request is delayed. You can send the Registrar a message here."}
      </p>

      {chat.messages.length > 0 && (
        // newest message stays in view
        <div className="mt-4 flex max-h-96 flex-col-reverse overflow-y-auto">
          <ul className="space-y-3" aria-live="polite">
            {chat.messages.map((m) => (
              <li key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
                {m.unsent ? (
                  <p className="max-w-[85%] rounded-2xl border border-dashed border-fg/25 px-4 py-3 text-sm italic text-fg/55">
                    {m.mine ? "You unsent a message" : `${who(m)} unsent a message`}
                  </p>
                ) : (
                  <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${m.mine ? "bg-accent/15" : "bg-fg/10"}`}>
                    {m.body}
                  </p>
                )}
                <p className="mt-1 flex flex-wrap items-center justify-end gap-x-3 text-xs text-fg/55">
                  <span>
                    {who(m)} · <time dateTime={m.at}>{when(m.at)}</time>
                  </span>
                  {m.mine && !m.unsent && <UnsendLink onUnsend={() => unsend(m.id)} />}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {chat.canSend ? (
        <form onSubmit={send} className="mt-4">
          <label htmlFor="chat-text" className="sr-only">Your message</label>
          <textarea
            id="chat-text"
            rows={3}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message"
            className="w-full rounded-2xl border border-fg/25 bg-fg/[0.04] px-4 py-3 text-sm text-fg outline-none placeholder:text-fg/45 focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="mt-3 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Sending…" : "Send message"}
          </button>
          {error && <p className="mt-2 text-sm text-red-500" role="alert">{error}</p>}
        </form>
      ) : (
        <p className="mt-4 text-sm text-fg/65">This conversation is closed.</p>
      )}
    </div>
  );
}