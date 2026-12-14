import { useSyncExternalStore } from "react";
import { getWorkspace } from "../superadmin/workspace.js";
import { removeRequest, insertRequest, retagRequests, loadRequests } from "./staffStore.js";
import { fetchRegistrarBin, fetchSuperBin, fetchOwnBin, fromRow, binInfo, callRpc } from "./requestsApi.js";
import { removeOption, insertOption, removeAllOptions, loadOptions, fetchDeletedOptions, OPTION_KINDS } from "./optionsStore.js";
import { removeHelpItem, insertHelpItem, loadHelp, fetchDeletedHelp } from "./helpStore.js";
import { loadOverview } from "./overviewStore.js";
import { supabase } from "../../lib/supabase.js";
import { removeAccount, insertAccount, fetchDeletedAccounts, eraseAccounts, purgeAccounts, unpurgeAccounts } from "./accountStore.js";
import { removeYear, insertYear, removeOpenYear, restoreOpenYear, getCurrentYear } from "./archiveStore.js";

// registrar's recycle bin. deleted things are moved here, not erased
// requests are saved in Supabase, loaded with loadRequestBins()
// options work the same way
// entry: id, kind, title, detail, item, index, deletedBy, deletedAt
let entries = [];
let counter = 0;
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => entries;
const emit = (next) => {
  entries = next;
  listeners.forEach((fn) => fn());
};

export function useRecycleBin() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// superadmins' recycle bin, shared by all superadmins
// delete forever here really erases it
let ownEntries = [];
const ownListeners = new Set();
const subscribeOwn = (fn) => {
  ownListeners.add(fn);
  return () => ownListeners.delete(fn);
};
const getOwnSnapshot = () => ownEntries;
const emitOwn = (next) => {
  ownEntries = next;
  ownListeners.forEach((fn) => fn());
};

export function useOwnBin() {
  return useSyncExternalStore(subscribeOwn, getOwnSnapshot);
}

// pick the bin: superadmin's bin or registrar's bin
const putInBin = (list) => (getWorkspace().isSuper ? emitOwn([...list, ...ownEntries]) : emit([...list, ...entries]));

export const kindLabel = {
  request: "Request",
  account: "User account",
  schoolYear: "School year timeline",
  documents: "Document option",
  purposes: "Purpose option",
  payments: "Payment method option",
  help: "Help question",
  feedback: "User feedback",
};

const stamp = () => ({
  id: `bin-${Date.now()}-${++counter}`,
  deletedBy: { name: getWorkspace().user.name || "Unknown", id: getWorkspace().user.id || "not recorded" },
  deletedAt: new Date().toISOString(),
});

// both return the bin entry, or null if it failed
// shown right away, saved in the background
// if the server says no, reload the lists
// id comes from the ref number
const requestEntry = (item, info) => ({
  kind: "request", item, index: 0,
  title: `${item.ref} · ${item.doc}`,
  detail: `${item.student} · ${item.status}`,
  ...info,
  id: `request:${item.ref}`,
});

async function saveRequests(fn, refs) {
  if (!refs.length) return;
  const { data, error } = await callRpc(fn, { p_refs: refs });
  if (error || data.length < refs.length) {
    window.alert(error || "Someone else already changed some of these requests. The lists were refreshed.");
  }
  await Promise.all([loadRequests(), loadRequestBins()]);
}

export function trashRequest(ref) {
  return trashRequests([ref])[0] ?? null;
}

// move many requests at once
export function trashRequests(refs) {
  const made = refs
    .map((ref) => removeRequest(ref))
    .filter(Boolean)
    .map(({ item }) => requestEntry(item, stamp()));
  if (!made.length) return [];
  putInBin(made);
  saveRequests(getWorkspace().isSuper ? "superadmin_trash_requests" : "staff_trash_requests", made.map((e) => e.item.ref));
  return made;
}

// deleted account from server to a bin entry
const accountEntry = ({ deletedAt, deletedBy, deletedByRole, purgedAt, purgedBy, ...item }) => ({
  kind: "account", item, index: 0,
  id: `account:${item.id}`,
  title: item.name,
  detail: `${{ alumni: "Alumni", staff: "Registrar staff" }[item.role] ?? "Student"} · ${item.email || item.id}`,
  deletedAt, deletedBy,
  ...(purgedAt ? { purgedAt, purgedBy } : {}),
});

// reload deleted accounts so they stay after refresh
// superadmin and staff accounts go to the superadmins' bin
async function loadAccountBins() {
  const { rows, error } = await fetchDeletedAccounts();
  if (error) return error;
  const isOwn = (a) => a.deletedByRole === "superadmin" || a.role === "staff";
  const merge = (list, found, key) =>
    [...found.map(accountEntry), ...list.filter((e) => e.kind !== "account")]
      .sort((a, b) => new Date(b[key]) - new Date(a[key]));
  // accounts the registrar deleted forever go to the superadmins' bin
  const rest = rows.filter((a) => !a.purgedAt);
  emit(merge(entries, rest.filter((a) => !isOwn(a)), "deletedAt"));
  emitOwn(merge(ownEntries, rest.filter(isOwn), "deletedAt"));
  if (getWorkspace().isSuper) emitSuper(merge(superEntries, rows.filter((a) => a.purgedAt), "purgedAt"));
  return "";
}

// deleted school years from the server
async function loadYearBins() {
  if (!supabase) return "Supabase is not set up.";
  const { data, error } = await supabase.rpc("deleted_school_years");
  if (error) return error.message;
  // an open school year has moved_refs set
  const toEntry = (r) => {
    const base = {
      id: `year:${r.label}`, kind: "schoolYear", index: 0,
      deletedAt: r.deleted_at,
      deletedBy: { name: r.by_name ?? "Unknown", id: r.by_id ?? "not recorded" },
      ...(r.purged_at ? { purgedAt: r.purged_at, purgedBy: { name: r.purged_by_name ?? "Unknown", id: r.purged_by_id ?? "not recorded" } } : {}),
    };
    if (r.moved_refs) {
      const n = r.moved_refs.length;
      return {
        ...base,
        item: { year: r.label, total: n },
        openYear: { year: r.label, reopened: r.reopened_label, refs: r.moved_refs, savedEntry: null },
        title: `School year ${r.label}`,
        detail: `Open school year · ${n} ${n === 1 ? "request" : "requests"} · ${r.reopened_label} reopened`,
      };
    }
    return {
      ...base,
      item: { year: r.label, total: r.total ?? 0, documents: r.documents ?? {}, purposes: r.purposes ?? {}, payments: r.payments ?? {} },
      title: `School year ${r.label}`,
      detail: `${r.total ?? 0} ${r.total === 1 ? "request" : "requests"} in total`,
    };
  };
  // all school years in the bin come from the server
  const merge = (list, found, key) =>
    [...found.map(toEntry), ...list.filter((e) => e.kind !== "schoolYear")]
      .sort((a, b) => new Date(b[key]) - new Date(a[key]));
  // years the registrar deleted forever go to the superadmins' bin
  const rest = data.filter((r) => !r.purged_at);
  emit(merge(entries, rest.filter((r) => r.by_role !== "superadmin"), "deletedAt"));
  emitOwn(merge(ownEntries, rest.filter((r) => r.by_role === "superadmin"), "deletedAt"));
  if (getWorkspace().isSuper) emitSuper(merge(superEntries, data.filter((r) => r.purged_at), "purgedAt"));
  return "";
}

// save school year delete or restore, then reload
// requests are reloaded too since they move between years
async function saveYear(fn, year) {
  if (!supabase) return;
  const { error } = await supabase.rpc(fn, fn === "delete_open_school_year" ? undefined : { year_label: year });
  if (error) window.alert(error.message);
  await Promise.all([loadOverview(), loadRequests()]);
  await loadYearBins();
}

// get requests in the bins from the server
// superadmin bin is only read on superadmin pages
export async function loadRequestBins() {
  const isSuper = getWorkspace().isSuper;
  const [reg, sup, own] = await Promise.all([
    fetchRegistrarBin(),
    isSuper ? fetchSuperBin() : { rows: [] },
    isSuper ? fetchOwnBin() : { rows: [] },
  ]);
  const byTime = (key) => (a, b) => new Date(b[key]) - new Date(a[key]);
  if (!reg.error) {
    const rows = reg.rows.map((row) => requestEntry(fromRow(row), binInfo(row)));
    emit([...rows, ...entries.filter((e) => e.kind !== "request")].sort(byTime("deletedAt")));
  }
  if (!sup.error) {
    const rows = sup.rows.map((row) => requestEntry(fromRow(row), binInfo(row)));
    emitSuper([...rows, ...superEntries.filter((e) => e.kind !== "request")].sort(byTime("purgedAt")));
  }
  if (!own.error) {
    const rows = own.rows.map((row) => requestEntry(fromRow(row), binInfo(row)));
    emitOwn([...rows, ...ownEntries.filter((e) => e.kind !== "request")].sort(byTime("deletedAt")));
  }
  const accountError = (await loadAccountBins()) || (await loadYearBins()) || (await loadOptionBins()) || (await loadFeedbackBins());
  return reg.error || sup.error || own.error || accountError;
}

// cleared feedback from the server, one entry for each clear
async function loadFeedbackBins() {
  if (!supabase) return "Supabase is not set up.";
  const { data, error } = await supabase.rpc("deleted_feedback");
  if (error) return error.message;
  const toEntry = (r) => ({
    id: `feedback:${r.clear_id}`, kind: "feedback", index: 0,
    item: { id: r.clear_id, total: r.total },
    title: "Cleared user feedback",
    detail: `${r.total} ${Number(r.total) === 1 ? "response" : "responses"}`,
    deletedAt: r.deleted_at,
    deletedBy: { name: r.by_name ?? "Unknown", id: r.by_id ?? "not recorded" },
    ...(r.purged_at ? { purgedAt: r.purged_at, purgedBy: { name: r.purged_by_name ?? "Unknown", id: r.purged_by_id ?? "not recorded" } } : {}),
  });
  const merge = (list, found, key) =>
    [...found.map(toEntry), ...list.filter((e) => e.kind !== "feedback")]
      .sort((a, b) => new Date(b[key]) - new Date(a[key]));
  const rest = data.filter((r) => !r.purged_at);
  emit(merge(entries, rest.filter((r) => !r.by_superadmin), "deletedAt"));
  emitOwn(merge(ownEntries, rest.filter((r) => r.by_superadmin), "deletedAt"));
  if (getWorkspace().isSuper) emitSuper(merge(superEntries, data.filter((r) => r.purged_at), "purgedAt"));
  return "";
}

// restore, purge, send_back or erase cleared feedback, then reload
async function saveFeedback(action, list) {
  const ids = list.filter((e) => e.kind === "feedback").map((e) => e.item.id);
  if (!ids.length) return;
  const { error } = await callRpc("feedback_bin_action", { p_action: action, p_ids: ids });
  if (error) window.alert(error);
  await loadFeedbackBins();
}

// move all current feedback to the bin. returns { count } or { error }
export async function clearFeedback() {
  const { data, error } = await callRpc("clear_feedback");
  if (error) return { error };
  await loadFeedbackBins();
  return { count: data };
}

// move a student or alumni account to the bin
export function trashAccount(id) {
  const out = removeAccount(id);
  if (!out) return null;
  const { item } = out;
  const entry = {
    ...stamp(), kind: "account", item, index: out.index,
    title: item.name,
    detail: `${item.role === "alumni" ? "Alumni" : "Student"} · ${item.email || item.id}`,
  };
  putInBin([entry]);
  return entry;
}

// move many accounts to the bin at once
export function trashAccounts(ids) {
  return ids.map(trashAccount).filter(Boolean);
}

export function trashYear(year) {
  if (year === getCurrentYear()) return trashOpenYear();
  const out = removeYear(year);
  if (!out) return null;
  const entry = {
    ...stamp(), id: `year:${year}`, kind: "schoolYear", item: out.item, index: out.index,
    title: `School year ${year}`,
    detail: `${out.item.total} ${out.item.total === 1 ? "request" : "requests"} in total`,
  };
  putInBin([entry]);
  saveYear("delete_school_year", year);
  return entry;
}

// the open school year, like one started by mistake
// the old year reopens and its requests go back to it
function trashOpenYear() {
  const out = removeOpenYear();
  if (!out) return null;
  const refs = retagRequests({ from: out.year, to: out.reopened });
  const entry = {
    ...stamp(), id: `year:${out.year}`, kind: "schoolYear", index: 0,
    item: { year: out.year, total: refs.length },
    openYear: { ...out, refs },
    title: `School year ${out.year}`,
    detail: `Open school year · ${refs.length} ${refs.length === 1 ? "request" : "requests"} · ${out.reopened} reopened`,
  };
  putInBin([entry]);
  saveYear("delete_open_school_year", out.year);
  return entry;
}

// deleted option from server to a bin entry
const optionEntry = (kind, item, info = {}) => ({
  ...info, kind, item, index: info.index ?? 0,
  id: `option:${item.id}`,
  title: item.title,
  detail: item.text || "",
});

// help questions use the same server functions as options (the ids are uuids)
const isBinOption = (kind) => OPTION_KINDS.includes(kind) || kind === "help";

// deleted help question from server to a bin entry
const helpEntry = (item, info = {}) => ({
  ...info, kind: "help", item, index: info.index ?? 0,
  id: `help:${item.id}`,
  title: item.question,
  detail: item.answer.length > 120 ? `${item.answer.slice(0, 120)}…` : item.answer,
});

// save an option change then reload
async function saveOptions(fn, ids) {
  if (!ids.length) return;
  const { data, error } = await callRpc(fn, { p_ids: ids });
  if (error || data < ids.length) {
    window.alert(error || "Someone else already changed some of these options. The lists were refreshed.");
  }
  await Promise.all([loadOptions(), loadHelp(), loadOptionBins()]);
}

// reload deleted options and help questions so they stay after refresh
// superadmin bins are only read on superadmin pages
async function loadOptionBins() {
  const isSuper = getWorkspace().isSuper;
  const none = { rows: [] };
  const [reg, own, sup, helpReg, helpOwn, helpSup] = await Promise.all([
    fetchDeletedOptions("registrar"),
    isSuper ? fetchDeletedOptions("own") : none,
    isSuper ? fetchDeletedOptions("super") : none,
    fetchDeletedHelp("registrar"),
    isSuper ? fetchDeletedHelp("own") : none,
    isSuper ? fetchDeletedHelp("super") : none,
  ]);
  const toEntry = ({ kind, item, ...info }) => (kind === "help" ? helpEntry(item, info) : optionEntry(kind, item, info));
  const merge = (list, found, key) =>
    [...found.map(toEntry), ...list.filter((e) => !isBinOption(e.kind))]
      .sort((a, b) => new Date(b[key]) - new Date(a[key]));
  if (!reg.error && !helpReg.error) emit(merge(entries, [...reg.rows, ...helpReg.rows], "deletedAt"));
  if (!own.error && !helpOwn.error) emitOwn(merge(ownEntries, [...own.rows, ...helpOwn.rows], "deletedAt"));
  if (!sup.error && !helpSup.error) emitSuper(merge(superEntries, [...sup.rows, ...helpSup.rows], "purgedAt"));
  return reg.error || own.error || sup.error || helpReg.error || helpOwn.error || helpSup.error || "";
}

export function trashOption(kind, id) {
  const out = removeOption(kind, id);
  if (!out) return null;
  const entry = optionEntry(kind, out.item, { ...stamp(), index: out.index });
  putInBin([entry]);
  saveOptions("trash_options", [out.item.id]);
  return entry;
}

// move many options of one group to the bin
export function trashOptions(kind, ids) {
  const made = ids
    .map((id) => removeOption(kind, id))
    .filter(Boolean)
    .map(({ item, index }) => optionEntry(kind, item, { ...stamp(), index }));
  if (!made.length) return made;
  putInBin(made);
  saveOptions("trash_options", made.map((e) => e.item.id));
  return made;
}

// move all options of one group to the bin
export function trashAllOptions(kind) {
  const made = removeAllOptions(kind).map(({ item, index }) => optionEntry(kind, item, { ...stamp(), index }));
  if (!made.length) return made;
  putInBin(made);
  saveOptions("trash_options", made.map((e) => e.item.id));
  return made;
}

// move help questions to the bin
export function trashHelpItems(ids) {
  const made = ids
    .map((id) => removeHelpItem(id))
    .filter(Boolean)
    .map(({ item, index }) => helpEntry(item, { ...stamp(), index }));
  if (!made.length) return made;
  putInBin(made);
  saveOptions("trash_options", made.map((e) => e.item.id));
  return made;
}

// put the item back where it was
// returns ok or the reason it failed
export function restoreEntry(id, { defer = false } = {}) {
  const own = !entries.some((x) => x.id === id);
  const e = (own ? ownEntries : entries).find((x) => x.id === id);
  if (!e) return { ok: false, reason: "That item is no longer in the recycle bin." };
  let ok;
  if (e.openYear) {
    ok = restoreOpenYear(e.openYear);
    if (ok) retagRequests({ refs: e.openYear.refs, to: e.openYear.year });
  } else
  ok =
    e.kind === "feedback" ? true // only the server holds feedback
    : e.kind === "request" ? insertRequest(e.item)
    : e.kind === "account" ? insertAccount(e.item, e.index)
    : e.kind === "schoolYear" ? insertYear(e.item)
    : e.kind === "help" ? insertHelpItem(e.item)
    : insertOption(e.kind, e.item, e.index);
  if (!ok) {
    return {
      ok: false,
      reason:
        e.kind === "request"
          ? `${e.item.ref} already exists, so it could not be restored.`
          : e.kind === "account"
          ? `Another account already uses the ID number or email of ${e.item.name}, so it could not be restored.`
          : e.kind === "schoolYear"
          ? e.openYear
            ? `School year ${e.item.year} cannot be reopened now because ${e.openYear.reopened} is no longer the open school year.`
            : `School year ${e.item.year} was started again, so this one could not be restored.`
          : e.kind === "help"
          ? `A help question “${e.item.question}” was added again, so this one could not be restored. Change or remove the new one first.`
          : `A ${kindLabel[e.kind].toLowerCase().replace(" option", "")} named “${e.item.title}” was added again, so this one could not be restored. Rename or remove the new one first.`,
    };
  }
  if (own) emitOwn(ownEntries.filter((x) => x.id !== id));
  else emit(entries.filter((x) => x.id !== id));
  if (defer) return { ok: true, entry: e }; // restoreMany saves everything in one go
  if (e.kind === "schoolYear") saveYear(e.openYear ? "restore_open_school_year" : "restore_school_year", e.item.year);
  if (e.kind === "request") saveRequests(own ? "superadmin_restore_own_requests" : "staff_restore_requests", [e.item.ref]);
  if (isBinOption(e.kind)) saveOptions("restore_options", [e.item.id]);
  saveFeedback("restore", [e]);
  return { ok: true, entry: e };
}

// restore many items at once
// items that cannot be restored stay in the bin
// server is called once per kind of item
export function restoreMany(ids) {
  const restored = [];
  const failed = [];
  for (const id of ids) {
    const own = !entries.some((x) => x.id === id);
    const e = (own ? ownEntries : entries).find((x) => x.id === id);
    if (!e) continue;
    const res = restoreEntry(id, { defer: true });
    if (res.ok) restored.push({ entry: e, own });
    else failed.push({ entry: e, reason: res.reason });
  }
  const pick = (kind, own) => restored.filter((r) => r.entry.kind === kind && r.own === own).map((r) => r.entry);
  for (const own of [false, true]) {
    const refs = pick("request", own).map((e) => e.item.ref);
    saveRequests(own ? "superadmin_restore_own_requests" : "staff_restore_requests", refs);
  }
  saveOptions("restore_options", restored.filter((r) => isBinOption(r.entry.kind)).map((r) => r.entry.item.id));
  saveFeedback("restore", restored.map((r) => r.entry));
  (async () => {
    // school years are restored one by one
    for (const r of restored.filter((r) => r.entry.kind === "schoolYear")) {
      await saveYear(r.entry.openYear ? "restore_open_school_year" : "restore_school_year", r.entry.item.year);
    }
  })();
  return { restored: restored.map((r) => r.entry), failed };
}

// superadmin puts many items back in the registrar's bin
export function sendBackManyToRegistrar(ids) {
  const gone = new Set(ids);
  const list = superEntries.filter((x) => gone.has(x.id));
  if (!list.length) return { restored: [], failed: [] };
  emit([...list.map(({ purgedBy, purgedAt, ...entry }) => entry), ...entries]); // eslint-disable-line no-unused-vars
  emitSuper(superEntries.filter((x) => !gone.has(x.id)));
  saveRequests("superadmin_restore_requests", list.filter((e) => e.kind === "request").map((e) => e.item.ref));
  saveOptions("send_back_options", list.filter((e) => isBinOption(e.kind)).map((e) => e.item.id));
  sendBackOthers(list);
  saveFeedback("send_back", list);
  return { restored: list, failed: [] };
}

// superadmin's recycle bin. things the registrar deleted forever come here
// superadmin can send it back or delete it for good
let superEntries = [];
const superListeners = new Set();
const subscribeSuper = (fn) => {
  superListeners.add(fn);
  return () => superListeners.delete(fn);
};
const getSuperSnapshot = () => superEntries;
const emitSuper = (next) => {
  superEntries = next;
  superListeners.forEach((fn) => fn());
};

export function useSuperBin() {
  return useSyncExternalStore(subscribeSuper, getSuperSnapshot);
}

// items leaving the registrar's bin go to the superadmin's bin
function forwardToSuperadmin(list) {
  if (!list.length) return;
  const by = { name: getWorkspace().user.name || "Unknown", id: getWorkspace().user.id || "not recorded" };
  const at = new Date().toISOString();
  emitSuper([...list.map((e) => ({ ...e, purgedBy: by, purgedAt: at })), ...superEntries]);
}

// delete forever in the registrar's bin goes to the superadmin's bin
export function purgeEntry(id) {
  purgeMany([id]);
}

// same for many items
export function purgeMany(ids) {
  const gone = new Set(ids);
  const list = entries.filter((x) => gone.has(x.id));
  forwardToSuperadmin(list);
  emit(entries.filter((x) => !gone.has(x.id)));
  saveRequests("staff_purge_requests", list.filter((e) => e.kind === "request").map((e) => e.item.ref));
  saveOptions("purge_options", list.filter((e) => isBinOption(e.kind)).map((e) => e.item.id));
  purgeOthers(list);
  saveFeedback("purge", list);
}

// superadmin puts an item back in the registrar's bin
export function sendBackToRegistrar(id) {
  const e = superEntries.find((x) => x.id === id);
  if (!e) return { ok: false, reason: "That item is no longer in the recycle bin." };
  const { purgedBy, purgedAt, ...entry } = e; // eslint-disable-line no-unused-vars
  emit([entry, ...entries]);
  emitSuper(superEntries.filter((x) => x.id !== id));
  if (e.kind === "request") saveRequests("superadmin_restore_requests", [e.item.ref]);
  if (isBinOption(e.kind)) saveOptions("send_back_options", [e.item.id]);
  sendBackOthers([e]);
  saveFeedback("send_back", [e]);
  return { ok: true, entry: e };
}

// save account and school year changes on the server
// then reload every list
async function syncOthers(list, accountFn, yearFn, what) {
  const accountIds = list.filter((e) => e.kind === "account").map((e) => e.item.id);
  const years = list.filter((e) => e.kind === "schoolYear").map((e) => e.item.year);
  if (!accountIds.length && !years.length) return;
  const problems = [];
  if (accountIds.length) problems.push(await accountFn(accountIds));
  if (supabase) {
    for (const year of years) {
      const { error } = await supabase.rpc(yearFn, { year_label: year });
      if (error) problems.push(error.message);
    }
  }
  const problem = problems.find(Boolean);
  if (problem) window.alert(`Could not ${what}: ${problem}`);
  await Promise.all([loadOverview(), loadRequests()]);
  await loadRequestBins();
}
const eraseOthers = (list) => syncOthers(list, eraseAccounts, "erase_school_year", "delete for good");
const purgeOthers = (list) => syncOthers(list, purgeAccounts, "purge_school_year", "delete forever");
const sendBackOthers = (list) => syncOthers(list, unpurgeAccounts, "unpurge_school_year", "send back to the registrar");

// superadmin removes items for good, the only real erase
export function purgeFromSuperBin(id) {
  purgeManyFromSuper([id]);
}
export function purgeManyFromSuper(ids) {
  const gone = new Set(ids);
  const list = superEntries.filter((x) => gone.has(x.id));
  emitSuper(superEntries.filter((x) => !gone.has(x.id)));
  saveRequests("superadmin_delete_requests", list.filter((e) => e.kind === "request").map((e) => e.item.ref));
  saveOptions("erase_options", list.filter((e) => isBinOption(e.kind)).map((e) => e.item.id));
  eraseOthers(list);
  saveFeedback("erase", list);
}

// delete forever in the superadmins' bin
export function purgeOwnEntry(id) {
  purgeManyOwn([id]);
}
export function purgeManyOwn(ids) {
  const gone = new Set(ids);
  const list = ownEntries.filter((x) => gone.has(x.id));
  emitOwn(ownEntries.filter((x) => !gone.has(x.id)));
  saveRequests("superadmin_delete_own_requests", list.filter((e) => e.kind === "request").map((e) => e.item.ref));
  saveOptions("erase_options", list.filter((e) => isBinOption(e.kind)).map((e) => e.item.id));
  eraseOthers(list);
  saveFeedback("erase", list);
}

export const formatWhen = (iso) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });