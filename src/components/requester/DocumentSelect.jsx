import React, { useEffect, useId, useMemo, useRef, useState } from "react";

// dropdown with a search box
// keyboard: arrows, Enter, Esc, Home, End
// options = list of titles, value = chosen title
export default function DocumentSelect({ options, value, onChange, label = "Document", placeholder = "Search or choose a document", invalid = false, compact = false, emptyText }) {
  // compact = small pill for filter bars
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // all typed words must match
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? options.filter((o) => words.every((w) => o.title.toLowerCase().includes(w))) : options;
  }, [options, query]);

  const openList = () => {
    if (open) return;
    setQuery("");
    const at = options.findIndex((o) => o.title === value);
    setActive(at >= 0 ? at : 0);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (title) => {
    onChange(title);
    close();
    inputRef.current?.focus();
  };

  // close on outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrapRef.current?.contains(e.target) && close();
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // keep highlighted row in view
  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, shown]);

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      if (!shown.length) return;
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length);
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setActive(Math.max(0, shown.length - 1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault(); // do not submit the form
      if (shown[active]) pick(shown[active].title);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      close();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <label htmlFor={`${uid}-input`} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-fg/50 ${compact ? "left-4 h-4 w-4" : "left-5 h-5 w-5"}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="9" cy="9" r="5.5" />
          <path d="m13.5 13.5 3.5 3.5" />
        </svg>
        <input
          id={`${uid}-input`}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${uid}-opt-${active}` : undefined}
          aria-invalid={invalid ? "true" : undefined}
          autoComplete="off"
          spellCheck={false}
          value={open ? query : value}
          placeholder={placeholder}
          onFocus={openList}
          onClick={openList}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className={
            compact
              ? "w-full truncate rounded-full border border-fg/20 bg-transparent py-2 pl-10 pr-10 text-sm font-semibold text-fg outline-none transition placeholder:font-semibold placeholder:text-fg/80 hover:border-fg/50 focus:border-accent focus:ring-2 focus:ring-accent/30"
              : `w-full truncate rounded-2xl border bg-fg/[0.04] py-3.5 pl-12 pr-14 text-base text-fg outline-none transition placeholder:text-fg/45 focus:border-accent focus:ring-2 focus:ring-accent/30 ${
                  invalid ? "border-red-500" : "border-fg/20"
                }`
          }
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={open ? "Close the list" : "Show all documents"}
          onClick={() => (open ? close() : (openList(), inputRef.current?.focus()))}
          className={`absolute top-1/2 grid -translate-y-1/2 place-items-center text-fg/70 transition hover:bg-fg/10 ${compact ? "right-1.5 h-7 w-7 rounded-full" : "right-2 h-10 w-10 rounded-xl"}`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 8 5 5 5-5" />
          </svg>
        </button>
      </div>

      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label={label}
          className={`absolute z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-fg/15 bg-ink p-1.5 text-fg shadow-2xl ${compact ? "right-0 w-[min(26rem,calc(100vw-3rem))]" : "w-full"}`}
        >
          {shown.length === 0 ? (
            <li role="presentation" className="px-4 py-3 text-sm text-fg/60">
              {emptyText ?? <>No document matches &ldquo;{query.trim()}&rdquo;. Try fewer words, or choose &ldquo;Other Special Requests&rdquo;.</>}
            </li>
          ) : (
            shown.map((o, i) => (
              <li
                key={o.title}
                id={`${uid}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={o.title === value}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()} // keep focus
                onClick={() => pick(o.title)}
                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl px-4 py-2.5 text-sm leading-snug ${
                  i === active ? "bg-fg/10" : ""
                } ${o.title === value ? "font-semibold" : ""}`}
              >
                <span className="min-w-0 break-words">{o.title}</span>
                {o.title === value && (
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4 10 4 4 8-8" />
                  </svg>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}