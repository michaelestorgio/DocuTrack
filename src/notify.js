import { supabase } from "./lib/supabase.js";

// status change emails
// database writes the emails, an Edge Function sends them
// this file just tells the function to run, failures don't block
let running = null;
let again = false;

// start a run, or queue one if already running
export function sendPendingEmails() {
  if (!supabase) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = supabase.functions
    .invoke("send-status-email")
    .then(({ data, error }) => {
      if (error || data?.error) console.warn("[DocuTrack email]", data?.error || "Could not reach the email service.");
    })
    .catch(() => console.warn("[DocuTrack email] Could not reach the email service."))
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        sendPendingEmails();
      }
    });
  return running;
}

// call after a request is submitted or status changes
// gives { to } if email is on its way, else null
export function sendStatusEmail({ to }) {
  if (!to) return null;
  sendPendingEmails();
  return { to };
}