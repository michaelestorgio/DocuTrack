import React, { useEffect, useState } from "react";
import { Logo } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { navLinks } from "../../data.js";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  // close menu on Esc or when window gets wide
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const mq = window.matchMedia("(min-width: 768px)");
    const onSize = () => mq.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onSize);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onSize);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-fg/10 bg-ink/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-page items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <a href="#top" className="flex min-w-0 items-center gap-3">
          <Logo className="h-9 w-auto shrink-0 sm:h-10" />
          <span className="min-w-0 leading-tight">
            <span className="block font-display text-lg font-bold text-fg">DocuTrack</span>
            <span className="block truncate text-xs text-fg/55">College of St. Catherine · Quezon City</span>
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-6">
          <nav className="hidden items-center gap-6 md:flex lg:gap-8" aria-label="Main">
            {navLinks.map((link) => (
              <a key={link.label} href={link.href} className="text-sm text-fg/70 transition hover:text-fg">
                {link.label}
              </a>
            ))}
            <a
              href="#sign-in"
              className="rounded-full border border-fg/30 px-6 py-2.5 text-sm font-semibold text-fg transition hover:border-accent hover:text-accent"
            >
              Sign in
            </a>
          </nav>
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-fg/25 text-fg transition hover:border-fg/50 md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-fg/10 px-4 pb-6 pt-3 md:hidden">
          <nav aria-label="Main (menu)" className="flex flex-col">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-fg/10 py-3.5 text-base text-fg/80 transition hover:text-fg"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <a
            href="#sign-in"
            onClick={() => setOpen(false)}
            className="mt-5 flex justify-center rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-110"
          >
            Sign in
          </a>
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-sm text-fg/60">Theme</span>
            <ThemeToggle />
          </div>
        </div>
      )}
    </header>
  );
}