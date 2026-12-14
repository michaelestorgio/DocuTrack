import React, { useEffect, useRef, useState } from "react";
import { Icon, Logo } from "./Icons.jsx";
import { dashboard } from "../../data.js";
import { supabase } from "../../lib/supabase.js";
import { ASK_SIGN_OUT } from "./ProfileMenu.jsx";
import { signOutSuperadmin } from "../superadmin/session.js";
import { useNotifications, unreadCount } from "../requester/notificationsStore.js";
import { useNewRequestCount } from "../registrar/newRequestsStore.js";
import { useStaffUnread } from "../registrar/StaffMessageDialog.jsx";
import { useNeedsReply } from "./RequestChat.jsx";
import { useStaffRequests } from "../registrar/staffStore.js";
import { useRequestOptions } from "../registrar/optionsStore.js";
import { delayOf } from "../registrar/delay.js";

// count of unread notifications
function UnreadBadge() {
  const n = unreadCount(useNotifications().items);
  if (!n) return null;
  return (
    <span className="ml-auto min-w-[1.5rem] rounded-full bg-gold px-2 py-0.5 text-center text-xs font-bold text-black tabular-nums">
      <span className="sr-only">{n} unread </span>
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
    </span>
  );
}

// count of new requests
function NewRequestsBadge({ active }) {
  const n = useNewRequestCount();
  if (!n) return null;
  return (
    <span
      className={`ml-auto min-w-[1.5rem] rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
        active ? "bg-black/80 text-white" : "bg-gold text-black"
      }`}
    >
      <span className="sr-only">{n} new {n === 1 ? "request" : "requests"} </span>
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
    </span>
  );
}

// exclamation point when at least one request is delayed
function DelayedMark() {
  const requests = useStaffRequests();
  const { documents } = useRequestOptions();
  const now = new Date();
  const n = requests.filter((r) => delayOf(r, documents, now)).length;
  if (!n) return null;
  const label = `${n} delayed ${n === 1 ? "request" : "requests"}`;
  return (
    <span title={label} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
      <span className="sr-only">{label} </span>
      <span aria-hidden="true">!</span>
    </span>
  );
}

// unread staff messages count
function MessagesBadge({ active }) {
  const [unread] = useStaffUnread();
  const needsReply = useNeedsReply();
  const n = [...unread.values()].reduce((a, b) => a + b, 0) + needsReply.size;
  if (!n) return null;
  return (
    <span
      className={`ml-auto min-w-[1.5rem] rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
        active ? "bg-black/80 text-white" : "bg-gold text-black"
      }`}
    >
      <span className="sr-only">{n} to read or answer </span>
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
    </span>
  );
}

// confirm before leaving
function SignOutDialog({ onClose }) {
  const cancelRef = useRef(null);
  const signOut = async () => {
    signOutSuperadmin();
    await supabase?.rpc("staff_heartbeat", { p_leaving: true }); // show as offline right away
    await supabase?.auth.signOut({ scope: "local" });
    window.location.hash = "#sign-in";
  };

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        aria-describedby="signout-text"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-fg/15 bg-ink p-6 text-fg shadow-2xl sm:p-8"
      >
        <h2 id="signout-title" className="font-display text-2xl font-semibold">
          Sign out of DocuTrack?
        </h2>
        <p id="signout-text" className="mt-3 leading-relaxed text-fg/70">
          You will need to sign in again to continue.
        </p>
        <div className="mt-8 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            className="rounded-full border border-fg/25 px-6 py-3 text-sm font-semibold transition hover:border-fg/50"
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={signOut}
            className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

// sidebar and main area for all pages
export function DashboardShell({ active, children, nav = dashboard.nav, office = dashboard.office, navLabel = "Dashboard" }) {
  const [confirmOut, setConfirmOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // close the menu after navigating or on Esc
  useEffect(() => setMenuOpen(false), [active]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    const mq = window.matchMedia("(min-width: 1024px)");
    const onSize = () => mq.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onSize);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onSize);
    };
  }, [menuOpen]);

  // tell the server staff is online
  const isStaffPage = nav !== dashboard.nav;
  useEffect(() => {
    if (!isStaffPage || !supabase) return undefined;
    const beat = () => supabase.rpc("staff_heartbeat").then(() => {}); // only sent once awaited
    beat();
    const timer = setInterval(beat, 30 * 1000);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [isStaffPage]);

  // show the sign out confirmation
  useEffect(() => {
    const ask = () => setConfirmOut(true);
    window.addEventListener(ASK_SIGN_OUT, ask);
    return () => window.removeEventListener(ASK_SIGN_OUT, ask);
  }, []);

  return (
    <div className="min-h-screen bg-ink text-fg lg:grid lg:grid-cols-[270px_1fr]">
      {/* Sidebar */}
      <aside className="band band-a grain sticky top-0 z-40 isolate flex flex-col gap-3 overflow-hidden border-b border-fg/10 px-4 py-3 lg:h-screen lg:gap-6 lg:border-b-0 lg:border-r lg:py-6">
        <div className="glow pointer-events-none absolute -left-24 bottom-10 -z-10 h-[300px] w-[300px] rounded-full bg-blob1/25 blur-[110px]" />

        <div className="flex items-center justify-between gap-3 px-2 lg:justify-start">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            <Logo className="h-9 w-auto shrink-0 lg:h-10" />
            <span className="font-display text-xl font-bold text-fg">DocuTrack</span>
          </a>
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-fg/25 text-fg transition hover:border-fg/50 lg:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="dashboard-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>

        <nav id="dashboard-menu" aria-label={navLabel} className={`${menuOpen ? "flex" : "hidden"} max-h-[calc(100dvh-5rem)] flex-col gap-2 overflow-y-auto pb-2 lg:flex lg:max-h-none lg:overflow-visible lg:pb-0`}>
          {nav.map((item) => (
            <a
              key={item.label}
              href={item.href}
              aria-current={item.label === active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-full px-4 py-3 text-sm sm:px-5 font-semibold transition ${
                item.label === active
                  ? "bg-brand-gradient text-onbrand shadow-lg shadow-accent/25"
                  : "text-fg/85 hover:bg-fg/10 hover:text-fg"
              }`}
            >
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
              {item.label === "Notifications" && <UnreadBadge />}
              {item.label === "Requests" && (
                <span className="ml-auto flex items-center gap-2">
                  <NewRequestsBadge active={item.label === active} />
                  <DelayedMark />
                </span>
              )}
              {item.label === "Messages" && <MessagesBadge active={item.label === active} />}
            </a>
          ))}
          <button
            type="button"
            onClick={() => setConfirmOut(true)}
            className="mt-2 rounded-full border border-fg/25 px-5 py-3 text-sm font-semibold text-accent transition hover:border-accent lg:hidden"
          >
            Sign out
          </button>
        </nav>

        <div className="glass mt-auto hidden rounded-[1.75rem] p-5 lg:block">
          <p className="text-sm leading-relaxed text-fg/70">
            {office[0]}
            <br />
            {office[1]}
            <br />
            {office[2]}
          </p>
          <button
            type="button"
            onClick={() => setConfirmOut(true)}
            className="mt-5 inline-block text-sm font-semibold text-accent hover:underline"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="grain relative isolate min-w-0 overflow-hidden px-4 py-6 min-[420px]:px-6 min-[420px]:py-8 sm:px-10">
        {/* Glow blobs */}
        <div className="glow pointer-events-none absolute -left-32 -top-32 -z-10 h-[520px] w-[520px] rounded-full bg-blob1/25 blur-[140px]" />
        <div className="glow pointer-events-none absolute right-[-140px] top-[28%] -z-10 h-[480px] w-[480px] rounded-full bg-blob2/25 blur-[150px]" />
        <div className="glow pointer-events-none absolute bottom-[-160px] left-1/3 -z-10 h-[380px] w-[380px] rounded-full bg-blob1/15 blur-[130px]" />

        {children}
      </main>
      {confirmOut && <SignOutDialog onClose={() => setConfirmOut(false)} />}
    </div>
  );
}