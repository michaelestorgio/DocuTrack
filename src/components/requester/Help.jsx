import React, { useEffect, useState } from "react";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { help, registrar, contactRows } from "../../data.js";
import { getProfile } from "../../lib/supabase.js";
import { profileView } from "./myRequestsStore.js";
import { useHelp, loadHelp } from "../registrar/helpStore.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";

export default function Help() {
  const [profile, setProfile] = useState(null);
  const user = profileView(profile);
  const { items: all, loading, error } = useHelp();
  const items = all.filter((h) => h.enabled);
  useEffect(() => {
    loadHelp();
    let live = true;
    getProfile().then((p) => live && setProfile(p));
    return () => {
      live = false;
    };
  }, []);
  return (
    <DashboardShell active="Help">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{help.eyebrow}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">{help.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <ProfileMenu user={user} />
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
          <h2 className="font-display text-3xl font-semibold">{help.faqTitle}</h2>
          {loading && <p className="mt-6 text-fg/65">Loading…</p>}
          {error && (
            <p role="alert" className="mt-6 text-red-500">
              {error}
            </p>
          )}
          {!loading && !error && items.length === 0 && (
            <p className="mt-6 text-fg/65">No questions yet. Please contact the Registrar’s Office.</p>
          )}
          <dl className="mt-6">
            {items.map((f) => (
              <div key={f.id} className="border-b border-fg/10 py-7 last:border-b-0 last:pb-0">
                <dt className="font-display text-xl font-semibold leading-snug">{f.question}</dt>
                <dd className="mt-3 whitespace-pre-line text-lg leading-relaxed text-fg/70">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <aside className="rounded-[2rem] border border-accent/20 bg-accent/15 p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">{registrar.eyebrow}</p>
          <h2 className="mt-5 font-display text-3xl font-semibold leading-tight">{registrar.title}</h2>
          <dl className="mt-6 space-y-4 text-lg">
            {contactRows.map(([label, value]) => (
              <div key={label}>
                <dt className="inline font-semibold">{label}: </dt>
                <dd className="inline break-words text-fg/80">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </DashboardShell>
  );
}