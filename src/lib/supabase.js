import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const FLAG = "docutrack-remember";

// keep me signed in off: session lasts until tab closes
export const setRemember = (on) => localStorage.setItem(FLAG, on ? "1" : "0");
const store = () => (localStorage.getItem(FLAG) === "0" ? sessionStorage : localStorage);
const storage = {
  getItem: (k) => store().getItem(k),
  setItem: (k, v) => store().setItem(k, v),
  removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
};

export const supabase = url && key ? createClient(url, key, { auth: { storage } }) : null;

// each ID number becomes an internal email
export const emailForId = (id) => {
  const value = id.trim().toLowerCase();
  return value.includes("@") ? value : `${value}@docutrack.example.com`;
};

// password rule: 8+ chars, uppercase, number, special char
// gives a message, or "" if ok
export const MIN_PASSWORD = 8;
export const PASSWORD_HINT = `At least ${MIN_PASSWORD} characters with an uppercase letter, a number and a special character (like ! @ # $ %).`;
export function passwordProblem(pw) {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (!/[A-Z]/.test(pw)) return "Add an uppercase letter (A-Z).";
  if (!/[0-9]/.test(pw)) return "Add a number (0-9).";
  if (!/[^A-Za-z0-9\s]/.test(pw)) return "Add a special character (like ! @ # $ %).";
  return "";
}

// the signed-in user's profile, or null
export async function getProfile() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  return profile && !profile.deleted_at ? { ...profile, email: (data.user.email || "").toLowerCase() } : null;
}

export async function getRole() {
  return (await getProfile())?.role ?? null;
}

export async function signInWithId(id, password) {
  const { data, error } = await supabase.functions.invoke("login-id", { body: { id, password } });
  if (error) return { error: { status: error.context?.status } };
  return supabase.auth.setSession(data);
}