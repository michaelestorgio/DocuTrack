import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "../../lib/supabase.js";

// count of new requests, shown next to "Requests" in the menu
// under review and filed after the last visit to the Requests page
// last visit time is saved in this browser for each account
const SEEN_KEY = "docutrack:requests-seen:";
let count = 0;
let epoch = 0; // goes up when cleared, so a late answer cannot bring the number back
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => count;
const emit = () => listeners.forEach((fn) => fn());

async function accountId() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id ?? null;
}
const readSeen = (id) => {
  try {
    return localStorage.getItem(SEEN_KEY + id);
  } catch {
    return null;
  }
};
const writeSeen = (id, value) => {
  try {
    localStorage.setItem(SEEN_KEY + id, value);
  } catch {
    /* private mode, so the number only clears for this visit */
  }
};

export async function loadNewRequestCount() {
  if (!supabase) return;
  const asked = epoch;
  const id = await accountId();
  if (!id) return;
  let query = supabase.from("requests").select("ref", { count: "exact", head: true }).eq("status", "Under review").is("deleted_at", null);
  const seen = readSeen(id);
  if (seen) query = query.gt("filed_at", seen);
  const { count: n, error } = await query;
  if (asked !== epoch || error || n == null || n === count) return;
  count = n;
  emit();
}

// when the Requests page opens, clear the number and save the newest request
export async function markRequestsSeen() {
  if (!supabase) return;
  epoch++;
  if (count !== 0) {
    count = 0;
    emit();
  }
  const id = await accountId();
  if (!id) return;
  const { data, error } = await supabase.from("requests").select("filed_at").order("filed_at", { ascending: false }).limit(1);
  if (!error && data?.length) writeSeen(id, data[0].filed_at);
  epoch++; // a count started before this is old
}

// keep the number fresh when the menu shows, page changes,
// tab comes back, and every minute
export function useNewRequestCount() {
  const n = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => {
    loadNewRequestCount();
    const onVisible = () => document.visibilityState === "visible" && loadNewRequestCount();
    const timer = setInterval(onVisible, 60000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("hashchange", loadNewRequestCount);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("hashchange", loadNewRequestCount);
    };
  }, []);
  return n;
}