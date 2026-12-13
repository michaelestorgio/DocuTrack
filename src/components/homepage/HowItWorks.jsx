import React from "react";
import { steps } from "../../data.js";

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="relative isolate overflow-hidden bg-panel py-24">
      <div className="glow pointer-events-none absolute left-[-140px] top-0 -z-10 h-[360px] w-[360px] rounded-full bg-blob1/10 blur-[130px]" />

      <div className="mx-auto max-w-page px-6">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
          From request to
          <br />
          release in four steps
        </h2>

        <ol className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => {
            const last = i === steps.length - 1;
            return (
              <li
                key={step.title}
                className={`rounded-[1.75rem] border p-7 ${
                  last ? "border-accent/40 bg-accent/[0.07]" : "border-fg/10 bg-fg/[0.03]"
                }`}
              >
                <span
                  className={`font-display text-5xl font-semibold ${
                    last ? "grad-text" : "text-accent/80"
                  }`}
                >
                  {i + 1}
                </span>
                <h3 className="mt-6 text-lg font-semibold">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-fg/60">{step.text}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}