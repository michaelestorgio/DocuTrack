import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { errorText } from "./requestsApi.js";

// get request counts per week or month from supabase
const COUNT = { week: 12, month: 12 }; // how many periods the charts show
const HISTORY = { week: 106, month: 36 }; // how many periods to load for the forecast

// returns { data } or { error }
export async function loadTrends(period) {
  if (!supabase) return { error: "Supabase is not set up." };
  const call = (count) => supabase.rpc("staff_request_trends", { p_period: period, p_count: count });
  const isMissing = (e) => e.code === "PGRST202" || /could not find the function/i.test(e.message || "");
  let { data, error } = await call(HISTORY[period]);
  // if the longer range fails, just use what the charts show
  if (error && !isMissing(error)) ({ data, error } = await call(COUNT[period]));
  if (error) {
    return { error: isMissing(error) ? "Request trends are not set up yet. Run supabase/request_trends.sql in the Supabase SQL editor." : errorText(error) };
  }
  if (!data?.buckets) return { data };
  // buckets = last 12 periods, history = everything loaded
  return { data: { ...data, history: data.buckets, buckets: data.buckets.slice(-COUNT[period]) } };
}

// last result for each period, so switching is quick
const cache = {};
supabase?.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT" || event === "SIGNED_IN") Object.keys(cache).forEach((k) => delete cache[k]);
});

// status, data, error and reload. loads again when period changes
// keep old data while the new period loads
export function useTrends(period) {
  const [state, setState] = useState(() => ({ status: cache[period] ? "ready" : "loading", data: cache[period] ?? null, error: "" }));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ status: cache[period] || s.data ? "ready" : "loading", data: cache[period] ?? s.data, error: "" }));
    loadTrends(period).then((res) => {
      if (!live) return;
      if (res.error) return setState((s) => ({ status: "error", data: s.data, error: res.error }));
      cache[period] = res.data;
      setState({ status: "ready", data: res.data, error: "" });
      // also load the other period quietly
      const other = period === "month" ? "week" : "month";
      if (!cache[other]) loadTrends(other).then((r) => { if (r.data) cache[other] = r.data; });
    });
    return () => {
      live = false;
    };
  }, [period, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}