import { useEffect, useState } from "react";
import { supabase, getProfile } from "../../lib/supabase.js";
import { fromRow, errorText, callRpc, uploadAttachment, removeAttachment } from "../registrar/requestsApi.js";
import { staffStatuses } from "../../data.js";

// the user's own requests from my_requests()
export function useMyRequests() {
  const [state, setState] = useState({ status: "loading", rows: [], error: "", profile: null });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!supabase) return live && setState({ status: "error", rows: [], error: "Supabase is not set up.", profile: null });
      const [profile, res, pay, fb] = await Promise.all([
        getProfile(),
        supabase.rpc("my_requests"),
        supabase.rpc("my_payment_details"),
        // which requests were rated
        supabase.from("request_feedback").select("ref"),
      ]);
      if (!live) return;
      if (res.error) return setState({ status: "error", rows: [], error: errorText(res.error), profile });
      // GCash details and receipt come separately
      const details = new Map((pay.data || []).map((p) => [p.ref, p]));
      const rated = new Set((fb.data || []).map((f) => f.ref));
      const rows = res.data.map((row) => {
        const p = details.get(row.ref);
        return { ...fromRow(p ? { ...row, gcash_name: p.gcash_name, gcash_number: p.gcash_number, receipt: p.receipt, receipt_at: p.receipt_at, payment_note: p.payment_note } : row), rated: rated.has(row.ref) };
      });
      setState({ status: "ready", rows, error: "", profile });
    })();
    return () => {
      live = false;
    };
  }, [round]);

  return { ...state, reload: () => setRound((n) => n + 1) };
}

// counts for the dashboard tiles
export function summarize(rows) {
  const group = (r) => staffStatuses[r.status]?.group;
  const live = rows.filter((r) => group(r) !== "cancelled");
  return {
    total: live.length,
    progress: live.filter((r) => group(r) !== "ready" && group(r) !== "completed").length,
    ready: rows.filter((r) => group(r) === "ready").length,
    completed: rows.filter((r) => group(r) === "completed").length,
  };
}

// newest request not finished yet
export const latestActive = (rows) => rows.find((r) => r.status !== "Completed" && r.status !== "Cancelled") || null;

const ROLE_LABEL = { superadmin: "Superadmin", staff: "Registrar", student: "Student", alumni: "Alumni" };

export function profileView(profile) {
  const parts = (profile?.full_name || "").trim().split(/\s+/).filter(Boolean);
  // initials from first name and surname
  const last = parts.slice(1).filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(p)).pop();
  if (!parts.length) return { firstName: "there", name: "", initials: "", id: "", roleLabel: "" };
  return {
    firstName: parts[0],
    name: parts.join(" "),
    initials: (parts[0][0] + (last ? last[0] : "")).toUpperCase(),
    id: profile.email,
    roleLabel: ROLE_LABEL[profile.role] || "",
  };
}

// upload the GCash receipt
// returns an error message or empty
export async function submitReceipt(ref, file) {
  if (!file) return "Choose the screenshot of your receipt first.";
  const up = await uploadAttachment(file);
  if (up.error) return up.error;
  const { error } = await callRpc("submit_payment_receipt", { p_ref: ref, p_file: up.path });
  if (error) {
    await removeAttachment(up.path);
    return error;
  }
  return "";
}

// upload a corrected file
// database replaces it and sets status back
// returns an error message or empty
export async function submitCorrection(ref, file) {
  if (!file) return "Choose the new file first.";
  const up = await uploadAttachment(file);
  if (up.error) return up.error;
  const { error } = await callRpc("submit_correction", { p_ref: ref, p_file: up.path });
  if (error) {
    await removeAttachment(up.path);
    return error;
  }
  return "";
}

// can cancel only before processing
export const CANCELLABLE = ["Awaiting payment", "Under review", "Action needed"];
export const canCancel = (status) => CANCELLABLE.includes(status);

// cancel own request and save the reason
// database refuses it after Processing
export async function cancelRequest(ref, reason) {
  const { error } = await callRpc("cancel_my_request", { p_ref: ref, p_reason: reason });
  return error || "";
}

// rate the service and system
// answers follow the order in FeedbackDialog.jsx
export async function submitFeedback(ref, service, system, comment) {
  const { error } = await callRpc("submit_feedback", { p_ref: ref, p_service: service, p_system: system, p_comment: comment });
  return error || "";
}