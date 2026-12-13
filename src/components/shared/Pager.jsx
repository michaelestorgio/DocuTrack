import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useRef, useState } from "react";

// show a long list one page at a time
// items = the filtered list, goes back to page 1 on resetKey
export function usePaged(items, resetKey = "", size = 4, name = "page") {
  // name keeps page numbers apart
  const [page, setPage] = useDraft(name, 1);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const lastKey = useRef(resetKey);
  useEffect(() => {
    if (lastKey.current === resetKey) return; // first draw, keep the restored page
    lastKey.current = resetKey;
    setPage(1);
  }, [resetKey]);
  const current = Math.min(page, pages);
  const from = (current - 1) * size;
  return { rows: items.slice(from, from + size), page: current, pages, setPage, total: items.length, from, size };
}

const btn =
  "rounded-full border border-fg/20 px-5 py-2 text-sm font-semibold transition hover:border-fg/45 disabled:cursor-not-allowed disabled:opacity-40";

export function Pager({ paged, label = "requests" }) {
  const { page, pages, setPage, total, from, size } = paged;
  if (pages <= 1) return null;
  return (
    <nav aria-label={`More ${label}`} className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-fg/65" role="status">
        Showing {from + 1}–{Math.min(from + size, total)} of {total} {label}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" className={btn} disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span className="whitespace-nowrap text-sm tabular-nums text-fg/65">
          Page {page} of {pages}
        </span>
        <button type="button" className={btn} disabled={page === pages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </nav>
  );
}