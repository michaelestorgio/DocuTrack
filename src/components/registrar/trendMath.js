// plain math for the "Requests over time" charts (no React)
// a bucket comes from staff_request_trends in supabase/request_trends.sql
// { start, total, avg_days, finished, docs: {...} }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const parse = (start) => {
  const [y, m, d] = start.split("-").map(Number);
  return { y, m: m - 1, d };
};

// short label under a bar, like "Mar" or "Mar 2"
export function periodLabel(start, kind) {
  const { m, d } = parse(start);
  return kind === "week" ? `${MONTHS[m]} ${d}` : MONTHS[m];
}

// full name for tooltips, like "March 2026"
export function periodFull(start, kind) {
  const { y, m, d } = parse(start);
  return kind === "week" ? `Week of ${LONG_MONTHS[m]} ${d}, ${y}` : `${LONG_MONTHS[m]} ${y}`;
}

// numbers to draw for one document (or "all")
export function seriesFor(buckets, doc) {
  return buckets.map((b) =>
    doc === "all"
      ? { start: b.start, n: b.total, avg: b.avg_days, finished: b.finished }
      : { start: b.start, n: b.docs?.[doc]?.n ?? 0, avg: b.docs?.[doc]?.avg_days ?? null, finished: b.docs?.[doc]?.finished ?? 0 },
  );
}

// average processing time over the range
export function overallAverage(series) {
  let days = 0;
  let count = 0;
  series.forEach((s) => {
    if (s.avg != null && s.finished > 0) {
      days += Number(s.avg) * s.finished;
      count += s.finished;
    }
  });
  return count ? Math.round((days / count) * 10) / 10 : null;
}

// moving average, used as the trend line
export const movingAverage = (values, size = 3) =>
  values.map((_, i) => {
    const part = values.slice(Math.max(0, i - size + 1), i + 1);
    return part.reduce((a, b) => a + b, 0) / part.length;
  });

// compare the last 3 complete periods with the 3 before
// newest period is not done yet, so skip it. null if under 2 periods
export function trendSummary(counts) {
  const done = counts.slice(0, -1);
  if (done.length < 2) return null;
  const recent = done.slice(-3);
  const before = done.slice(-6, -3).length ? done.slice(-6, -3) : null;
  if (!before) {
    // only 2 or 3 periods: compare the last one with the ones before
    const last = done[done.length - 1];
    const earlier = done.slice(0, -1);
    return compare(last, avg(earlier), 1, earlier.length);
  }
  return compare(avg(recent), avg(before), recent.length, before.length);
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

function compare(now, then, recent, before) {
  if (then === 0) return { direction: now > 0 ? "up" : "flat", percent: null, recent, before };
  const percent = Math.round(((now - then) / then) * 100);
  return { direction: Math.abs(percent) < 5 ? "flat" : percent > 0 ? "up" : "down", percent: Math.abs(percent), recent, before };
}

// busiest period, or null if no requests
export function busiest(series) {
  let best = null;
  series.forEach((s) => {
    if (s.n > 0 && (!best || s.n > best.n)) best = s;
  });
  return best;
}

// whole-number gridlines for a chart. at least 4 so empty charts still have a scale
export function axisFor(value) {
  const n = Math.max(value, 4);
  const x = n / 4;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / p;
  const step = Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p);
  const max = step * Math.ceil(n / step);
  const ticks = [];
  for (let t = 0; t <= max; t += step) ticks.push(t);
  return { max, step, ticks };
}