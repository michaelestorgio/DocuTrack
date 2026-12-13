import { useSyncExternalStore } from "react";

// registrar decides when a school year starts and ends
// only changes when they start a new one, not by the calendar
export const nextYearLabel = (label) => {
  const [a, b] = label.split("-").map(Number);
  return `${a + 1}-${b + 1}`;
};
export const isYearLabel = (label) => {
  const m = /^(\d{4})-(\d{4})$/.exec(label);
  return !!m && Number(m[2]) === Number(m[1]) + 1;
};

// only totals of finished years are kept
// shape: { year, total, documents, purposes, payments }
// years start empty and are filled by hydrateYears() from the server
let state = { current: "", archive: [] };
const listeners = new Set();

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => state;
const emit = (next) => {
  state = next;
  listeners.forEach((fn) => fn());
};

// { current: "2026-2027", archive: [...] }
export function useSchoolYears() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
export const getCurrentYear = () => state.current;

// replace the school years with what the server returned
export const hydrateYears = ({ current, archive }) => emit({ current, archive });

const withEntry = (archive, entry) =>
  [entry, ...archive.filter((a) => a.year !== entry.year)].sort((a, b) => b.year.localeCompare(a.year));

// used by the recycle bin. takes a finished year out or puts it back
// the open year cannot be removed
export function removeYear(year) {
  const index = state.archive.findIndex((a) => a.year === year);
  if (index < 0 || year === state.current) return null;
  const item = state.archive[index];
  emit({ ...state, archive: state.archive.filter((a) => a.year !== year) });
  return { item, index };
}
export function insertYear(item) {
  if (state.archive.some((a) => a.year === item.year)) return false;
  emit({ ...state, archive: withEntry(state.archive, item) });
  return true;
}

// used by the recycle bin when a new year was started by mistake
// removes the open year and reopens the one before it
// returns null if there is no earlier year
export function removeOpenYear() {
  const earlier = state.archive.filter((a) => a.year !== state.current);
  if (!earlier.length) return null;
  const out = { year: state.current, reopened: earlier[0].year, savedEntry: state.archive.find((a) => a.year === state.current) || null };
  emit({ current: out.reopened, archive: state.archive.filter((a) => a.year !== state.current) });
  return out;
}
// open the school year again
export function restoreOpenYear({ year, reopened, savedEntry }) {
  if (state.current !== reopened || state.archive.some((a) => a.year === year)) return false;
  emit({ current: year, archive: savedEntry ? withEntry(state.archive, savedEntry) : state.archive });
  return true;
}