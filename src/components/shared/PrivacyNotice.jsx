import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "../../lib/useScrollLock.js";
import { registrar } from "../../data.js";

// Data Privacy Act notice and consent text
// school's DPO should check the wording
const sections = [
  {
    title: "What we collect",
    body: "Your name, date of birth, gender, student or employee ID, program and admission type, schools attended and years graduated, contact details (email address, mobile and phone numbers), the document you request, any files you attach (such as an ID or authorization letter), and your payment method and reference.",
  },
  {
    title: "Why we collect it",
    body: "To verify who you are, process and track your document request, take payment, notify you by email when the status changes, and keep the Registrar's Office records that the law and school policy require.",
  },
  {
    title: "Who can see it",
    body: "Only authorized Registrar's Office staff and the school personnel who need it to process your request. We do not sell your information. We share it with outside parties only when you ask us to, or when the law requires it.",
  },
  {
    title: "How we protect and keep it",
    body: "We use reasonable organizational, physical and technical safeguards. We keep your information only as long as needed for your request and for the retention period set by school policy and applicable law, then securely dispose of it.",
  },
  {
    title: "Your rights",
    body: "Under the Data Privacy Act you have the right to be informed, to access, to object, to correct, to erase or block, to data portability, to claim damages, and to file a complaint with the National Privacy Commission (privacy.gov.ph). You may withdraw your consent at any time; this may mean we can no longer process your request.",
  },
];

export function PrivacyModal({ open, onClose }) {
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
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-title"
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col rounded-[2rem] border border-fg/15 bg-panel p-5 text-fg shadow-2xl sm:p-9"
      >
        <p className="eyebrow !text-[11px]">Republic Act No. 10173</p>
        <h2 id="privacy-title" className="mt-2 font-display text-3xl font-semibold">
          Data Privacy Notice and Consent
        </h2>
        <div className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto pr-2 text-sm leading-relaxed text-fg/80">
          <p>
            The College of St. Catherine Quezon City Registrar's Office respects your privacy. This notice explains how
            DocuTrack handles your personal information in line with the Data Privacy Act of 2012.
          </p>
          {sections.map((s) => (
            <div key={s.title}>
              <h3 className="font-semibold text-fg">{s.title}</h3>
              <p className="mt-1">{s.body}</p>
            </div>
          ))}
          <div>
            <h3 className="font-semibold text-fg">Questions or concerns</h3>
            <p className="mt-1">
              Contact the school's Data Protection Officer or the Registrar's Office at {registrar.email}.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-fg">Consent</h3>
            <p className="mt-1">
              By ticking the agreement box or signing in, you confirm that you have read this notice and freely agree to
              the collection and processing of your personal information as described above.
            </p>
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

// link that opens the notice
export function PrivacyLink({ children = "Data Privacy Notice", className = "font-semibold text-accent underline-offset-2 hover:underline" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <PrivacyModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}