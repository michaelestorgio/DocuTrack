import React from "react";
import { registrar, contactRows, checklist } from "../../data.js";

export default function RegistrarInfo() {
  return (
    <section id="registrar" className="relative isolate overflow-hidden py-24">
      <div className="glow pointer-events-none absolute left-1/2 top-0 -z-10 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-blob2/15 blur-[140px]" />

      <div className="mx-auto grid grid-cols-1 max-w-page gap-6 px-6 md:grid-cols-2">
        <div className="glass rounded-[2rem] p-9">
          <p className="eyebrow !text-[11px]">{registrar.eyebrow}</p>
          <h2 className="mt-4 font-display text-2xl font-semibold leading-snug sm:text-3xl">{registrar.title}</h2>
          <dl className="mt-6 space-y-2.5 text-sm text-fg/75">
            {contactRows.map(([label, value]) => (
              <div key={label}>
                <dt className="inline font-semibold text-fg">{label}: </dt>
                <dd className="inline break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-[2rem] border border-accent/30 bg-gradient-to-br from-accent/[0.14] to-blob2/[0.08] p-9 backdrop-blur-md">
          <p className="eyebrow !text-[11px]">{checklist.eyebrow}</p>
          <h2 className="mt-4 font-display text-2xl font-semibold leading-snug sm:text-3xl">{checklist.title}</h2>
          <ul className="mt-6 space-y-3 text-sm text-fg/80">
            {checklist.items.map((item) => (
              <li key={item} className="flex gap-3">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-gradient" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}