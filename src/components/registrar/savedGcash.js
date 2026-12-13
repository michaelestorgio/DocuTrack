import { supabase } from "../../lib/supabase.js";

// GCash name and number the signed-in registrar or superadmin saved
// kept on their own account, so it follows them to any device

export async function loadSavedGcash() {
  const { data } = (await supabase?.auth.getUser()) ?? {};
  const meta = data?.user?.user_metadata ?? {};
  return { name: meta.gcash_name || "", number: meta.gcash_number || "" };
}

// true if saved
export async function saveGcash(name, number) {
  if (!supabase) return false;
  const { error } = await supabase.auth.updateUser({ data: { gcash_name: name, gcash_number: number } });
  return !error;
}