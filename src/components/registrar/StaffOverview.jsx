import React, { useEffect } from "react";
import { Icon } from "../shared/Icons.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeaderRight } from "./StaffParts.jsx";
import StaffInsights from "./StaffInsights.jsx";
import StaffCancelled from "./StaffCancelled.jsx";
import StaffTrends from "./StaffTrends.jsx";
import StaffFeedback from "./StaffFeedback.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { useOverview, loadOverview } from "./overviewStore.js";
import { useStaffRequests } from "./staffStore.js";
import { useRequestOptions } from "./optionsStore.js";
import { delayOf } from "./delay.js";

const tileTone = { green: "bg-fg/[0.08] text-fg", gold: "bg-accent/15 text-accent", red: "bg-red-500/15 text-red-500" };

const greetingFor = (d) => (d.getHours() < 12 ? "Good morning" : d.getHours() < 18 ? "Good afternoon" : "Good evening");
const todayLabel = (d) => d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

export default function StaffOverview() {
  const { error, data } = useOverview();
  const ws = getWorkspace();
  const now = new Date();
  // delayed = still being worked on past the expected days (see delay.js)
  const requests = useStaffRequests();
  const { documents } = useRequestOptions();
  const delayedCount = requests.filter((r) => delayOf(r, documents, now)).length;

  // get fresh numbers when the page opens or the tab is back
  useEffect(() => {
    loadOverview();
    const onVisible = () => document.visibilityState === "visible" && loadOverview();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const n = (name) => data?.counts[name] ?? 0;
  const cancelled = requests.filter((r) => r.status === "Cancelled");
  // counts the cancelled requests in the recycle bins too, so it only goes down when a superadmin erases one
  // falls back to the list if the database does not give the number yet
  const cancelledCount = data?.cancelled_total ?? cancelled.length;

  const tiles = [
    { label: "Total requests", tab: "all", value: (data?.total_requests ?? 0) + cancelledCount, icon: "file", tone: "green" },
    { label: "Awaiting payment", tab: "awaiting", value: n("Awaiting payment"), icon: "card", tone: "gold" },
    { label: "Under review", tab: "review", value: n("Under review"), icon: "file", tone: "gold" },
    { label: "Processing", tab: "progress", value: n("Processing"), icon: "clock", tone: "green" },
    { label: "Ready for pick-up", tab: "ready", value: n("Ready for pick-up"), icon: "check", tone: "green" },
    { label: "Completed", tab: "completed", value: data?.completed_total ?? n("Completed"), icon: "checkcircle", tone: "green" },
    { label: "Delayed", tab: "delayed", value: delayedCount, icon: "clock", tone: "red" },
    { label: "Cancelled", tab: "cancelled", value: cancelledCount, icon: "cancel", tone: "green" },
  ];

  return (
    <DashboardShell active="Overview" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{todayLabel(now)}</p>
          <h1 className="mt-2 font-display text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            {greetingFor(now)},
            <span className="grad-text block">{ws.user.firstName}</span>
          </h1>
        </div>
        <StaffHeaderRight />
      </header>

      {error && (
        <p role="alert" className="glass mt-9 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-6 py-4 text-sm text-red-500">
          <span>{error}</span>
          <button type="button" onClick={loadOverview} className="border-b-2 border-accent font-semibold text-fg hover:text-accent">
            Try again
          </button>
        </p>
      )}
      {!data && !error && (
        <p role="status" className="glass mt-9 rounded-2xl px-6 py-8 text-center text-fg/65">
          Loading the overview…
        </p>
      )}

      {data && (
      <>
      <section
        aria-label="Request summary"
        className="glass mt-9 grid grid-cols-1 overflow-hidden rounded-[2rem] sm:grid-cols-2 xl:grid-cols-4"
      >
        {tiles.map((t, i) => (
          <a key={t.label} href={`${ws.base}-requests`} onClick={() => sessionStorage.setItem("docutrack:requests-tab", t.tab)} className={`p-7 transition hover:bg-fg/[0.04] ${i >= 4 ? "xl:border-t xl:border-fg/10" : ""} ${i % 4 !== 0 ? "xl:border-l xl:border-fg/10" : ""}`}>
            <div className="flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full ${tileTone[t.tone]}`}>
                <Icon name={t.icon} className="h-[18px] w-[18px]" />
              </span>
              <span className="text-sm text-fg/70">{t.label}</span>
            </div>
            <p className={`mt-5 font-display text-6xl font-medium tabular-nums ${t.tone === "red" && t.value > 0 ? "text-red-500" : ""}`}>{t.value}</p>
          </a>
        ))}
      </section>

      <StaffInsights overview={data} />
      <StaffCancelled cancelled={cancelled} />
      <StaffTrends />
      <StaffFeedback />
      </>
      )}
    </DashboardShell>
  );
}