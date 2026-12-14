import { supabase } from "../../lib/supabase.js";
import { loadNewRequestCount } from "./newRequestsStore.js";

// everything that talks to Supabase about requests
// reads are plain selects, row level security decides what is seen
// changes go through database functions that check the role

const COLUMNS =
  "ref, student, student_id, student_number, student_short_name, type, email, doc, copies, total, purpose, payment, file, status, correction, school_year, filed_at, " +
  "deleted_at, deleted_by_name, deleted_by_id, purged_at, purged_by_name, purged_by_id, " +
  "gcash_name, gcash_number, receipt, receipt_at, payment_note, cancel_reason, requester_note";
const PAGE = 1000; // Supabase gives at most 1000 rows, so read in pages

export const filedLabel = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit" });

// database row to the shape the screens use
export const fromRow = (row) => ({
  ref: row.ref,
  student: row.student,
  studentId: row.student_id,
  studentNumber: row.student_number || "",
  shortName: row.student_short_name || row.student, // middle name as an initial
  type: row.type,
  email: row.email,
  doc: row.doc,
  copies: row.copies,
  total: row.total == null ? null : Number(row.total), // saved by the database when filed
  purpose: row.purpose,
  payment: row.payment,
  file: row.file,
  status: row.status,
  correction: row.correction,
  schoolYear: row.school_year,
  filed: filedLabel(row.filed_at),
  filedAt: row.filed_at,
  gcashName: row.gcash_name || "",
  gcashNumber: row.gcash_number || "",
  receipt: row.receipt || "",
  receiptAt: row.receipt_at || null,
  paymentNote: row.payment_note || "",
  cancelReason: row.cancel_reason || "",
  note: row.requester_note || "", // optional note the requester added when filing
});

// saved total payment, empty for requests filed before it was recorded
export const totalLabel = (n) => (n == null ? "Not recorded" : `\u20b1${n.toLocaleString("en-PH")}`);

// true if the requester chose GCash
export const isGcash = (r) => /gcash/i.test(r?.payment || "");

// who deleted it and when, only for rows in a recycle bin
export const binInfo = (row) => ({
  deletedBy: { name: row.deleted_by_name, id: row.deleted_by_id },
  deletedAt: row.deleted_at,
  ...(row.purged_at ? { purgedBy: { name: row.purged_by_name, id: row.purged_by_id }, purgedAt: row.purged_at } : {}),
});

export const errorText = (error) =>
  error?.code === "42501" ? "You do not have access to do that." : error?.message || "Could not reach the server.";

async function fetchAll(filter, order) {
  if (!supabase) return { error: "Supabase is not set up." };
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await filter(supabase.from("requests").select(COLUMNS))
      .order(order, { ascending: false })
      .order("ref", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return { error: errorText(error) };
    rows.push(...data);
    if (data.length < PAGE) return { rows };
  }
}

// returns rows or an error
export const fetchActive = () => fetchAll((q) => q.is("deleted_at", null), "filed_at");
export const fetchRegistrarBin = () =>
  fetchAll((q) => q.not("deleted_at", "is", null).is("purged_at", null).eq("deleted_by_superadmin", false), "deleted_at");
// superadmin's own bin, not shown in the registrar's bin
export const fetchOwnBin = () =>
  fetchAll((q) => q.not("deleted_at", "is", null).is("purged_at", null).eq("deleted_by_superadmin", true), "deleted_at");
export const fetchSuperBin = () => fetchAll((q) => q.not("purged_at", "is", null), "purged_at");

// call a database function, returns data or an error
export async function callRpc(fn, args) {
  if (!supabase) return { error: "Supabase is not set up." };
  const { data, error } = await supabase.rpc(fn, args);
  if (!error) loadNewRequestCount(); // a change may add or clear a new request, so update the menu number
  return error ? { error: errorText(error) } : { data };
}

// ---- Attachments (private bucket, see supabase/attachments.sql) ----
export const ATTACH_BUCKET = "attachments";
export const ATTACH_MAX_BYTES = 5 * 1024 * 1024; // keep same as the bucket limit in attachments.sql
const ATTACH_TYPES = ["application/pdf", "image/jpeg", "image/png"];

// what the person sees for the stored value
// older requests store only the file name
export const attachmentName = (stored) => (stored || "").split("/").pop().replace(/^[0-9a-f-]{36}-/i, "");
export const hasStoredAttachment = (stored) => !!stored && stored.includes("/");

// upload the chosen file for the signed-in user
export async function uploadAttachment(file) {
  if (!file) return { path: "" };
  if (!supabase) return { error: "Supabase is not set up." };
  if (file.size > ATTACH_MAX_BYTES) return { error: "The file is too large. Choose a PDF, JPG or PNG of 5 MB or less." };
  if (!ATTACH_TYPES.includes(file.type)) return { error: "Only PDF, JPG or PNG files can be attached." };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: "Please sign in again." };
  const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(-120);
  const path = `${auth.user.id}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase.storage.from(ATTACH_BUCKET).upload(path, file, { contentType: file.type });
  return error ? { error: "Could not upload the attachment. Please try again." } : { path };
}

// remove an upload if the request could not be saved
export async function removeAttachment(path) {
  if (supabase && path) await supabase.storage.from(ATTACH_BUCKET).remove([path]);
}

// short-lived link to an attachment, only staff and the owner
export async function attachmentLink(path) {
  if (!supabase) return { error: "Supabase is not set up." };
  const { data, error } = await supabase.storage.from(ATTACH_BUCKET).createSignedUrl(path, 120);
  return error || !data?.signedUrl ? { error: "Could not open the attachment." } : { url: data.signedUrl };
}