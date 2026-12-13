import { useCallback, useState } from "react";

// keeps what the user typed after a refresh. Not for passwords.
const keyFor = (name) => `draft:${window.location.hash}:${name}`;

export const hasDraft = (name) => sessionStorage.getItem(keyFor(name)) !== null;

// returns [value, set, reset], reset forgets the draft
// omit = fields that are never saved
export function useDraft(name, initial, { omit = [] } = {}) {
  const [key] = useState(() => keyFor(name));
  const [value, setValue] = useState(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        return omit.length ? { ...initial, ...parsed } : parsed;
      }
    } catch {
      // ignore bad draft
    }
    return initial;
  });

  const set = useCallback((next) => {
    setValue((current) => {
      const updated = typeof next === "function" ? next(current) : next;
      try {
        const copy = omit.length ? Object.fromEntries(Object.entries(updated).filter(([k]) => !omit.includes(k))) : updated;
        sessionStorage.setItem(key, JSON.stringify(copy));
      } catch {
        // storage full or blocked, just don't remember
      }
      return updated;
    });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = (...next) => {
    sessionStorage.removeItem(key);
    setValue(next.length ? next[0] : initial);
  };
  return [value, set, reset];
}