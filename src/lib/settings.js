import { useSyncExternalStore } from "react";
import { supabase } from "./supabase.js";

// settings that follow the user to every device (user_settings table)
// browser keeps a copy too, works if server is down
const THEME_KEY = "docutrack-theme";
const DEFAULT_THEME = "gold-green";
export const THEME_IDS = ["gold-green", "dark-gold", "dark-green", "light"]; // same ids as THEMES in ThemeToggle.jsx
const SAVE_AFTER = 600; // ms, quick changes are saved together

const readLocalTheme = () => {
  try {
    let saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") saved = "dark-gold"; // old saved value
    if (THEME_IDS.includes(saved)) return saved;
  } catch {
    /* no storage */
  }
  return DEFAULT_THEME;
};

// status: "idle" | "loading" | "ready" | "error"
let state = { status: "idle", theme: readLocalTheme(), prefs: {} };
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => state;
const emit = (next) => {
  state = next;
  applyTheme(state.theme);
  listeners.forEach((fn) => fn());
};

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* no storage */
  }
}
applyTheme(state.theme);

// changes not saved to the server yet
let pending = { theme: null, prefs: {} };
let timer = null;
let owner = null; // id of the signed-in user

async function flush() {
  clearTimeout(timer);
  timer = null;
  const sending = pending;
  const hasPrefs = Object.keys(sending.prefs).length > 0;
  if (!owner || !supabase || (!sending.theme && !hasPrefs)) return;
  pending = { theme: null, prefs: {} };
  const { error } = await supabase.rpc("save_my_settings", {
    p_theme: sending.theme,
    p_prefs: hasPrefs ? sending.prefs : null,
  });
  if (error) {
    // keep it for next change unless a newer value came
    pending = { theme: pending.theme ?? sending.theme, prefs: { ...sending.prefs, ...pending.prefs } };
    console.warn("[DocuTrack settings] Could not save your settings.", error.message);
  }
}
const scheduleSave = () => {
  if (!owner) return;
  clearTimeout(timer);
  timer = setTimeout(flush, SAVE_AFTER);
};
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());

// load saved settings, changes made while loading win
async function loadSettings(forId) {
  emit({ ...state, status: "loading" });
  const { data, error } = await supabase.from("user_settings").select("theme, prefs").maybeSingle();
  if (owner !== forId) return; // someone else signed in
  if (error) return emit({ ...state, status: "error" });
  const savedTheme = THEME_IDS.includes(data?.theme) ? data.theme : null;
  emit({
    status: "ready",
    theme: pending.theme ?? savedTheme ?? state.theme,
    prefs: { ...(data?.prefs ?? {}), ...pending.prefs },
  });
  // nothing saved yet, save the current theme
  if (!savedTheme && !pending.theme) {
    pending.theme = state.theme;
    scheduleSave();
  }
}

// new user must not get the last user's settings
async function onSession(session) {
  const id = session?.user?.id ?? null;
  if (id === owner) return;
  clearTimeout(timer);
  timer = null;
  pending = { theme: null, prefs: {} };
  owner = id;
  emit({ status: "idle", theme: state.theme, prefs: {} });
  if (id) loadSettings(id);
}
if (supabase) {
  // deferred, can't call auth inside its own callback
  supabase.auth.onAuthStateChange((_event, session) => setTimeout(() => onSession(session), 0));
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
}

// ---- Theme ----
export const useTheme = () => useSyncExternalStore(subscribe, getSnapshot).theme;

export function setTheme(theme) {
  if (!THEME_IDS.includes(theme) || theme === state.theme) return;
  pending.theme = theme;
  emit({ ...state, theme });
  scheduleSave();
}

// ---- Page settings (filters, tabs) ----
const MAX = 100; // keeps saved values small
export const useSettingsLoaded = () => useSyncExternalStore(subscribe, getSnapshot).status === "ready";
export const getPref = (key) => state.prefs[key] ?? null;

export function setPref(key, value) {
  if (typeof value !== "string" || key.length > MAX || value.length > MAX || state.prefs[key] === value) return;
  pending.prefs[key] = value;
  emit({ ...state, prefs: { ...state.prefs, [key]: value } });
  scheduleSave();
}