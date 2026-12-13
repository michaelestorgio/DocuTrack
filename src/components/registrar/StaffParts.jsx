import React from "react";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { staffStatuses } from "../../data.js";
import { restoreEntry } from "./recycleStore.js";
import { daysWord } from "./delay.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";

export const badgeTone = {
  gold: "bg-accent/15 text-accent",
  green: "bg-leaf/20 text-fg",
  neutral: "bg-fg/10 text-fg/70",
  red: "bg-red-500/15 text-red-500",
};

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${badgeTone[staffStatuses[status].tone]}`}
    >
      {status}
    </span>
  );
}

// red badge for a request past its expected processing time
export function DelayedBadge({ info }) {
  if (!info) return null;
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <span className="inline-block whitespace-nowrap rounded-full bg-red-500/15 px-4 py-1.5 text-sm font-semibold text-red-500">Delayed</span>
      <span className="text-xs text-fg/60">
        {daysWord(info.late)} late (expected {daysWord(info.allowed)})
      </span>
    </span>
  );
}

export function StaffHeaderRight({ children }) {
  const { user } = getWorkspace();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <ThemeToggle />
      {/* small screens: search drops below the profile. lg and up: left of it */}
      {children && <div className="order-last w-full lg:order-none lg:w-auto">{children}</div>}
      <ProfileMenu user={user} />
    </div>
  );
}

export function StaffHeader({ eyebrow, title, children }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-5">
      <div>
        <p className="text-sm text-fg/65">{eyebrow}</p>
        <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">{title}</h1>
      </div>
      <StaffHeaderRight>{children}</StaffHeaderRight>
    </header>
  );
}

export const copiesLabel = (n) => `${n} ${n === 1 ? "copy" : "copies"}`;

// shown after something goes to the recycle bin. has Undo if there is an id
export function UndoNotice({ notice, setNotice }) {
  if (!notice) return null;
  const ids = notice.ids || (notice.id ? [notice.id] : []);
  const undo = () => {
    const results = ids.map(restoreEntry);
    const done = results.filter((r) => r.ok);
    const failed = results.find((r) => !r.ok);
    setNotice({
      text:
        ids.length === 1
          ? done.length ? `Restored ${done[0].entry.title}.` : failed.reason
          : `Restored ${done.length} of ${ids.length} items.${failed ? ` ${failed.reason}` : ""}`,
    });
  };
  return (
    <div role="status" aria-live="polite" className="glass mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-sm">
      <span className="min-w-0 break-words">{notice.text}</span>
      <span className="flex items-center gap-4">
        {ids.length > 0 && (
          <button type="button" onClick={undo} className="border-b-2 border-accent font-semibold hover:text-accent">
            Undo
          </button>
        )}
        {!getWorkspace().isSuper && (
          <a href="#staff-recycle" className="font-semibold text-accent hover:underline">
            Open recycle bin
          </a>
        )}
        <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="text-fg/60 hover:text-fg">
          ✕
        </button>
      </span>
    </div>
  );
}