import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "./requestsApi.js";

// options for the new request form: documents, purposes, payment methods
// they are in Supabase, this keeps a copy in memory
// registrar and superadmin edit them on the Manage options page
// option: id, title, text, fee, days, short, enabled, position
// documents have title, text, fee and days, fee and days are null at first
// purposes: title only
// payments: title, text, short name
export const OPTION_KINDS = ["documents", "purposes", "payments"];

const COLUMNS = "id, kind, title, text, fee, days, short, enabled, position";
const BIN_COLUMNS = `${COLUMNS}, deleted_at, deleted_by_name, deleted_by_id, purged_at, purged_by_name, purged_by_id`;

export const fromOptionRow = (row) => {
  const item = { id: row.id, title: row.title, enabled: row.enabled, position: row.position };
  if (row.kind !== "purposes") item.text = row.text || "";
  if (row.kind === "payments") item.short = row.short || row.title;
  if (row.kind === "documents") Object.assign(item, { fee: row.fee == null ? null : Number(row.fee), days: row.days });
  return item;
};

let options = { documents: [], purposes: [], payments: [] };
let meta = { status: "idle", error: "" }; // status: idle, loading, ready or error
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());
const setOptions = (next) => {
  options = next;
  rev++;
  emit();
};
const setMeta = (next) => {
  meta = next;
  emit();
};

// the lists, refreshed when a page opens
export function useRequestOptions() {
  useEffect(() => {
    loadOptions();
  }, []);
  return useSyncExternalStore(subscribe, () => options);
}
export const getRequestOptions = () => options;

// status and error for pages
export function useOptionsState() {
  return useSyncExternalStore(subscribe, () => meta);
}

let inflight = null;
let again = false;
// goes up on every change, so old loads get dropped
let rev = 0;

// get the lists from the server, returns error message or empty string
// if asked again while loading, load once more
export function loadOptions() {
  if (inflight) {
    again = true;
    return inflight;
  }
  setMeta({ status: meta.status === "ready" ? "ready" : "loading", error: "" });
  const startedAt = rev;
  inflight = (async () => {
    if (!supabase) {
      setMeta({ status: "error", error: "Supabase is not set up." });
      return meta.error;
    }
    const { data, error } = await supabase
      .from("request_options")
      .select(COLUMNS)
      .is("deleted_at", null)
      .order("position")
      .order("created_at");
    if (error) {
      setMeta({ status: meta.status === "ready" ? "ready" : "error", error: errorText(error) });
      return errorText(error);
    }
    if (rev !== startedAt) {
      again = true; // something changed while loading, so read again
      return "";
    }
    const next = { documents: [], purposes: [], payments: [] };
    data.forEach((row) => next[row.kind]?.push(fromOptionRow(row)));
    options = next;
    setMeta({ status: "ready", error: "" });
    return "";
  })().finally(() => {
    inflight = null;
    if (again) {
      again = false;
      loadOptions();
    }
  });
  return inflight;
}

// deleted options for the recycle bins
// returns rows or an error
export async function fetchDeletedOptions(bin) {
  if (!supabase) return { error: "Supabase is not set up." };
  let q = supabase.from("request_options").select(BIN_COLUMNS).not("deleted_at", "is", null);
  if (bin === "super") q = q.not("purged_at", "is", null);
  else q = q.is("purged_at", null).eq("deleted_by_superadmin", bin === "own");
  const { data, error } = await q.order("deleted_at", { ascending: false });
  if (error) return { error: errorText(error) };
  return {
    rows: data.map((row) => ({
      kind: row.kind,
      item: fromOptionRow(row),
      deletedAt: row.deleted_at,
      deletedBy: { name: row.deleted_by_name ?? "Unknown", id: row.deleted_by_id ?? "not recorded" },
      ...(row.purged_at ? { purgedAt: row.purged_at, purgedBy: { name: row.purged_by_name ?? "Unknown", id: row.purged_by_id ?? "not recorded" } } : {}),
    })),
  };
}

// only options students can choose
export const activeOf = (list) => list.filter((o) => o.enabled);

const normal = (s) => s.trim().replace(/\u2019/g, "'").toLowerCase();

// turn an option on or off, saved after showing it
// at least one option per group must stay on
export async function setOptionEnabled(kind, id, enabled) {
  const list = options[kind];
  if (!enabled && activeOf(list).length <= 1 && list.find((o) => o.id === id)?.enabled) return;
  setOptions({ ...options, [kind]: list.map((o) => (o.id === id ? { ...o, enabled } : o)) });
  if (!supabase) return;
  const { error } = await supabase.rpc("set_request_option_enabled", { p_id: id, p_enabled: enabled });
  if (error) {
    window.alert(errorText(error));
    loadOptions();
  }
}

// fee and days of a document, blank is saved as null
const numberOrNull = (v) => (v === "" || v == null ? null : Number(v));

async function save(id, kind, { title, text = "", fee, days }) {
  const name = title.trim();
  if (!name) return { ok: false, error: `Enter a name.` };
  if (options[kind].some((o) => o.id !== id && normal(o.title) === normal(name))) return { ok: false, error: "That name is already used in this group." };
  if (!supabase) return { ok: false, error: "Supabase is not set up." };
  const { error } = await supabase.rpc("save_request_option", {
    p_id: id ?? null, p_kind: kind, p_title: name, p_text: text, p_fee: numberOrNull(fee), p_days: numberOrNull(days),
  });
  if (error) {
    loadOptions();
    return { ok: false, error: errorText(error) };
  }
  rev++;
  await loadOptions();
  return { ok: true };
}

// both return ok or an error message
export const addOption = (kind, values) => save(null, kind, values);
// rename an option or change its description
export const editOption = (kind, id, values) => save(id, kind, values);

// for the recycle bin, take an option out of its group or put it back
// only changes the copy in memory
// empty group means requests are paused
export function removeOption(kind, id) {
  const list = options[kind];
  const index = list.findIndex((o) => o.id === id);
  if (index < 0) return null;
  const item = list[index];
  setOptions({ ...options, [kind]: list.filter((o) => o.id !== id) });
  return { item, index };
}
// false if the group already has the same name
export function insertOption(kind, item, index) {
  const list = options[kind];
  if (list.some((o) => o.id === item.id || normal(o.title) === normal(item.title))) return false;
  let at = item.position != null ? list.findIndex((o) => o.position > item.position) : -1;
  if (at < 0) at = item.position != null ? list.length : Math.min(index, list.length);
  setOptions({ ...options, [kind]: [...list.slice(0, at), item, ...list.slice(at)] });
  return true;
}

// take every option out of a group for the recycle bin
export function removeAllOptions(kind) {
  const list = options[kind];
  if (!list.length) return [];
  setOptions({ ...options, [kind]: [] });
  return list.map((item, index) => ({ item, index }));
}