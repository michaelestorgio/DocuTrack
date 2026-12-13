import React, { useEffect, useState } from "react";
import { Icon } from "../shared/Icons.jsx";
import { documents as fallbackDocuments } from "../../data.js";
import { supabase } from "../../lib/supabase.js";

// pick an icon from the title, else plain file icon
const iconFor = (title) => {
  const t = title.toLowerCase();
  return /transcript/.test(t) ? "transcript"
    : /good moral|moral/.test(t) ? "shield"
    : /grade/.test(t) ? "chart"
    : /dismissal|transfer/.test(t) ? "exit"
    : /diploma|graduat/.test(t) ? "award"
    : "file";
};

// group versions of the same document
// "Transcript of Records - ..." becomes "Transcript of Records"
const familyOf = (title) =>
  title
    .split(/\s+-\s+/)[0]
    .replace(/\s*\(.*$/, "")
    .replace(/\s+for\s+(Australia|Japan)$/i, "")
    .trim() || title;

const TOP = 6;

// not in the first six: the CAV documents
const NOT_IN_TOP = /^CAV-/i;

// most asked documents go first when requests are tied
const USUALLY_ASKED = [
  /^transcript of records/i,
  /enrollment|attendance/i,
  /^certification of graduation/i,
  /general weighted average|g\.w\.a/i,
  /^informative copy of grades/i,
  /^certified true copy of/i,
];
const usualRank = (title) => {
  const i = USUALLY_ASKED.findIndex((re) => re.test(title));
  return i < 0 ? USUALLY_ASKED.length : i;
};

// turn the rows into cards, first six are the most requested
function toCards(rows) {
  const ranked = [...rows].sort(
    (a, b) => (Number(b.requests) || 0) - (Number(a.requests) || 0) || usualRank(a.title) - usualRank(b.title) || a.position - b.position
  );
  const kinds = new Set();
  const top = [];
  for (const r of ranked) {
    if (NOT_IN_TOP.test(r.title)) continue;
    const kind = familyOf(r.title);
    if (kinds.has(kind)) continue;
    kinds.add(kind);
    top.push(r);
    if (top.length === TOP) break;
  }
  const picked = new Set(top.map((r) => r.title));
  const rest = rows.filter((r) => !picked.has(r.title)).sort((a, b) => a.position - b.position);
  return [...top, ...rest].map((r) => ({ key: r.title, icon: iconFor(r.title), title: r.title, text: r.text || "" }));
}

// load the list from the database, use sample list if it fails
function usePopularDocuments() {
  const [state, setState] = useState({ status: "loading", cards: [] });
  useEffect(() => {
    let live = true;
    (async () => {
      if (!supabase) return live && setState({ status: "error", cards: [] });
      const { data, error } = await supabase.rpc("popular_documents");
      if (!live) return;
      setState(error ? { status: "error", cards: [] } : { status: "ready", cards: toCards(data ?? []) });
    })();
    return () => {
      live = false;
    };
  }, []);
  return state;
}

// row sizes for wide screens so the last row is never one card
const rowSizes = (n, max = 3) => {
  const rows = Math.ceil(n / max);
  const base = Math.floor(n / rows);
  const extra = n % rows;
  return Array.from({ length: rows }, (_, i) => base + (i < extra ? 1 : 0));
};

// how many cards per page
const sizeNow = () =>
  typeof window === "undefined" ? 6 : window.matchMedia("(min-width: 1024px)").matches ? 6 : window.matchMedia("(min-width: 768px)").matches ? 4 : 3;

function usePageSize() {
  const [size, setSize] = useState(sizeNow);
  useEffect(() => {
    const queries = [1024, 768].map((w) => window.matchMedia(`(min-width: ${w}px)`));
    const on = () => setSize(sizeNow());
    queries.forEach((m) => m.addEventListener("change", on));
    return () => queries.forEach((m) => m.removeEventListener("change", on));
  }, []);
  return size;
}

const cardWidth = "w-full md:w-[calc(50%-0.75rem)] lg:w-[calc((100%-3rem)/3)]";

export default function Documents() {
  const { status, cards } = usePopularDocuments();
  const loading = status === "loading";
  const documents = status === "ready" ? cards : status === "error" ? fallbackDocuments.map((d) => ({ ...d, key: d.title })) : [];

  // show only one page of cards at a time
  const size = usePageSize();
  const pages = Math.max(1, Math.ceil(documents.length / size));
  const [wanted, setPage] = useState(0);
  const page = Math.min(wanted, pages - 1);
  const shown = documents.slice(page * size, page * size + size);
  const from = page * size + 1;
  const to = page * size + shown.length;

  // where a new row starts on wide screens
  const breaks = new Set();
  rowSizes(shown.length).reduce((end, size, r, all) => {
    if (r < all.length - 1) breaks.add(end + size - 1);
    return end + size;
  }, 0);

  return (
    <section id="documents" className="relative isolate overflow-hidden py-24">
      <div className="glow pointer-events-none absolute right-[-160px] top-10 -z-10 h-[420px] w-[420px] rounded-full bg-blob2/15 blur-[140px]" />

      <div className="mx-auto max-w-page px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Documents you can request</p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">
              Pick the document.
              <br />
              We handle the routing.
            </h2>
          </div>
        </div>

        {/* Flex so each row is centered, line breaks only on wide screens */}
        <style>{`@keyframes docsIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:no-preference){.docs-page{animation:docsIn .35s ease both}}`}</style>
        <div key={page} className="docs-page -mb-6 mt-14 flex flex-wrap justify-center gap-x-6">
          {loading &&
            [0, 1, 2].map((i) => (
              <div key={i} aria-hidden="true" className={`${cardWidth} glass mb-6 h-48 animate-pulse rounded-[1.75rem] motion-reduce:animate-none`} />
            ))}
          {shown.map((doc, i) => (
            <React.Fragment key={doc.key}>
              <article
                className={`${cardWidth} glass group mb-6 rounded-[1.75rem] p-7 transition duration-300 hover:-translate-y-1 hover:border-accent/40 hover:bg-fg/[0.07]`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tile text-tilefg ring-1 ring-accent/30 shadow-lg shadow-fg/10">
                  <Icon name={doc.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-6 font-display text-xl font-semibold">{doc.title}</h3>
                {doc.text && <p className="mt-3 text-sm leading-relaxed text-fg/60">{doc.text}</p>}
              </article>
              {breaks.has(i) && <div aria-hidden="true" className="hidden h-0 basis-full lg:block" />}
            </React.Fragment>
          ))}
        </div>

        {pages > 1 && (
          <nav aria-label="More documents" className="mt-12 flex items-center justify-center gap-x-3 sm:gap-x-6">
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              disabled={page === 0}
              aria-label="Previous documents"
              className="group flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-fg/20 transition hover:border-accent/60 hover:bg-fg/[0.07] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-fg/20 disabled:hover:bg-transparent"
            >
              <Icon name="arrow" className="h-4 w-4 rotate-180 transition group-enabled:group-hover:-translate-x-0.5" />
            </button>

            <div className="flex min-w-0 flex-col items-center gap-3 text-center">
              {pages <= 8 ? (
                <div className="flex items-center gap-2">
                  {Array.from({ length: pages }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPage(i)}
                      aria-label={`Documents page ${i + 1} of ${pages}`}
                      aria-current={i === page ? "true" : undefined}
                      className={`h-2 rounded-full transition-all duration-300 ${i === page ? "w-8 bg-brand-gradient" : "w-2 bg-fg/25 hover:bg-fg/50"}`}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm font-semibold tabular-nums">
                  Page {page + 1} of {pages}
                </p>
              )}
              <p className="text-sm tabular-nums text-fg/60" role="status" aria-live="polite">
                Showing {from}&ndash;{to} of {documents.length} documents
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={page === pages - 1}
              aria-label="Next documents"
              className="group flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-fg/20 transition hover:border-accent/60 hover:bg-fg/[0.07] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-fg/20 disabled:hover:bg-transparent"
            >
              <Icon name="arrow" className="h-4 w-4 transition group-enabled:group-hover:translate-x-0.5" />
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}