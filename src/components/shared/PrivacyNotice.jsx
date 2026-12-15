import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "../../lib/useScrollLock.js";
import { registrar, dpo } from "../../data.js";

// Data Privacy Act notice and consent text
// retention periods below are the system's proposed policy, the school's DPO confirms them (see dpo in data.js)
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
    title: "How we protect it",
    body: "Your data is encrypted in transit (HTTPS/TLS) and at rest (AES-256) by our database and file storage provider. Uploaded files are kept in a private storage area and can only be opened through short-lived links (about 2 minutes) for people allowed to see that request. Every table is protected by row-level access rules, passwords are stored as hashes and never in plain text, and status changes and deletions record who made them and when.",
  },
  {
    title: "Your rights",
    body: "Under the Data Privacy Act you have the right to be informed, to access, to object, to correct, to erase or block, to data portability, to claim damages, and to file a complaint with the National Privacy Commission (privacy.gov.ph). You may withdraw your consent at any time; this may mean we can no longer process your request.",
  },
];

// how long each kind of data is kept
const retention = [
  ["Request details and status history", "5 years after the request is completed or cancelled"],
  ["Uploaded files (ID, authorization letter, payment receipts)", "1 year after the request is completed or cancelled"],
  ["Request messages (chat)", "1 year after the request is completed or cancelled"],
  ["Account and profile", "While your account is active; deleted on request or after 3 years of no sign-in, unless records must be kept by law"],
  ["Items in the recycle bin", "Held until a superadmin deletes them for good; the Registrar's Office cannot restore them after they are purged"],
];

// who can do what
const roles = ["Student / Alumni", "Registrar staff", "Superadmin"];
const access = [
  ["File, view and cancel own requests; upload files; chat; give feedback", [true, false, false]],
  ["View and process all requests; send payment details; verify receipts", [false, true, true]],
  ["Message other registrar staff", [false, true, true]],
  ["Manage document, purpose and payment options; edit Help", [false, true, true]],
  ["Create and manage requester accounts", [false, true, true]],
  ["Create, change or remove registrar staff accounts", [false, false, true]],
  ["Delete items forever and see the deletion records", [false, false, true]],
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
            <h3 className="font-semibold text-fg">How long we keep it</h3>
            <p className="mt-1">
              We keep your information only as long as needed for your request and as the law and school policy require.
              After the period below, it is securely deleted.
            </p>
            <dl className="mt-3 divide-y divide-fg/10 rounded-2xl border border-fg/15">
              {retention.map(([what, how]) => (
                <div key={what} className="grid gap-1 p-3 sm:grid-cols-[1fr_1.2fr] sm:gap-4">
                  <dt className="font-medium text-fg">{what}</dt>
                  <dd>{how}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="font-semibold text-fg">Who can access what</h3>
            <p className="mt-1">Access depends on your role. Nobody can change their own role from the website.</p>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-fg/15">
              <table className="w-full min-w-[34rem] text-left text-xs">
                <caption className="sr-only">Access by role</caption>
                <thead>
                  <tr className="border-b border-fg/15 text-fg">
                    <th scope="col" className="p-3 font-semibold">Action</th>
                    {roles.map((r) => (
                      <th key={r} scope="col" className="p-3 text-center font-semibold">{r}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-fg/10">
                  {access.map(([what, allowed]) => (
                    <tr key={what}>
                      <th scope="row" className="p-3 font-normal">{what}</th>
                      {allowed.map((ok, i) => (
                        <td key={roles[i]} className="p-3 text-center">
                          <span aria-hidden="true">{ok ? "\u2713" : "\u2014"}</span>
                          <span className="sr-only">{ok ? "Allowed" : "Not allowed"}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-fg">Data Protection Officer</h3>
            <p className="mt-1">
              {dpo.name ? <>{dpo.name}, </> : "The school's Data Protection Officer, "}
              College of St. Catherine Quezon City. For questions, concerns or to use your rights, email{" "}
              <a className="font-semibold text-accent underline-offset-2 hover:underline" href={`mailto:${dpo.email || registrar.email}`}>
                {dpo.email || registrar.email}
              </a>
              .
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