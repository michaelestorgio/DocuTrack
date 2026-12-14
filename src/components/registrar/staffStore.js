import { useEffect, useSyncExternalStore } from "react";
import { staffStatuses } from "../../data.js";
import { sendStatusEmail } from "../../notify.js";
import { fetchActive, fromRow, callRpc, uploadAttachment, removeAttachment } from "./requestsApi.js";

// requests are in Supabase. this keeps a copy so all pages show the same list
let requests = [];
let meta = { status: "idle", error: "" }; // status: idle, loading, ready or error
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());
const setMeta = (next) => {
  meta = next;
  emit();
};

// the list, refreshed when a page opens
export function useStaffRequests() {
  useEffect(() => {
    loadRequests();
  }, []);
  return useSyncExternalStore(subscribe, () => requests);
}

// status and error, so pages know if it is still loading
export function useRequestsState() {
  return useSyncExternalStore(subscribe, () => meta);
}

let inflight = null;
let again = false;
// goes up on every change, so old loads get dropped
let rev = 0;

// get the list from the server, returns error message or empty string
// if asked again while loading, load once more
export function loadRequests() {
  if (inflight) {
    again = true;
    return inflight;
  }
  setMeta({ status: requests.length ? "ready" : "loading", error: "" });
  const startedAt = rev;
  inflight = fetchActive()
    .then(({ rows, error }) => {
      if (error) {
        setMeta({ status: requests.length ? "ready" : "error", error });
        return error;
      }
      if (rev !== startedAt) {
        again = true; // something changed while loading, so read again
        return "";
      }
      requests = rows.map(fromRow);
      setMeta({ status: "ready", error: "" });
      return "";
    })
    .finally(() => {
      inflight = null;
      if (again) {
        again = false;
        loadRequests();
      }
    });
  return inflight;
}

// change status on the server and email the requester
// note is what the requester must fix
// returns the mail or an error
export async function setRequestStatus(ref, status, note = "") {
  const { data, error } = await callRpc("staff_set_request_status", { p_ref: ref, p_status: status, p_note: note });
  if (error) {
    loadRequests();
    return { error };
  }
  const updated = fromRow(data);
  rev++;
  requests = requests.map((x) => (x.ref === ref ? { ...x, ...updated } : x));
  emit();
  return { mail: sendStatusEmail({ to: updated.email, ref, doc: updated.doc, status, note }) };
}

// registrar approves review and asks for payment
// GCash needs account name and number
export async function sendPaymentInfo(ref, gcashName = "", gcashNumber = "") {
  const { data, error } = await callRpc("staff_send_payment_info", { p_ref: ref, p_gcash_name: gcashName, p_gcash_number: gcashNumber });
  return afterPaymentCall(ref, data, error);
}

// registrar rejects the receipt, requester uploads a new one
export async function rejectReceipt(ref, note) {
  const { data, error } = await callRpc("staff_reject_receipt", { p_ref: ref, p_note: note });
  return afterPaymentCall(ref, data, error);
}

function afterPaymentCall(ref, data, error) {
  if (error) {
    loadRequests();
    return { error };
  }
  const updated = fromRow(data);
  rev++;
  requests = requests.map((x) => (x.ref === ref ? { ...x, ...updated } : x));
  emit();
  return { mail: sendStatusEmail({ to: updated.email }) };
}

// when a requester submits the new request form
// server fills in the profile details
// file is uploaded first, removed if saving fails
export async function addStaffRequest(req) {
  const up = await uploadAttachment(req.file);
  if (up.error) return { error: up.error };
  const { data, error } = await callRpc("submit_request", {
    p_email: req.email,
    p_doc: req.doc,
    p_copies: req.copies,
    p_purpose: req.purpose,
    p_payment: req.payment,
    p_file: up.path,
    // only sent when there is a note
    ...(req.note?.trim() ? { p_note: req.note.trim() } : {}),
  });
  if (error) {
    await removeAttachment(up.path);
    return { error };
  }
  const created = fromRow(data);
  rev++;
  requests = [created, ...requests.filter((x) => x.ref !== created.ref)];
  emit();
  sendStatusEmail({ to: created.email, ref: created.ref, doc: created.doc, status: created.status });
  return { ref: created.ref };
}

// for the recycle bin, take a request out of the list or put it back
// only changes the copy in memory
export function removeRequest(ref) {
  const index = requests.findIndex((x) => x.ref === ref);
  if (index < 0) return null;
  const item = requests[index];
  rev++;
  requests = requests.filter((x) => x.ref !== ref);
  emit();
  return { item, index };
}
export function insertRequest(item) {
  if (requests.some((x) => x.ref === item.ref)) return false;
  rev++;
  requests = [item, ...requests].sort((a, b) => new Date(b.filedAt) - new Date(a.filedAt));
  emit();
  return true;
}

// move requests to another school year
// only changes the copy in memory
// the database function changes the real column
// returns the refs that moved
export function retagRequests({ from, refs, to }) {
  const moved = requests.filter((r) => (refs ? refs.includes(r.ref) : r.schoolYear === from)).map((r) => r.ref);
  rev++;
  requests = requests.map((r) => (moved.includes(r.ref) ? { ...r, schoolYear: to } : r));
  emit();
  return moved;
}

export const groupOf = (r) => staffStatuses[r.status].group;

// sample data spells the apostrophe two ways, so ignore that
export const payKey = (s) => s.replace(/\u2019/g, "'").toLowerCase();