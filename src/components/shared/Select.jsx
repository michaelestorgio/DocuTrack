import React, { Children, useEffect, useId, useMemo, useRef, useState } from "react";

// custom dropdown that replaces the normal select
// same props and options as select
// long lists get a search box
// keyboard: arrows, Enter, Esc, Home, End
const SEARCH_FROM = 8;

const textOf = (node) => (Array.isArray(node) ? node.join("") : node == null ? "" : String(node));

export default function Select({ id, name, value, onChange, className = "", disabled = false, children, searchable, ...rest }) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const options = useMemo(
    () =>
      Children.toArray(children)
        .filter((c) => c && c.props)
        .map((c) => {
          const label = textOf(c.props.children);
          return { value: String(c.props.value ?? label), label, disabled: !!c.props.disabled };
        }),
    [children],
  );
  const hasSearch = searchable ?? options.length > SEARCH_FROM;
  const current = String(value ?? "");
  const selected = options.find((o) => o.value === current);

  // all typed words must match
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? options.filter((o) => words.every((w) => o.label.toLowerCase().includes(w))) : options;
  }, [options, query]);

  const openList = () => {
    if (open || disabled) return;
    // open upwards if more room above
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const below = window.innerHeight - r.bottom;
      setUp(below < 320 && r.top > below);
    }
    setQuery("");
    const at = options.findIndex((o) => o.value === current);
    setActive(at >= 0 ? at : 0);
    setOpen(true);
  };
  const close = (refocus = false) => {
    setOpen(false);
    setQuery("");
    if (refocus) btnRef.current?.focus();
  };
  const pick = (o) => {
    if (!o || o.disabled) return;
    onChange?.({ target: { name, value: o.value }, currentTarget: { name, value: o.value } });
    close(true);
  };

  useEffect(() => {
    if (open && hasSearch) searchRef.current?.focus();
  }, [open, hasSearch]);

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
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (shown.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : shown.length - 1)) % shown.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(0, shown.length - 1));
    } else if (e.key === "Enter" || (e.key === " " && !hasSearch)) {
      e.preventDefault(); // do not submit the form
      pick(shown[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // close the list only, not the dialog
      close(true);
    } else if (e.key === "Tab") {
      close();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        {...rest}
        id={id}
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={`${className} flex cursor-pointer items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className={`min-w-0 truncate ${current === "" ? "text-fg/60" : ""}`}>{selected ? selected.label : current}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 text-fg/70 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute left-0 z-30 w-full overflow-hidden rounded-2xl border border-fg/15 bg-ink text-fg shadow-2xl ${
            up ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          {hasSearch && (
            <div className="relative border-b border-fg/10 p-2">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg/50" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="9" cy="9" r="5.5" />
                <path d="m13.5 13.5 3.5 3.5" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                aria-label="Search the list"
                aria-controls={listId}
                autoComplete="off"
                spellCheck={false}
                value={query}
                placeholder="Search"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                className="w-full rounded-xl border border-fg/15 bg-fg/[0.04] py-2 pl-9 pr-3 text-sm text-fg outline-none placeholder:text-fg/45 focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
            </div>
          )}
          <ul id={listId} ref={listRef} role="listbox" className="max-h-60 overflow-y-auto p-1.5">
            {shown.length === 0 ? (
              <li role="presentation" className="px-4 py-3 text-sm text-fg/60">
                Nothing matches &ldquo;{query.trim()}&rdquo;. Try fewer words.
              </li>
            ) : (
              shown.map((o, i) => (
                <li
                  key={o.value || "blank"}
                  data-index={i}
                  role="option"
                  aria-selected={o.value === current}
                  aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()} // keep focus
                  onClick={() => pick(o)}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl px-4 py-2.5 text-sm leading-snug ${
                    i === active ? "bg-fg/10" : ""
                  } ${o.value === current ? "font-semibold" : ""} ${o.disabled ? "cursor-not-allowed opacity-40" : ""}`}
                >
                  <span className="min-w-0 break-words">{o.label}</span>
                  {o.value === current && (
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m4 10 4 4 8-8" />
                    </svg>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}