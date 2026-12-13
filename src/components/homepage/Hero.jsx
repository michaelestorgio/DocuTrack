import React from "react";
import { Icon } from "../shared/Icons.jsx";
import { sampleRequest, features } from "../../data.js";

function TimelineStep({ step, isLast }) {
  const done = step.state === "done";
  const current = step.state === "current";

  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!isLast && (
        <span
          className={`absolute left-[13px] top-7 h-[calc(100%-1.25rem)] w-px ${
            done ? "bg-leaf/60" : "bg-fg/15"
          }`}
        />
      )}
      <span
        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          done
            ? "bg-tile text-tilefg ring-1 ring-accent/30"
            : current
            ? "bg-accent/25 ring-1 ring-accent/60"
            : "border border-fg/25"
        }`}
      >
        {done && <Icon name="check" className="h-3.5 w-3.5" />}
        {current && <span className="h-3 w-3 rounded-full bg-accent shadow-[0_0_14px_3px_rgb(var(--accent)/0.55)]" />}
      </span>
      <div>
        <p className="text-sm font-semibold text-fg">{step.title}</p>
        <p className="text-xs text-fg/55">{step.note}</p>
      </div>
    </li>
  );
}

export default function Hero() {
  return (
    <section id="top" className="grain relative isolate overflow-hidden">
      {/* Glow blobs */}
      <div className="glow pointer-events-none absolute -left-40 top-0 -z-10 h-[520px] w-[520px] rounded-full bg-blob1/20 blur-[140px]" />
      <div className="glow pointer-events-none absolute right-[-120px] top-20 -z-10 h-[480px] w-[480px] rounded-full bg-blob2/20 blur-[150px]" />
      <div className="glow pointer-events-none absolute bottom-[-160px] left-1/3 -z-10 h-[380px] w-[380px] rounded-full bg-forest-light/60 blur-[130px]" />

      {/* Floating dots */}
      <span className="absolute right-[44%] top-24 -z-10 hidden h-4 w-4 rounded-full bg-brand-gradient md:block" />
      <span className="absolute right-12 top-[58%] -z-10 hidden h-10 w-10 rounded-full bg-brand-gradient opacity-90 md:block" />
      <span className="absolute left-[46%] bottom-24 -z-10 hidden h-7 w-7 rounded-full bg-blob1/70 md:block" />

      <div className="mx-auto grid grid-cols-1 max-w-page items-center gap-14 px-6 pb-16 pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:pt-28">
        <div>
          <span className="inline-flex rounded-full border border-fg/15 bg-fg/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-accent backdrop-blur">
            Registrar's Office · Online
          </span>

          <h1 className="mt-7 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            Request school documents.
            <span className="block grad-text">Follow every step.</span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-relaxed text-fg/70">
            File a request for your transcript, certificates and clearances from any device, then watch it move
            from review to release without lining up at the registrar's window.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <a href="#documents" className="btn-primary">
              Request a document
              <Icon name="arrow" className="h-4 w-4" />
            </a>
            <a href="#monitoring" className="btn-outline">
              Track a request
            </a>
          </div>
        </div>

        {/* Sample request card */}
        <div className="relative">
          <div className="glow absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br from-blob1/25 via-transparent to-blob2/20 blur-2xl" />
          <div className="glass rounded-[2rem] p-7 shadow-2xl shadow-fg/20">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow !text-[11px]">{sampleRequest.eyebrow}</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">{sampleRequest.title}</h2>
                <p className="mt-1.5 text-xs text-fg/50">{sampleRequest.meta}</p>
              </div>
              <span className="rounded-full bg-accent/15 px-3.5 py-1 text-xs font-medium text-accent">
                {sampleRequest.status}
              </span>
            </div>

            <ol className="mt-7">
              {sampleRequest.steps.map((step, i) => (
                <TimelineStep key={step.title} step={step} isLast={i === sampleRequest.steps.length - 1} />
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Feature strip */}
      <div className="mx-auto max-w-page px-6 pb-16">
        <div className="glass grid grid-cols-1 gap-6 rounded-[2rem] p-7 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.icon} className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-fg/[0.07] text-leaf">
                <Icon name={f.icon} className="h-5 w-5" />
              </span>
              <p className="text-sm leading-snug text-fg/80">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}