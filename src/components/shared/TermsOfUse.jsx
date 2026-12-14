import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "../../lib/useScrollLock.js";
import { registrar } from "../../data.js";

// Terms of Use. school should check the wording
const sections = [
  {
    title: "Who may use DocuTrack",
    body: "DocuTrack is for current students, alumni and authorized Registrar's Office staff of the College of St. Catherine Quezon City. You may use it only with your own account.",
  },
  {
    title: "Your account",
    body: "Keep your password private and do not share your account. You are responsible for what happens under your account. Tell the Registrar's Office right away if you think someone else has used it.",
  },
  {
    title: "Accurate information",
    body: "Give true and complete information when you register and when you request a document. Submitting false information or documents, or requesting records that are not yours, may lead to the request being refused and the account being closed, and may be dealt with under school policy and the law.",
  },
  {
    title: "Document requests and fees",
    body: "A request is processed only after the required information, payment and documents are complete. Processing times shown in DocuTrack are estimates, not guarantees. Fees and release rules follow the Registrar's Office policy.",
  },
  {
    title: "Acceptable use",
    body: "Do not try to break into the system, disrupt it, scrape it, or use it for anything other than requesting and tracking school documents.",
  },
  {
    title: "Availability and changes",
    body: "We try to keep DocuTrack available but it may be unavailable during maintenance or for reasons beyond our control. We may update these terms; using DocuTrack after a change means you accept the updated terms.",
  },
];

export function TermsModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  // the page behind cannot scroll until the pop-up is closed
  useScrollLock(open);

  if (!open) return null;
  // drawn straight on the page, so it is centered on the screen and not trapped inside a card
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col rounded-[2rem] border border-fg/15 bg-panel p-5 text-fg shadow-2xl sm:p-9"
      >
        <p className="eyebrow !text-[11px]">DocuTrack</p>
        <h2 id="terms-title" className="mt-2 font-display text-3xl font-semibold">
          Terms of Use
        </h2>
        <div className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto pr-2 text-sm leading-relaxed text-fg/80">
          <p>By signing in or creating an account, you agree to these terms. Please read them with our Privacy Statement.</p>
          {sections.map((s) => (
            <div key={s.title}>
              <h3 className="font-semibold text-fg">{s.title}</h3>
              <p className="mt-1">{s.body}</p>
            </div>
          ))}
          <div>
            <h3 className="font-semibold text-fg">Questions</h3>
            <p className="mt-1">Contact the Registrar's Office at {registrar.email}.</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <button type="button" className="btn-primary" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// link that opens the terms
export function TermsLink({ children = "Terms of Use", className = "font-semibold text-accent underline-offset-2 hover:underline" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <TermsModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}