import React from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { useTrends } from "./trendsStore.js";
import ForecastPanel from "./ForecastPanel.jsx";
import DocumentSelect from "../requester/DocumentSelect.jsx";
import { periodLabel, periodFull, seriesFor, overallAverage, movingAverage, trendSummary, busiest, axisFor } from "./trendMath.js";

const PERIODS = [
  { id: "month", label: "Monthly", unit: "month" },
  { id: "week", label: "Weekly", unit: "week" },
];

const ALL_LABEL = "All documents";

const days = (n) => (n == null ? "–" : `${n} ${n === 1 ? "day" : "days"}`);

// chart size. 720 wide and scrolls sideways on small screens
const W = 720;
const H = 240;
const PAD = { l: 44, r: 14, t: 14, b: 34 };
const innerW = W - PAD.l - PAD.r;
const innerH = H - PAD.t - PAD.b;

function Frame({ ticks, max, rows, kind, label, children }) {
  const slot = innerW / rows.length;
  const x = (i) => PAD.l + slot * i + slot / 2;
  const y = (v) => PAD.t + innerH - (v / max) * innerH;
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full min-w-[620px]">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="stroke-fg/10" />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="fill-fg/60 text-[12px] tabular-nums">
              {t}
            </text>
          </g>
        ))}
        {rows.map((r, i) => (
          <text key={r.start} x={x(i)} y={H - 12} textAnchor="middle" className="fill-fg/60 text-[12px]">
            {periodLabel(r.start, kind)}
          </text>
        ))}
        {children({ x, y, slot })}
      </svg>
    </div>
  );
}

// bars per period with a 3-period moving average line. newest bar is lighter
function RequestsChart({ rows, kind }) {
  const { max, ticks } = axisFor(Math.max(...rows.map((r) => r.n)));
  const trend = movingAverage(rows.map((r) => r.n));
  return (
    <Frame ticks={ticks} max={max} rows={rows} kind={kind} label="Bar chart of requests per period with a trend line">
      {({ x, y, slot }) => {
        const bw = Math.min(40, slot * 0.6);
        return (
          <>
            {rows.map((r, i) => (
              <rect
                key={r.start}
                x={x(i) - bw / 2}
                y={y(r.n)}
                width={bw}
                height={Math.max(0, y(0) - y(r.n))}
                rx="4"
                className={`fill-leaf ${i === rows.length - 1 ? "opacity-40" : "opacity-80"}`}
              >
                <title>{`${periodFull(r.start, kind)}: ${r.n} ${r.n === 1 ? "request" : "requests"}`}</title>
              </rect>
            ))}
            <polyline
              points={trend.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-accent"
            />
          </>
        );
      }}
    </Frame>
  );
}

// average processing time per period as a line. gap if nothing finished
function TimeChart({ rows, kind }) {
  const { max, ticks } = axisFor(Math.max(...rows.map((r) => Number(r.avg) || 0)));
  const path = (x, y) => {
    let d = "";
    let pen = false;
    rows.forEach((r, i) => {
      if (r.avg == null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i)},${y(Number(r.avg))} `;
      pen = true;
    });
    return d.trim();
  };
  return (
    <Frame ticks={ticks} max={max} rows={rows} kind={kind} label="Line chart of the average processing time in days per period">
      {({ x, y }) => (
        <>
          <path d={path(x, y)} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent" />
          {rows.map(
            (r, i) =>
              r.avg != null && (
                <circle key={r.start} cx={x(i)} cy={y(Number(r.avg))} r="4.5" className="fill-accent">
                  <title>{`${periodFull(r.start, kind)}: ${days(Number(r.avg))} on average`}</title>
                </circle>
              ),
          )}
        </>
      )}
    </Frame>
  );
}

function Tile({ label, value, note, tone = "" }) {
  return (
    <div className="rounded-2xl bg-fg/[0.05] px-5 py-4">
      <p className="text-sm text-fg/65">{label}</p>
      <p className={`mt-1.5 font-display text-3xl font-medium tabular-nums ${tone}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-fg/60">{note}</p>}
    </div>
  );
}

// "Requests over time" on the Overview page:
// requests per week or month, trend, busiest period and average time
export default function StaffTrends() {
  const [saved, setPeriod] = useSavedState("trend-period", "month", { account: true });
  const period = PERIODS.find((p) => p.id === saved) || PERIODS[0];
  const [docChoice, setDoc] = useSavedState("trend-doc", "all");
  const { status, data, error, reload } = useTrends(period.id);

  const documents = data?.documents ?? [];
  const doc = docChoice !== "all" && documents.includes(docChoice) ? docChoice : "all";
  const rows = data ? seriesFor(data.buckets, doc) : [];
  const counts = rows.map((r) => r.n);
  const total = counts.reduce((a, b) => a + b, 0);
  const trend = trendSummary(counts);
  const top = busiest(rows);
  const average = overallAverage(rows);
  const arrow = trend?.direction === "up" ? "↑" : trend?.direction === "down" ? "↓" : "→";
  const trendText = !trend ? "–" : trend.direction === "flat" ? "Steady" : `${arrow} ${trend.percent == null ? "New" : `${trend.percent}%`}`;
  const trendTone = trend?.direction === "up" ? "text-accent" : "";
  // numbers on screen belong to data.period. they stay (dimmed) while the other loads
  // so the page does not jump
  const stale = !!data && data.period !== period.id;
  const unit = (PERIODS.find((p) => p.id === data?.period) || period).unit;

  return (
    <section aria-label="Requests over time" className="glass mt-8 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow !text-[11px]">Time analysis &middot; last 12 {unit}s</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">Requests over time</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Group requests by" className="flex gap-2">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={period.id === p.id}
                onClick={() => setPeriod(p.id)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  period.id === p.id ? "bg-brand-gradient text-onbrand" : "border border-fg/20 text-fg/80 hover:border-fg/50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {/* type to search or pick from the list. "All documents" is first */}
          <div className="w-64 max-w-full">
            <DocumentSelect
              compact
              label="Document"
              placeholder="Search documents"
              options={[{ title: ALL_LABEL }, ...documents.map((d) => ({ title: d }))]}
              value={doc === "all" ? ALL_LABEL : doc}
              onChange={(t) => setDoc(t === ALL_LABEL ? "all" : t)}
              emptyText="No document matches. Try fewer words."
            />
          </div>
        </div>
      </div>

      {status === "error" && (
        <p role="alert" className="mt-6 text-sm text-red-500">
          {error}{" "}
          <button type="button" onClick={reload} className="font-semibold underline">
            Try again
          </button>
        </p>
      )}
      {status === "loading" && (
        <p role="status" className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65">
          Loading…
        </p>
      )}

      {status === "ready" && data && (
        <div aria-busy={stale} className={`transition-opacity duration-200 ${stale ? "opacity-50" : ""}`}>
          <ForecastPanel data={data} doc={doc} unit={unit} />

          {total === 0 ? (
            <p className="mt-8 rounded-2xl bg-fg/[0.04] px-6 py-8 text-center text-fg/65" role="status">
              No requests in the last 12 {unit}s{doc === "all" ? "" : ` for ${doc}`}.
            </p>
          ) : (
            <>
              <div className="mt-8 border-t border-fg/10 pt-8">
                <h3 className="font-display text-xl font-semibold">Time analysis</h3>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Tile label={`Requests (12 ${unit}s)`} value={total} note={doc === "all" ? "All documents" : doc} />
                  <Tile
                    label={`Busiest ${unit}`}
                    value={top ? top.n : "–"}
                    note={top ? periodFull(top.start, unit) : "No requests yet"}
                  />
                  <Tile
                    label="Trend"
                    value={trendText}
                    tone={trendTone}
                    note={
                      trend
                        ? `Last ${trend.recent} complete ${unit}${trend.recent === 1 ? "" : "s"} vs the ${trend.before} before`
                        : "Needs at least 2 complete periods"
                    }
                  />
                </div>
                <div className="mt-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-display text-lg font-semibold">Requests per {unit}</h4>
                    <p className="flex items-center gap-4 text-xs text-fg/65">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded-sm bg-leaf/80" aria-hidden="true" /> Requests
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-0.5 w-5 rounded bg-accent" aria-hidden="true" /> 3-{unit} trend
                      </span>
                    </p>
                  </div>
                  <div className="mt-3">
                    <RequestsChart rows={rows} kind={unit} />
                  </div>
                  <p className="mt-2 text-xs text-fg/60">The lighter bar on the right is the {unit} still in progress.</p>
                </div>
              </div>

              <div className="mt-8 border-t border-fg/10 pt-8">
                <h3 className="font-display text-xl font-semibold">Average processing days</h3>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Tile label="Average processing time" value={days(average)} note="Filed until marked ready for pick-up" />
                </div>
                <p className="mt-6 text-xs text-fg/60">
                  For requests filed in each {unit}: days from filing until the document was marked ready for pick-up. A gap means none of them got that far yet.
                </p>
                <div className="mt-3">
                  <TimeChart rows={rows} kind={unit} />
                </div>
              </div>
            </>
          )}

          <table className="sr-only">
            <caption>Requests and average processing time per {unit}</caption>
            <thead>
              <tr>
                <th>{unit === "week" ? "Week" : "Month"}</th>
                <th>Requests</th>
                <th>Average processing days</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.start}>
                  <td>{periodFull(r.start, unit)}</td>
                  <td>{r.n}</td>
                  <td>{r.avg == null ? "none finished yet" : r.avg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}