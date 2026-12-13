import { useSyncExternalStore } from "react";
import { signIn } from "../../data.js";
import { supabase, MIN_PASSWORD, PASSWORD_HINT, passwordProblem } from "../../lib/supabase.js";
import { getWorkspace } from "../superadmin/workspace.js";

// small in-memory store for accounts the registrar made
// Accounts page adds to it, recycle bin takes from it
// use a real backend later, hash passwords on the server
// only the superadmin can delete registrar staff accounts
export const roleLabel = Object.fromEntries(signIn.roles.map((r) => [r.id, r.label]));

// filled from Supabase by loadAccounts()
let accounts = [];
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => accounts;

export function useAccounts() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

const emailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export { MIN_PASSWORD, PASSWORD_HINT };

// check the form, returns error messages per field
export function validateAccount({ role, surname, firstName, email, password }) {
  const errors = {};
  if (!surname.trim()) errors.surname = "Enter the surname.";
  if (!firstName.trim()) errors.firstName = "Enter the first name.";
  if (!email.trim()) errors.email = "Enter an email address.";
  else if (!emailOk(email.trim())) errors.email = "Enter a valid email address.";
  else if (accounts.some((a) => a.email && a.email.toLowerCase() === email.trim().toLowerCase()))
    errors.email = "Another account already uses this email address.";
  if (passwordProblem(password)) errors.password = passwordProblem(password);
  if (!roleLabel[role]) errors.role = "Choose an account type.";
  return errors;
}

const emit = () => listeners.forEach((fn) => fn());

// account changes go through the manage-accounts function
async function call(body) {
  if (!supabase) return { error: "Supabase is not set up." };
  const { data, error } = await supabase.functions.invoke("manage-accounts", { body });
  return error ? { error: "Could not reach the account service." } : data;
}

// returns error message or empty string
export async function loadAccounts() {
  const res = await call({ action: "list" });
  if (res.error) return res.error;
  accounts = res.accounts.map((a) => ({ ...a, createdAt: a.createdBy?.name ? a.createdAt : null }));
  emit();
  return "";
}

// register a new account
export async function addAccount(form) {
  const errors = validateAccount(form);
  if (Object.keys(errors).length) return { ok: false, errors };
  const { role, email, password } = form;
  const names = {
    surname: form.surname.trim(),
    firstName: form.firstName.trim(),
    middleName: form.middleName.trim(),
    suffix: form.suffix,
  };
  const name = [names.firstName, names.middleName, names.surname, names.suffix].filter(Boolean).join(" ");
  const account = { id: email.trim().toLowerCase(), name, // email is the account id
    ...names, role, email: email.trim() };
  const res = await call({ action: "create", ...account, password });
  if (res.error) return { ok: false, errors: { form: res.error } };
  await loadAccounts();
  return { ok: true, account };
}

// change the sign-in email of an account
// server decides, same rule as delete hides the button
export async function changeEmail(id, newEmail) {
  const next = newEmail.trim().toLowerCase();
  if (!next) return "Enter an email address.";
  if (!emailOk(next)) return "Enter a valid email address.";
  if (next === String(id).toLowerCase()) return "That is already this account's email address.";
  if (accounts.some((a) => a.email && a.email.toLowerCase() === next)) return "Another account already uses this email address.";
  const res = await call({ action: "change_email", id, newEmail: next });
  if (res.error) return res.error;
  return (await loadAccounts()) || "";
}

// if the server says no, show it and reload the list
async function change(action, id) {
  const res = await call({ action, id });
  if (res.error) {
    window.alert(res.error);
    loadAccounts();
  }
}

// registrar can delete student and alumni accounts only
// superadmin can delete staff too, check on the server also
export const canDelete = (account) => account.role !== "staff" || getWorkspace().isSuper;
export const canChangeEmail = canDelete; // same rule as delete

// for the recycle bin, take an account out of the list or put it back
// null if unknown ID or protected staff account
export function removeAccount(id) {
  const index = accounts.findIndex((a) => a.id === id);
  if (index < 0 || !canDelete(accounts[index])) return null;
  const item = accounts[index];
  accounts = accounts.filter((a) => a.id !== id);
  emit();
  change("deactivate", id);
  return { item, index };
}
// false if the same ID number or email was registered meanwhile
export function insertAccount(item, index) {
  const clash = accounts.some(
    (a) => a.id.toLowerCase() === item.id.toLowerCase() || (item.email && a.email && a.email.toLowerCase() === item.email.toLowerCase()),
  );
  if (clash) return false;
  const at = Math.min(index, accounts.length);
  accounts = [...accounts.slice(0, at), item, ...accounts.slice(at)];
  emit();
  change("restore", item.id);
  return true;
}

// random password without look-alike characters
// has upper, lower, number and special character
export function generatePassword(length = 12) {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%&*?"];
  const all = sets.join("");
  const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const out = sets.map((s) => s[rand(s.length)]);
  while (out.length < length) out.push(all[rand(all.length)]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join("");
}

// deleted accounts for the recycle bin
export async function fetchDeletedAccounts() {
  const res = await call({ action: "list_deleted" });
  return res.accounts ? { rows: res.accounts } : { error: res.error || "Could not load deleted accounts." };
}

// for delete forever, erases accounts on the server
// returns error message or empty string
export async function eraseAccounts(ids) {
  const results = await Promise.all(ids.map((id) => call({ action: "erase", id })));
  return results.find((r) => r.error)?.error || "";
}

// delete forever in the registrar's bin moves the account to the superadmins' bin
// superadmin can send it back
const manyCalls = async (action, ids) => (await Promise.all(ids.map((id) => call({ action, id })))).find((r) => r.error)?.error || "";
export const purgeAccounts = (ids) => manyCalls("purge", ids);
export const unpurgeAccounts = (ids) => manyCalls("unpurge", ids);