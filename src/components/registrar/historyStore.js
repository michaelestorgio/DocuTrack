import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "./requestsApi.js";
import { staffStatuses } from "../../data.js";

// history of one request, from the request_events table
// event: { id, from, to, at, note, by, changed }
// changed is true only when the status really moved

export const whenLabel = (iso) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

const fromRow = (e) => ({
  id: e.id,
  from: e.from_status ?? null,
  to: e.to_status,
  at: e.at,
  note: e.note || "",
  by: e.actor_name ? { name: e.actor_name, id: e.actor_id } : null,
  changed: e.from_status !== e.to_status,
});

// status, events (oldest first), error
// pass the status as refreshKey so it reloads after a change
export function useRequestHistory(ref, { refreshKey = "" } = {}) {
  const [state, setState] = useState({ status: "idle", events: [], error: "" });

  useEffect(() => {
    if (!ref || !supabase) return undefined;
    let live = true;
    setState((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading", error: "" }));
    (async () => {
      // find the request by its reference number
      const { data, error } = await supabase
        .from("request_events")
        .select("*, requests!inner(ref)")
        .eq("requests.ref", ref)
        .order("id");
      if (!live) return;
      if (error) return setState((s) => ({ ...s, status: s.status === "ready" ? "ready" : "error", error: errorText(error) }));
      setState({ status: "ready", events: data.map(fromRow), error: "" });
    })();
    return () => {
      live = false;
    };
  }, [ref, refreshKey]);

  return state;
}

// date each of the five stages was reached
// first stage is the day it was filed
export function stageDates(events, filedAt, count = 5) {
  const out = Array(count).fill(null);
  out[0] = filedAt || events[0]?.at || null;
  for (const e of events) {
    if (!e.changed) continue;
    const stage = e.to === "Action needed" ? -1 : staffStatuses[e.to]?.stage;
    if (stage >= 1 && stage < count && !out[stage]) out[stage] = e.at;
  }
  return out;
}