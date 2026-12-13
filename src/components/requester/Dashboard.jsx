import React from "react";
import { Icon } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { statusFlow, staffStatuses } from "../../data.js";
import { useMyRequests, summarize, latestActive, profileView } from "./myRequestsStore.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";
import { useRequestOptions } from "../registrar/optionsStore.js";
import { delayOf } from "../registrar/delay.js";

const tileTone = {
  green: "bg-fg/[0.08] text-fg",
  gold: "bg-accent/15 text-accent",
  red: "bg-red-500/15 text-red-500",
};

const segmentTone = {
  done: "bg-leaf",
  current: "bg-gold shadow-[0_0_16px_2px_rgba(224,176,60,0.55)]",
  todo: "bg-fg/15",
};

// rotating round badge
function RoundBadge() {
  return (
    <div className="relative hidden h-28 w-28 text-fg/70 xl:block" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="h-full w-full animate-[spin_28s_linear_infinite] motion-reduce:animate-none">
        <defs>
          <path id="badge-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="currentColor" fontSize="9.5" fontWeight="600" textLength="272" lengthAdjust="spacing">
          <textPath href="#badge-circle">DOCUTRACK · REGISTRAR · ONLINE · </textPath>
        </text>
      </svg>
      <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-gradient" />
    </div>
  );
}

const STEP_TITLES = ["Submitted", "Reviewed", "Payment", "Processing", "Ready for pick-up"];
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

function buildLatest(req) {
  const stage = staffStatuses[req.status]?.stage ?? 0;
  const filed = new Date(req.filedAt).toLocaleString("en-US", { month: "short", day: "2-digit", hour: "numeric", minute: "2-digit" });
  return {
    eyebrow: "Latest active request",
    title: `${req.doc} \u00b7 ${req.copies} ${req.copies === 1 ? "copy" : "copies"}`,
    meta: req.ref,
    status: req.status,
    steps: STEP_TITLES.map((title, i) => ({
      title,
      state: i < stage ? "done" : i === stage ? "current" : "todo",
      note: i === 0 ? filed : i < stage ? "Done" : i === stage ? "Current step" : "Waiting",
    })),
    update: req.status === "Action needed" && req.correction ? req.correction : statusFlow[req.status]?.note || "Your request is being handled.",
  };
}

export default function Dashboard() {
  const { status, rows, error, profile } = useMyRequests();
  const user = profileView(profile);
  const counts = summarize(rows);
  // delayed = past expected days
  const { documents } = useRequestOptions();
  const delayed = rows.filter((r) => delayOf(r, documents));
  const count = (status) => rows.filter((r) => r.status === status).length;
  // same tiles as the registrar, open My requests
  const stats = [
    { label: "Total requests", tab: "all", value: rows.length, icon: "file", tone: "green" },
    { label: "Awaiting payment", tab: "awaiting", value: count("Awaiting payment"), icon: "card", tone: "gold" },
    { label: "Under review", tab: "review", value: count("Under review"), icon: "file", tone: "gold" },
    { label: "Processing", tab: "processing", value: count("Processing"), icon: "clock", tone: "green" },
    { label: "Ready for pick-up", tab: "ready", value: counts.ready, icon: "check", tone: "green" },
    { label: "Completed", tab: "completed", value: counts.completed, icon: "checkcircle", tone: "green" },
    { label: "Delayed", tab: "delayed", value: delayed.length, icon: "clock", tone: "red" },
    { label: "Cancelled", tab: "cancelled", value: count("Cancelled"), icon: "cancel", tone: "green" },
  ];
  const active = latestActive(rows);
  const latest = active && buildLatest(active);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <DashboardShell active="Dashboard">
        <header className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-sm text-fg/65">{today}</p>
            <h1 className="mt-2 font-display text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
              {greeting()},
              <span className="grad-text block">{user.firstName}</span>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <ThemeToggle />
            <ProfileMenu user={user} />
          </div>
        </header>

        {/* Stats bar */}
        <section
          aria-label="Request summary"
          className="glass mt-9 grid grid-cols-1 overflow-hidden rounded-[2rem] sm:grid-cols-2 xl:grid-cols-4"
        >
          {stats.map((s, i) => (
            <a
              key={s.label}
              href="#my-requests"
              onClick={() => sessionStorage.setItem("docutrack:requests-tab", s.tab)}
              className={`p-7 transition hover:bg-fg/[0.04] ${i >= 4 ? "xl:border-t xl:border-fg/10" : ""} ${i % 4 !== 0 ? "xl:border-l xl:border-fg/10" : ""}`}
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tileTone[s.tone]}`}>
                  <Icon name={s.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="text-sm text-fg/70">{s.label}</span>
              </div>
              <p className={`mt-5 font-display text-6xl font-medium tabular-nums ${s.tone === "red" && s.value > 0 ? "text-red-500" : ""}`}>
                {status === "ready" ? s.value : "\u2013"}
              </p>
            </a>
          ))}
        </section>

        {status === "error" && (
          <p className="mt-8 rounded-2xl bg-fg/[0.05] px-6 py-4 text-sm text-fg/80" role="alert">
            Could not load your requests. {error}
          </p>
        )}
        {status === "loading" && (
          <p className="mt-8 text-sm text-fg/65" role="status">Loading your requests...</p>
        )}
        {status === "ready" && !latest && (
          <section className="glass mt-8 rounded-[2rem] p-8 text-center">
            <h2 className="font-display text-2xl font-medium">
              {rows.length ? "No active requests" : "You have not filed a request yet"}
            </h2>
            <p className="mt-2 text-sm text-fg/65">Start a new request any time. We will show its progress here.</p>
            <a href="#new-request" className="btn-primary mt-6 inline-flex">New request</a>
          </section>
        )}
        {latest && (
          <div className="relative mt-8">
            <div className="glow absolute -inset-4 -z-10 rounded-[3rem] bg-gradient-to-br from-blob1/25 via-transparent to-blob2/20 blur-2xl" />
            <section className="glass rounded-[2rem] p-6 shadow-2xl shadow-black/20 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="eyebrow !text-[11px]">{latest.eyebrow}</p>
                  <h2 className="mt-2 font-display text-2xl font-medium sm:text-4xl">{latest.title}</h2>
                  <p className="mt-2 text-sm text-fg/65">{latest.meta}</p>
                </div>
                <span className="rounded-full bg-accent/15 px-4 py-1.5 text-sm font-medium text-accent">
                  {latest.status}
                </span>
              </div>

              <ol className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-5 sm:gap-4">
                {latest.steps.map((step) => (
                  <li key={step.title}>
                    <div className={`h-2.5 rounded-full ${segmentTone[step.state]}`} />
                    <p className="mt-3 text-sm font-semibold">{step.title}</p>
                    <p className="mt-1 text-xs text-fg/55">{step.note}</p>
                  </li>
                ))}
              </ol>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-full bg-fg/[0.05] px-7 py-4">
                <p className="text-sm text-fg/80">{latest.update}</p>
                <a href="#my-requests" className="inline-flex items-center gap-2 text-sm font-semibold text-fg">
                  See all requests
                  <Icon name="arrow" className="h-4 w-4" />
                </a>
              </div>
            </section>
          </div>
        )}

        <div className="mt-10 flex justify-end xl:mt-6">
          <RoundBadge />
        </div>
    </DashboardShell>
  );
}