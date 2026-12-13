// delayed = still being worked on after the expected time
// uses the working days from Manage options, skipping weekends
// holidays are counted as working days
// not delayed once Ready, Completed or Cancelled
// or if the document has no working days set
const FINISHED = new Set(["Ready for pick-up", "Completed", "Cancelled"]);

export function workingDaysSince(iso, now = new Date()) {
  const day = new Date(iso);
  day.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  let n = 0;
  for (;;) {
    day.setDate(day.getDate() + 1);
    if (day > end) return n;
    if (day.getDay() !== 0 && day.getDay() !== 6) n++;
  }
}

// returns { allowed, elapsed, late } if delayed, else null
export function delayOf(request, documents = [], now = new Date()) {
  if (!request?.filedAt || FINISHED.has(request.status)) return null;
  const name = String(request.doc || "").trim().toLowerCase();
  const doc = documents.find((d) => String(d.title || "").trim().toLowerCase() === name);
  if (!doc || doc.days == null) return null;
  const elapsed = workingDaysSince(request.filedAt, now);
  return elapsed > doc.days ? { allowed: doc.days, elapsed, late: elapsed - doc.days } : null;
}

export const daysWord = (n) => `${n} working ${n === 1 ? "day" : "days"}`;