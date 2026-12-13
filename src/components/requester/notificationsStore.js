import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "../registrar/requestsApi.js";

// the student's notifications
// database adds them, we only read and mark as read
const LIMIT = 100;
const EVERY = 60 * 1000; // check for new ones every minute

let state = { status: "idle", error: "", items: [] }; // status: idle, loading, ready or error
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => state;
const emit = (next) => {
  state = next;
  listeners.forEach((fn) => fn());
};

// do not show the last user's messages
let owner = null;
supabase?.auth.onAuthStateChange((_event, session) => {
  const id = session?.user?.id ?? null;
  if (id === owner) return;
  owner = id;
  emit({ status: "idle", error: "", items: [] });
});

// load the list, returns an error or empty
export async function loadNotifications() {
  if (!supabase) {
    emit({ status: "error", error: "Supabase is not set up.", items: [] });
    return state.error;
  }
  // keep old list while refreshing
  emit({ ...state, status: state.status === "ready" ? "ready" : "loading", error: "" });
  const { data, error } = await supabase
    .from("notifications")
    .select("id, ref, text, created_at, read_at")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    emit({ ...state, status: state.status === "ready" ? "ready" : "error", error: errorText(error) });
    return errorText(error);
  }
  emit({
    status: "ready",
    error: "",
    items: data.map((n) => ({ id: n.id, ref: n.ref, text: n.text, createdAt: n.created_at, read: !!n.read_at })),
  });
  return "";
}

// loads on mount, when visible, and every minute
export function useNotifications() {
  useEffect(() => {
    loadNotifications();
    const onVisible = () => document.visibilityState === "visible" && loadNotifications();
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(onVisible, EVERY);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);
  return useSyncExternalStore(subscribe, getSnapshot);
}

export const unreadCount = (items) => items.filter((n) => !n.read).length;

// mark as read, shown first then saved
// reload the list if the server refuses
export async function markRead(ids) {
  const mine = new Set(ids ?? state.items.filter((n) => !n.read).map((n) => n.id));
  if (!mine.size) return "";
  emit({ ...state, items: state.items.map((n) => (mine.has(n.id) ? { ...n, read: true } : n)) });
  if (!supabase) return "";
  const { error } = await supabase.rpc("mark_notifications_read", { p_ids: [...mine] });
  if (error) {
    loadNotifications();
    return errorText(error);
  }
  return "";
}

// delete notifications, shown first then saved
// reload the list if the server refuses
export async function deleteNotifications(ids) {
  const all = !ids;
  const gone = new Set(ids ?? state.items.map((n) => n.id));
  if (!gone.size && !(all && state.status === "ready")) return "";
  if (!supabase) return "";
  const hadAny = state.items.length > 0;
  emit({ ...state, items: state.items.filter((n) => !gone.has(n.id)) });
  const q = supabase.from("notifications").delete();
  const { data, error } = await (all ? q.not("id", "is", null) : q.in("id", [...gone])).select("id");
  if (error || (all ? hadAny && !data.length : data.length < gone.size)) {
    loadNotifications();
    return error ? errorText(error) : "Could not delete the notifications. Please try again.";
  }
  return "";
}

// date format examples
export function whenLabel(iso) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - day) / 86400000);
  const label = diff === 0 ? "Today" : diff === 1 ? "Yesterday" : d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
  return `${label} \u00b7 ${time}`;
}