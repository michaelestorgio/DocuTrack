import { supabase } from "./supabase.js";

// calls the account-self Edge Function for the user's own account
// always gives back an object, { error } if it failed
export async function callSelf(body) {
  if (!supabase) return { error: "Supabase is not set up." };
  const { data, error } = await supabase.functions.invoke("account-self", { body });
  if (error || !data) return { error: "Could not reach the account service. Try again." };
  return data;
}

// tell the page the user's details changed
export const PROFILE_CHANGED = "docutrack-profile-changed";
export const notifyProfileChanged = () => window.dispatchEvent(new Event(PROFILE_CHANGED));