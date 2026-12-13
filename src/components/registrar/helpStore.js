import { useSyncExternalStore } from "react";
import { help } from "../../data.js";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "./requestsApi.js";

// questions and answers for the Help page
// staff edit them, students read them. saved in supabase
// no supabase? use the starting questions from data.js
// item: { id, question, answer, position, enabled }

const COLUMNS = "id, question, answer, position, enabled";
const starting = help.faqs.map((f, i) => ({ id: `local-${i + 1}`, question: f.q, answer: f.a, position: i + 1, enabled: true }));

let state = supabase ? { items: [], loading: true, error: "" } : { items: starting, loading: false, error: "" };
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => state;
const emit = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};

// returns { items, loading, error }
export function useHelp() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// get the list from the server
export async function loadHelp() {
  if (!supabase) return "";
  const { data, error } = await supabase.from("help_items").select(COLUMNS).order("position").order("created_at");
  if (error) {
    emit({ loading: false, error: errorText(error) });
    return errorText(error);
  }
  emit({ items: data, loading: false, error: "" });
  return "";
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// check the form, returns an error message or ""
function check({ question, answer }, id) {
  if (!question.trim()) return "Enter the question.";
  if (!answer.trim()) return "Enter the answer.";
  if (state.items.some((x) => x.id !== id && same(x.question, question))) return "That question is already listed.";
  return "";
}

// add (no id) or edit (with id)
async function save(id, { question, answer }) {
  const error = check({ question, answer }, id);
  if (error) return { ok: false, error };
  if (!supabase) {
    const items = id
      ? state.items.map((x) => (x.id === id ? { ...x, question: question.trim(), answer: answer.trim() } : x))
      : [...state.items, { id: `local-${Date.now()}`, question: question.trim(), answer: answer.trim(), position: state.items.length + 1, enabled: true }];
    emit({ items });
    return { ok: true };
  }
  const { error: rpcError } = await supabase.rpc("save_help_item", { p_id: id ?? null, p_question: question, p_answer: answer });
  if (rpcError) {
    // someone else may have changed it, so get the list again
    loadHelp();
    return { ok: false, error: errorText(rpcError) };
  }
  await loadHelp();
  return { ok: true };
}

export const addHelpItem = (values) => save(null, values);
export const editHelpItem = (id, values) => save(id, values);

// delete for good
export async function deleteHelpItem(id) {
  if (!supabase) {
    emit({ items: state.items.filter((x) => x.id !== id) });
    return { ok: true };
  }
  const { error } = await supabase.rpc("delete_help_item", { p_id: id });
  if (error) {
    loadHelp();
    return { ok: false, error: errorText(error) };
  }
  await loadHelp();
  return { ok: true };
}

// turn a question on or off
// show it first, then save. reload if it fails
export async function setHelpEnabled(id, enabled) {
  const before = state.items;
  emit({ items: before.map((x) => (x.id === id ? { ...x, enabled } : x)) });
  if (!supabase) return { ok: true };
  const { error } = await supabase.rpc("set_help_item_enabled", { p_id: id, p_enabled: enabled });
  if (error) {
    await loadHelp();
    return { ok: false, error: errorText(error) };
  }
  return { ok: true };
}