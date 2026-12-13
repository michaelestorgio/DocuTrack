import { useCallback, useEffect, useRef, useState } from "react";
import { getPref, setPref, useSettingsLoaded } from "./settings.js";

// like useState but it survives a refresh
// each page has its own value
// { account: true } also saves to the account (settings.js)
// only for filters and tabs, not forms
export function useSavedState(name, initial, { account = false } = {}) {
  const [key] = useState(() => `${window.location.hash}:${name}`);
  const [value, setValue] = useState(() => (account ? getPref(key) : null) ?? sessionStorage.getItem(key) ?? initial);
  const loaded = useSettingsLoaded();
  const changed = useRef(false); // true once user picked something

  // account settings come late, use them unless user already chose
  useEffect(() => {
    if (!account || !loaded || changed.current) return;
    const saved = getPref(key);
    if (saved != null) setValue(saved);
  }, [account, loaded, key]);

  useEffect(() => {
    sessionStorage.setItem(key, value);
    if (account && changed.current) setPref(key, value);
  }, [key, value, account]);

  const set = useCallback((next) => {
    changed.current = true;
    setValue(next);
  }, []);
  return [value, set];
}