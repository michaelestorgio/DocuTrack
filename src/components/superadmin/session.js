// superadmin sign-in, password checked by Supabase
// ID reserved for the developer account
const RESERVED_ID = "SUPADMIN-0001";
const KEY = "docutrack-superadmin";

export const isSuperadminId = (id) => id.trim().toUpperCase() === RESERVED_ID;

// kept for this tab only
let signedIn = false;
try {
  signedIn = sessionStorage.getItem(KEY) === "1";
} catch {}

export const isSuperadminSignedIn = () => signedIn;

// call only after Supabase confirms superadmin role
export function signInSuperadmin() {
  signedIn = true;
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
}

export function signOutSuperadmin() {
  signedIn = false;
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}