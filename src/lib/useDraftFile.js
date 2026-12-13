import { useCallback, useEffect, useState } from "react";

// keeps a chosen file after a refresh
// file goes in IndexedDB, small marker in sessionStorage
const DB = "docutrack-drafts";
const STORE = "files";
const keyFor = (name) => `draft:${window.location.hash}:${name}:file`;

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// called by sign-in page so next person can't see old file
export function clearDraftFiles() {
  try {
    run("readwrite", (s) => s.clear()).catch(() => {});
  } catch {
    // nothing to clear
  }
}

// returns [file, set, reset], problems never break the page
export function useDraftFile(name) {
  const [key] = useState(() => keyFor(name));
  const [file, setFileState] = useState(null);

  useEffect(() => {
    let live = true;
    if (sessionStorage.getItem(key) === null) return;
    run("readonly", (s) => s.get(key))
      .then((saved) => live && saved instanceof Blob && setFileState(saved))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);

  const set = useCallback(
    (next) => {
      setFileState(next);
      try {
        if (next) {
          run("readwrite", (s) => s.put(next, key))
            .then(() => sessionStorage.setItem(key, "1"))
            .catch(() => {});
        } else {
          sessionStorage.removeItem(key);
          run("readwrite", (s) => s.delete(key)).catch(() => {});
        }
      } catch {
        // not remembered
      }
    },
    [key]
  );

  return [file, set, () => set(null)];
}