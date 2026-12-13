import React, { useEffect, useState } from "react";

// tick many items and act on them
// rows = filtered items, pageRows = items on this page
// keyOf = unique key, all = every item
// ticks stay when changing page or filter
export function useSelection(rows, pageRows, keyOf = (r) => r.id, all = rows) {
  const [picked, setPicked] = useState(() => new Set());

  const sig = all.map(keyOf).join("\u0001");
  useEffect(() => {
    const here = new Set(all.map(keyOf));
    setPicked((prev) => {
      const next = new Set([...prev].filter((k) => here.has(k)));
      return next.size === prev.size ? prev : next;
    });
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = all.filter((r) => picked.has(keyOf(r)));
  const shownKeys = new Set(rows.map(keyOf));
  const hidden = chosen.filter((r) => !shownKeys.has(keyOf(r))).length; // ticked but hidden by the filter
  const pageKeys = pageRows.map(keyOf);
  const pagePicked = pageKeys.filter((k) => picked.has(k)).length;
  const pageAll = pageKeys.length > 0 && pagePicked === pageKeys.length;

  return {
    has: (r) => picked.has(keyOf(r)),
    toggle: (r) =>
      setPicked((prev) => {
        const next = new Set(prev);
        const k = keyOf(r);
        next.has(k) ? next.delete(k) : next.add(k);
        return next;
      }),
    rows: chosen,
    count: chosen.length,
    hidden,
    clear: () => setPicked(new Set()),
    pageSize: pageKeys.length,
    pageAll,
    pageSome: pagePicked > 0 && !pageAll,
    togglePage: () =>
      setPicked((prev) => {
        const next = new Set(prev);
        pageKeys.forEach((k) => (pageAll ? next.delete(k) : next.add(k)));
        return next;
      }),
  };
}

export const checkboxClass = "h-4 w-4 shrink-0 cursor-pointer rounded accent-accent";
export const deleteSelectedClass = "rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50";

// checkbox for one row
export function RowCheck({ sel, item, label }) {
  return <input type="checkbox" aria-label={label} checked={sel.has(item)} onChange={() => sel.toggle(item)} className={checkboxClass} />;
}

// bar above the list with the buttons
export function SelectBar({ sel, noun = "items", children }) {
  if (sel.pageSize === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fg/70">
        <label className="flex cursor-pointer items-center gap-2 font-semibold text-fg/80">
          <input
            type="checkbox"
            checked={sel.pageAll}
            ref={(el) => el && (el.indeterminate = sel.pageSome)}
            onChange={sel.togglePage}
            className={checkboxClass}
          />
          Select all on this page
        </label>
        <span role="status">
          {sel.count > 0 ? (
            <>
              <span className="font-semibold tabular-nums text-fg">{sel.count}</span> selected
              {sel.hidden > 0 && <span className="text-fg/60"> ({sel.hidden} not shown by your search or filter)</span>}
              <button type="button" onClick={sel.clear} className="ml-2 font-semibold text-accent hover:underline">
                Clear
              </button>
            </>
          ) : (
            `Tick the boxes to pick ${noun}.`
          )}
        </span>
      </div>
      {sel.count > 0 && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}