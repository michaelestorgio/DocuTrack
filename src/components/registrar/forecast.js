// plain calculations for the request forecast, no React
// input is counts per period, oldest first, last one still running

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};

// forecast the next `steps` periods
// season is periods per year (12 months, 52 weeks), 0 means no seasons
// 2 full years or more: Holt-Winters, learns level, trend and yearly pattern
// 6 or more periods: level and damped trend only
// fewer than that: simple average
// returns method, values, low, high or null if no data
export function forecast(counts, steps = 3, season = 0) {
  // periods before the first request are cut off
  const all = counts.slice(0, -1);
  const done = all.slice(Math.max(0, all.findIndex((n) => n > 0)));
  if (!all.some((n) => n > 0)) return null;
  if (done.length < 6) {
    const m = mean(done.slice(-3));
    const s = sd(done);
    const values = Array(steps).fill(Math.round(m));
    return { method: "average", values, low: values.map(() => Math.max(0, Math.round(m - s))), high: values.map(() => Math.round(m + s)) };
  }
  if (season >= 2 && done.length >= 2 * season) return { method: "season", ...holtWinters(done, season, steps) };
  return { method: "holt", ...holt(done, steps) };
}

const PHI = 0.9; // damping so the trend fades out

// turn level, trend and season into forecast values with a range
function project(level, trend, errors, steps, seasonAt = () => 0) {
  const spread = sd(errors);
  const values = [], low = [], high = [];
  let damp = 0;
  for (let h = 1; h <= steps; h++) {
    damp += PHI ** h;
    const v = Math.max(0, level + damp * trend + seasonAt(h));
    values.push(Math.round(v));
    low.push(Math.max(0, Math.round(v - spread * Math.sqrt(h))));
    high.push(Math.round(v + spread * Math.sqrt(h)));
  }
  return { values, low, high };
}

// Holt smoothing with damped trend, no seasons
function holt(done, steps) {
  const alpha = 0.5, beta = 0.3;
  let level = done[0];
  let trend = done[1] - done[0];
  const errors = [];
  for (let i = 1; i < done.length; i++) {
    const guess = level + PHI * trend;
    errors.push(done[i] - guess);
    const prev = level;
    level = alpha * done[i] + (1 - alpha) * guess;
    trend = beta * (level - prev) + (1 - beta) * PHI * trend;
  }
  return project(level, trend, errors, steps);
}

// Holt-Winters (additive), adds a seasonal offset per position in the year
// needs 2 full years
// offsets start as the average difference then keep adjusting
function holtWinters(done, m, steps) {
  const alpha = 0.4, beta = 0.1, gamma = 0.3;
  const years = Math.floor(done.length / m);
  const yearMeans = Array.from({ length: years }, (_, y) => mean(done.slice(y * m, (y + 1) * m)));
  const seasonal = Array.from({ length: m }, (_, j) => mean(yearMeans.map((ym, y) => done[y * m + j] - ym)));
  let level = done[0] - seasonal[0];
  let trend = (yearMeans[1] - yearMeans[0]) / m;
  const errors = [];
  for (let i = 1; i < done.length; i++) {
    const j = i % m;
    const base = level + PHI * trend;
    if (i >= m) errors.push(done[i] - (base + seasonal[j])); // first year is only used to learn the pattern
    const prev = level;
    level = alpha * (done[i] - seasonal[j]) + (1 - alpha) * base;
    trend = beta * (level - prev) + (1 - beta) * PHI * trend;
    seasonal[j] = gamma * (done[i] - level) + (1 - gamma) * seasonal[j];
  }
  return project(level, trend, errors, steps, (h) => seasonal[(done.length + h - 1) % m]);
}

// is the current period normal, high or unusually high?
// null if fewer than 3 complete periods with data
export function volumeLevel(counts) {
  const all = counts.slice(0, -1);
  const first = all.findIndex((n) => n > 0);
  const done = first === -1 ? [] : all.slice(first).slice(-6);
  if (done.length < 3) return null;
  const now = counts[counts.length - 1];
  const expected = mean(done);
  const spread = Math.max(sd(done), Math.sqrt(expected), 1); // never smaller than normal random variation
  const level = now > expected + 2 * spread ? "unusually high" : now > expected + spread ? "high" : "normal";
  return { level, now, expected: Math.round(expected * 10) / 10 };
}

// warn if a forecast is above what the office can process
export function peakAlert(fc, capacity) {
  if (!fc || !capacity) return null;
  const at = fc.values.findIndex((v) => v > capacity);
  return at === -1 ? null : { ahead: at + 1, expected: fc.values[at], capacity };
}