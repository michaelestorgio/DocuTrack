import React from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { periodFull, seriesFor } from "./trendMath.js";
import { forecast, volumeLevel, peakAlert } from "./forecast.js";

// move a start date forward by n weeks or months
function later(start, kind, n) {
  const [y, m, d] = start.split("-").map(Number);
  const date = kind === "week" ? new Date(Date.UTC(y, m - 1, d + 7 * n)) : new Date(Date.UTC(y, m - 1 + n, 1));
  return date.toISOString().slice(0, 10);
}

const LEVEL = {
  normal: { text: "Normal", tone: "" },
  high: { text: "High", tone: "text-accent" },
  "unusually high": { text: "Unusually high", tone: "text-red-500" },
};

// forecast, volume level and peak alert, from the same counts as the charts
export default function ForecastPanel({ data, doc, unit }) {
  const [capacity, setCapacity] = useSavedState(`forecast-capacity-${unit}`, "", { account: true });
  const cap = Number(capacity) > 0 ? Number(capacity) : null;
  // red when something other than a whole number of 1 or more is typed
  const capBad = String(capacity).trim() !== "" && !(Number.isInteger(Number(capacity)) && Number(capacity) >= 1);
  const buckets = data.history ?? data.buckets; // use the longer history to learn yearly patterns
  const season = unit === "month" ? 12 : 52; // periods in a year
  const counts = seriesFor(buckets, doc).map((r) => r.n);
  const fc = forecast(counts, 3, season);
  const level = volumeLevel(counts);
  const alert = peakAlert(fc, cap);
  const last = buckets[buckets.length - 1].start;
  const perDoc = (data.documents ?? [])
    .map((d) => ({ d, f: forecast(seriesFor(buckets, d).map((r) => r.n), 1, season) }))
    .filter((x) => x.f)
    .sort((a, b) => b.f.values[0] - a.f.values[0]);

  return (
    <div className="mt-8" aria-label="Request forecast">
      <h3 className="font-display text-xl font-semibold">Forecast</h3>
      <p className="mt-1 text-xs text-fg/60">
        {doc === "all" ? "All documents" : doc}. Estimates from earlier {unit}s only; they cannot predict sudden events.{" "}
        {fc?.method === "average" && `With fewer than 6 complete ${unit}s, a simple average is shown until there are more records.`}
        {fc?.method === "holt" && `Busy seasons are not anticipated yet: that needs at least ${2 * season} complete ${unit}s (2 years) of records.`}
        {fc?.method === "season" && "Includes the yearly pattern seen in earlier years, such as enrollment or graduation rushes."}
      </p>

      {alert && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-5 py-4 text-sm">
          <strong>Peak period ahead.</strong> About {alert.expected} requests are expected {alert.ahead === 1 ? `next ${unit}` : `in ${alert.ahead} ${unit}s`},
          more than the {alert.capacity} the office can usually process. Consider adding staff, preparing records and forms, or reminding students and alumni to request early.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl bg-fg/[0.05] px-5 py-4">
          <p className="text-sm text-fg/65">This {unit} so far</p>
          <p className={`mt-1.5 font-display text-3xl font-medium ${level ? LEVEL[level.level].tone : ""}`}>{level ? LEVEL[level.level].text : "–"}</p>
          <p className="mt-1 text-xs text-fg/60">
            {level ? `${level.now} so far; about ${level.expected} is normal for a ${unit}` : `Needs at least 3 complete ${unit}s with requests`}
          </p>
        </div>
        {fc ? (
          fc.values.slice(0, 2).map((v, i) => (
            <div key={i} className="rounded-2xl bg-fg/[0.05] px-5 py-4">
              <p className="text-sm text-fg/65">{periodFull(later(last, unit, i + 1), unit)}</p>
              <p className="mt-1.5 font-display text-3xl font-medium tabular-nums">~{v}</p>
              <p className="mt-1 text-xs text-fg/60">likely between {fc.low[i]} and {fc.high[i]} requests</p>
            </div>
          ))
        ) : (
          <p className="rounded-2xl bg-fg/[0.05] px-5 py-4 text-sm text-fg/65 sm:col-span-2">Not enough requests yet to make a forecast.</p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <label htmlFor="forecast-capacity" className="font-semibold">
          The office can usually process per {unit}
        </label>
        <input
          id="forecast-capacity"
          type="number"
          min="1"
          inputMode="numeric"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          placeholder="e.g. 40"
          aria-invalid={capBad ? "true" : undefined}
          aria-describedby={capBad ? "forecast-capacity-error" : undefined}
          className={`w-28 rounded-full border bg-transparent px-4 py-2 outline-none focus:ring-2 ${
            capBad ? "border-red-500 focus:border-red-500 focus:ring-red-500/30" : "border-fg/20 focus:border-accent focus:ring-accent/30"
          }`}
        />
        {capBad ? (
          <span id="forecast-capacity-error" role="alert" className="text-xs font-semibold text-red-500">Enter a whole number of 1 or more.</span>
        ) : (
          <span className="text-xs text-fg/60">Leave empty to turn the peak alert off. Saved to your account.</span>
        )}
      </div>

      {perDoc.length > 0 && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <caption className="mb-2 text-left font-semibold">Expected next {unit}, per document</caption>
            <tbody>
              {perDoc.map(({ d, f }) => (
                <tr key={d} className="border-t border-fg/10">
                  <td className="py-2 pr-4">{d}</td>
                  <td className="py-2 text-right tabular-nums">~{f.values[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}