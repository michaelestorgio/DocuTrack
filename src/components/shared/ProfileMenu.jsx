import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";

// tells DashboardShell to show sign out question
export const ASK_SIGN_OUT = "docutrack-ask-sign-out";

// profile button at the top right
// opens a menu with Settings and Sign out
export default function ProfileMenu({ user }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  // close on outside click or Esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // focus the menu when it opens
  useEffect(() => {
    if (open) wrapRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);
  const onMenuKey = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...wrapRef.current.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  };

  const item =
    "flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition hover:bg-fg/10 focus:bg-fg/10 focus:outline-none";

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user.name ? `My profile, ${user.name}` : "My profile"}
        className="glass flex items-center gap-3 rounded-full py-2 pl-2 pr-5 text-left transition hover:border-fg/40"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tile text-sm font-bold text-tilefg ring-1 ring-accent/40">
          {user.initials}
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold">{user.name}</span>
          <span className="block text-xs text-fg/60">{user.roleLabel}</span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`h-4 w-4 shrink-0 text-fg/70 transition ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Profile menu"
          onKeyDown={onMenuKey}
          className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-fg/15 bg-ink p-2 text-fg shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              window.location.hash = "#settings";
            }}
            className={item}
          >
            <Icon name="shield" className="h-4 w-4" />
            Settings
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new Event(ASK_SIGN_OUT));
            }}
            className={item}
          >
            <Icon name="user" className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}