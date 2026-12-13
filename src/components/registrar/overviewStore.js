import { useSyncExternalStore } from "react";
import { supabase } from "../../lib/supabase.js";
import { hydrateYears } from "./archiveStore.js";
import { getRequestOptions, loadOptions } from "./optionsStore.js";
import { payKey } from "./staffStore.js";

// Overview page data comes from one call: staff_overview() (supabase/overview.sql)
// same store for registrar and superadmin
let state = { status: "idle", error: "", data: null };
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

// status, error, data
export function useOverview() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// counts use the full payment name, cards show the short name
const shortPayment = (name) =>
  getRequestOptions().payments.find((o) => payKey(o.title) === payKey(name))?.short ?? name;

function renamePayments(counts) {
  const out = {};
  Object.entries(counts || {}).forEach(([k, n]) => {
    const name = shortPayment(k);
    out[name] = (out[name] || 0) + n;
  });
  return out;
}

function normalise(data) {
  return {
    ...data,
    year_tallies: { ...data.year_tallies, payments: renamePayments(data.year_tallies.payments) },
    archive: data.archive.map((a) => ({ ...a, payments: renamePayments(a.payments) })),
  };
}

const message = (error) =>
  error?.code === "42501" ? "You do not have access to this page." : error?.message || "Could not load the overview.";

// total and completed requests, including recycle bins (not cancelled)
// only goes down when a superadmin erases a request. returns { total, completed } or null
async function countTotals() {
  const { data, error } = await supabase.rpc("request_totals");
  const row = Array.isArray(data) ? data[0] : data;
  if (!error && row) return { total: Number(row.total), completed: Number(row.completed) };
  // fallback if request_totals() is not installed: count rows this account can see
  const all = await supabase.from("requests").select("ref", { count: "exact", head: true }).neq("status", "Cancelled");
  const done = await supabase.from("requests").select("ref", { count: "exact", head: true }).eq("status", "Completed");
  return all.error || done.error ? null : { total: all.count, completed: done.count };
}

// returns an error message, or "" if loaded
export async function loadOverview() {
  if (!supabase) {
    emit({ status: "error", error: "Supabase is not set up.", data: null });
    return state.error;
  }
  // keep old numbers while refreshing
  emit({ ...state, status: state.data ? "ready" : "loading", error: "" });
  // also read payment methods for the short names
  const [{ data, error }, , totals] = await Promise.all([supabase.rpc("staff_overview"), loadOptions(), countTotals()]);
  if (error) {
    emit({ status: state.data ? "ready" : "error", error: message(error), data: state.data });
    return message(error);
  }
  // totals count recycle bin requests too. fall back to overview numbers if it failed
  const next = {
    ...normalise(data),
    total_requests: totals?.total ?? data.total_requests,
    completed_total: totals?.completed ?? data.counts?.Completed ?? 0,
  };
  // timeline and recycle bin read years from archiveStore
  hydrateYears({ current: next.year, archive: next.archive });
  emit({ status: "ready", error: "", data: next });
  return "";
}

async function change(fn, args) {
  if (!supabase) return "Supabase is not set up.";
  const { error } = await supabase.rpc(fn, args);
  if (error) return message(error);
  return loadOverview();
}

// save totals of the open school year. returns error message or ""
export const saveYearTotals = () => change("save_year_totals");

// close the open year and open the next. returns error message or ""
export const startNewYear = (label) => change("start_school_year", { new_label: label });