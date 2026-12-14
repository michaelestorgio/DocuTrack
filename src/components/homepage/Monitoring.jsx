import React from "react";
import { statuses } from "../../data.js";

const tones = {
  white: "bg-fg text-ink",
  gold: "bg-gold-soft text-gold-deep",
  mist: "bg-emerald-50 text-forest",
  green: "bg-emerald-100 text-forest",
  red: "bg-rose-100 text-rose-800",
  cancelled: "bg-fg/15 text-fg",
};

// shown after the normal statuses
const homeStatuses = [
  // Completed goes right after Ready for pick-up
  ...statuses.flatMap((s) =>
    s.label === "Ready for pick-up"
      ? [s, { label: "Completed", tone: "white", text: "You claimed your document. This request is done." }]
      : [s]
  ),
  { label: "Cancelled", tone: "cancelled", text: "You cancelled this request. You can cancel only before the Registrar starts processing it." },
];

export default function Monitoring() {
  return (
    <section id="monitoring" className="band band-a grain relative isolate overflow-hidden py-24">
      <div className="glow pointer-events-none absolute left-1/4 top-[-120px] -z-10 h-[460px] w-[460px] rounded-full bg-forest-light/70 blur-[140px]" />
      <div className="glow pointer-events-none absolute bottom-[-140px] right-0 -z-10 h-[380px] w-[380px] rounded-full bg-blob1/15 blur-[140px]" />

      <div className="mx-auto grid grid-cols-1 max-w-page items-start gap-14 px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="eyebrow">Request monitoring</p>
          <h2 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Always know where your document is
          </h2>
          <p className="mt-6 max-w-md text-base leading-relaxed text-fg/70">
            Each request carries one status at a time. Staff update it as the document moves between desks, and
            the system records who changed it and when.
          </p>
          <a href="#sign-in" className="btn-primary mt-8">
            Open my dashboard
          </a>
        </div>

        <ul className="space-y-3">
          {homeStatuses.map((s) => (
            <li
              key={s.label}
              className="glass flex flex-col gap-3 rounded-3xl px-6 py-5 sm:flex-row sm:items-center sm:gap-6"
            >
              <span
                className={`inline-flex w-fit shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold sm:w-36 sm:justify-center ${tones[s.tone]}`}
              >
                {s.label}
              </span>
              <p className="text-sm leading-relaxed text-fg/80">{s.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}