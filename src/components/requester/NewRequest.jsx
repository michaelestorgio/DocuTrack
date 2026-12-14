import { useDraft } from "../../lib/useDraft.js";
import { useDraftFile } from "../../lib/useDraftFile.js";
import React, { useEffect, useState } from "react";
import { Icon } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { PrivacyLink } from "../shared/PrivacyNotice.jsx";
import { TermsLink } from "../shared/TermsOfUse.jsx";
import { newRequest } from "../../data.js";
import { getProfile, supabase } from "../../lib/supabase.js";
import { profileView } from "./myRequestsStore.js";
import { useRequestOptions, useOptionsState, loadOptions, activeOf } from "../registrar/optionsStore.js";
import { addStaffRequest } from "../registrar/staffStore.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";
import DocumentSelect from "./DocumentSelect.jsx";
import EmailInput from "../EmailInput.jsx";
import { emailOk, EMAIL_ERROR } from "../../lib/email.js";

const redText = (msg, id) =>
  msg ? (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-red-500">
      {msg}
    </p>
  ) : null;

const choice = (on) =>
  `rounded-3xl border-2 p-5 text-left transition ${
    on ? "border-fg bg-fg/[0.08]" : "border-fg/15 bg-fg/[0.03] hover:border-fg/35"
  }`;

const stepper =
  "flex h-12 w-12 items-center justify-center rounded-2xl border border-fg/20 text-xl font-semibold transition hover:border-fg/50 disabled:opacity-40";

// documents added later have no fee yet
const toBeSet = "To be set";
const peso = (n) => (n == null ? toBeSet : `\u20b1${n.toLocaleString("en-PH")}`);
const workingDays = (n) => (n == null ? toBeSet : `${n} working ${n === 1 ? "day" : "days"}`);

function Section({ title, children, className = "" }) {
  return (
    <section className={className}>
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function NewRequest() {
  const [profile, setProfile] = useState(null);
  const user = profileView(profile);
  // get the user's name, ID and email
  useEffect(() => {
    let live = true;
    getProfile().then((p) => live && setProfile(p));
    supabase?.auth.getUser().then(({ data }) => {
      const mail = data?.user?.email;
      // skip the placeholder email domain
      if (live && mail && !mail.endsWith("@docutrack.example.com")) setEmail((cur) => cur || mail);
    });
    return () => {
      live = false;
    };
  }, []);

  // only options the registrar turned on
  const all = useRequestOptions();
  const { status: optionsStatus, error: optionsError } = useOptionsState();
  const documents = activeOf(all.documents);
  const payments = activeOf(all.payments);
  const [doc, setDoc, resetDoc] = useDraft("doc", "");
  const [copies, setCopies, resetCopies] = useDraft("copies", 1);
  const [file, setFile, resetFile] = useDraftFile("attachment");
  const [payment, setPayment, resetPayment] = useDraft("payment", "");
  const [email, setEmail, resetEmail] = useDraft("email", "");
  const [note, setNote, resetNote] = useDraft("note", ""); // optional note for the registrar
  const [ref, setRef] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [agreed, setAgreed, resetAgreed] = useDraft("agreed", false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [errs, setErrs] = useState({}); // red errors: doc, file, email, agreed
  const clearErr = (key) => setErrs((x) => ({ ...x, [key]: undefined }));

  // pick first payment method after options load
  useEffect(() => {
    // wait for options to load
    if (optionsStatus !== "ready") return;
    if (doc && !documents.some((d) => d.title === doc)) setDoc("");
    if (!payments.some((p) => p.id === payment)) setPayment(payments[0]?.id ?? "");
  }, [all, optionsStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadingOptions = optionsStatus !== "ready" && optionsStatus !== "error";
  const failedOptions = optionsStatus === "error" && !documents.length && !payments.length;

  // no options left, so no request yet
  const closed = !documents.length || !payments.length;
  const pay = payments.find((p) => p.id === payment) ?? payments[0];

  const selected = documents.find((d) => d.title === doc);
  const total = selected?.fee == null ? null : selected.fee * copies;

  // server fills in the user details
  const handleSubmit = async (event) => {
    event.preventDefault();
    const er = {};
    if (!doc) er.doc = "Please choose a document.";
    if (!file) er.file = "Please attach the required file (PDF, JPG or PNG) before submitting.";
    if (!email.trim()) er.email = "Enter your email address.";
    else if (!emailOk(email)) er.email = EMAIL_ERROR;
    if (!agreed) er.agreed = "You must agree to the Terms of Use and Privacy Statement to continue.";
    setErrs(er);
    if (Object.keys(er).length) {
      setError("");
      if (er.doc) return document.querySelector('[role="combobox"]')?.focus();
      if (er.file) return document.getElementById("attachment")?.focus();
      if (er.email) return document.getElementById("notify-email")?.focus();
      return document.getElementById("agree")?.focus();
    }
    setSending(true);
    setError("");
    const res = await addStaffRequest({
      email: email.trim(), doc, copies, purpose: "", payment: pay.title, file, note,
    });
    setSending(false);
    if (res.error) return setError(res.error);
    setRef(res.ref);
    // request filed, so clear the draft
    resetDoc(doc);
    resetCopies(copies);
    resetAgreed(agreed);
    resetPayment(payment);
    resetEmail(email);
    resetFile();
    resetNote();
    setSubmitted(true);
  };

  return (
    <DashboardShell active="New request">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{newRequest.eyebrow}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            {newRequest.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <ProfileMenu user={user} />
        </div>
      </header>

      {loadingOptions ? (
        <div className="glass mt-8 rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10" role="status">
          <p className="text-fg/70">Loading…</p>
        </div>
      ) : failedOptions ? (
        <div className="glass mt-8 rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10" role="alert">
          <h2 className="font-display text-3xl font-semibold">Could not load the form</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-fg/70">{optionsError}</p>
          <button type="button" onClick={loadOptions} className="btn-primary mt-7 inline-flex">
            Try again
          </button>
        </div>
      ) : closed ? (
        <div className="glass mt-8 rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10" role="status">
          <h2 className="font-display text-3xl font-semibold">New requests are paused</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-fg/70">
            The Registrar&rsquo;s Office is updating the documents or payment methods you can choose from.
            Please check back soon.
          </p>
          <a href="#dashboard" className="btn-primary mt-7 inline-flex">
            Back to dashboard
          </a>
        </div>
      ) : submitted ? (
        <div className="glass mt-8 rounded-[2rem] p-5 min-[420px]:p-8 sm:p-10" role="status">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Icon name="checkcircle" className="h-6 w-6" />
          </span>
          <h2 className="mt-5 font-display text-3xl font-semibold">Request submitted</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-fg/70">
            {ref}: {doc}, {copies} {copies === 1 ? "copy" : "copies"}. Payment: {pay.short}. Total payment: {peso(total)}. Processing time: {workingDays(selected?.days)}.
            We will email <strong className="font-semibold text-fg">{email.trim()}</strong> every time the status changes.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={`#request-${ref}`} className="btn-primary">
              View request
            </a>
            <button type="button" className="btn-outline" onClick={() => { setSubmitted(false); setAgreed(false); setDoc(""); }}>
              Make another request
            </button>
          </div>
        </div>
      ) : (
        <>
        <form onSubmit={handleSubmit} noValidate className="glass mt-8 space-y-10 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-10">
          <Section title="1. Choose the document">
            <div className="max-w-3xl">
              <DocumentSelect
                options={documents}
                value={doc}
                invalid={!!errs.doc}
                onChange={(title) => {
                  setDoc(title);
                  setError("");
                  clearErr("doc");
                }}
              />
              {redText(errs.doc)}
              <p className="mt-2 text-sm text-fg/65">
                Type to search, or open the list. {documents.length} documents available.
              </p>
            </div>

            {/* show description once a document is chosen */}
            <div aria-live="polite">
              {selected && (
                <div className="mt-5 max-w-3xl rounded-3xl border-2 border-fg bg-fg/[0.08] p-5">
                  <span className="block font-display text-lg font-semibold leading-snug">{selected.title}</span>
                  {selected.text && <span className="mt-2 block text-sm text-fg/70">{selected.text}</span>}
                  <span className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-fg/10 pt-3 text-sm">
                    <span>
                      Fee: <strong className="font-semibold">{peso(selected.fee)}</strong>
                      {selected.fee != null && " per copy"}
                    </span>
                    <span>
                      Processing: <strong className="font-semibold">{workingDays(selected.days)}</strong>
                    </span>
                  </span>
                </div>
              )}
            </div>
          </Section>

          <Section title="2. Number of copies">
            <div className="flex items-center gap-5">
              <button
                type="button"
                aria-label="Fewer copies"
                className={stepper}
                disabled={copies <= 1}
                onClick={() => setCopies((c) => Math.max(1, c - 1))}
              >
                &minus;
              </button>
              <span className="w-8 text-center font-display text-3xl font-semibold tabular-nums" aria-live="polite">
                {copies}
              </span>
              <button
                type="button"
                aria-label="More copies"
                className={stepper}
                disabled={copies >= 10}
                onClick={() => setCopies((c) => Math.min(10, c + 1))}
              >
                +
              </button>
            </div>
          </Section>

          <Section title="3. Attachment (required)">
            <div className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-dashed bg-fg/[0.03] p-6 ${errs.file ? "border-red-500 bg-red-500/5" : "border-fg/20"}`}>
              <p className="min-w-0 text-sm text-fg/70">{file ? file.name : newRequest.attachmentHint}</p>
              <label
                htmlFor="attachment"
                className="btn-outline cursor-pointer !px-6 !py-3 focus-within:ring-2 focus-within:ring-accent/40"
              >
                {file ? "Change file" : "Choose file"}
                <input
                  id="attachment"
                  type="file"
                  aria-invalid={errs.file ? "true" : undefined}
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (f && f.size > 5 * 1024 * 1024) {
                      e.target.value = "";
                      setFile(null);
                      return setError("That file is larger than 5 MB. Choose a smaller PDF, JPG or PNG.");
                    }
                    setError("");
                    clearErr("file");
                    setFile(f);
                  }}
                />
              </label>
            </div>
            {redText(errs.file)}
          </Section>

          <Section title="4. Email for updates">
            <div className="max-w-xl">
              <label htmlFor="notify-email" className="text-sm font-semibold">
                Email address for updates
              </label>
              <EmailInput
                id="notify-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErr("email");
                }}
                placeholder="yourname@example.com"
                aria-invalid={errs.email ? "true" : undefined}
                aria-describedby={errs.email ? "notify-email-error" : undefined}
                className={`mt-1.5 w-full rounded-2xl border bg-fg/[0.04] px-5 py-3.5 text-base text-fg outline-none transition placeholder:text-fg/40 focus:ring-2 ${
                  errs.email ? "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30" : "border-fg/20 focus:border-accent focus:ring-accent/30"
                }`}
              />
              {redText(errs.email, "notify-email-error")}
              <p className="mt-2 text-sm text-fg/65">
                We email you every time the status of this request changes, from payment to pick-up.
              </p>
            </div>
          </Section>

          <Section title="5. Payment method">
            <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {payments.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={payment === p.id}
                  onClick={() => setPayment(p.id)}
                  className={choice(payment === p.id)}
                >
                  <span className="block font-display text-lg font-semibold">{p.title}</span>
                  <span className="mt-2 block text-sm text-fg/70">{p.text}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="6. Total payment">
            <div aria-live="polite" className="max-w-xl rounded-3xl border border-fg/15 bg-fg/[0.03] p-6">
              {selected ? (
                <>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-fg/65">Fee per copy</dt>
                      <dd className="font-semibold tabular-nums">{peso(selected.fee)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-fg/65">Number of copies</dt>
                      <dd className="font-semibold tabular-nums">{copies}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4 border-t border-fg/10 pt-4">
                    <span className="font-semibold">Total payment</span>
                    <strong className="font-display text-3xl font-semibold tabular-nums">{peso(total)}</strong>
                  </div>
                </>
              ) : (
                <p className="text-sm text-fg/65">Choose a document to see your total payment.</p>
              )}
            </div>
          </Section>

          <Section title="7. Add a note (optional)">
            <div className="max-w-3xl">
              <label htmlFor="request-note" className="text-sm font-semibold">
                Note for the Registrar&rsquo;s Office
              </label>
              <textarea
                id="request-note"
                rows={4}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Is there anything the registrar should know about this request?"
                className="mt-1.5 w-full resize-y rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 py-3.5 text-base text-fg outline-none transition placeholder:text-fg/40 focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
              <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-fg/65">
                <span>Optional. Staff will see this note with your request.</span>
                <span className="tabular-nums">{note.length}/500</span>
              </p>
            </div>
          </Section>

          <Section title="8. Terms of Use and Privacy Statement">
            <label className={`flex cursor-pointer items-start gap-3 rounded-3xl border p-5 text-sm leading-relaxed text-fg/80 ${errs.agreed ? "border-red-500 bg-red-500/5" : "border-fg/15 bg-fg/[0.03]"}`}>
              <input
                id="agree"
                type="checkbox"
                aria-invalid={errs.agreed ? "true" : undefined}
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  clearErr("agreed");
                }}
                className="mt-0.5 h-5 w-5 shrink-0 rounded accent-accent"
              />
              <span>
                I have read the <TermsLink /> and <PrivacyLink>Privacy Statement</PrivacyLink>, and I agree that the Registrar's Office may collect and process my
                personal information and attached files to handle this request, as allowed by the Data Privacy Act of
                2012 (RA 10173).
              </span>
            </label>
            {redText(errs.agreed)}
          </Section>

          <div className="flex flex-wrap items-center justify-between gap-5 border-t border-fg/10 pt-8">
            <p className="min-w-0 text-sm text-fg/65">
              You are requesting <strong className="font-semibold text-fg">{doc || "(choose a document)"}</strong>, {copies}{" "}
              {copies === 1 ? "copy" : "copies"}.
              Payment: <strong className="font-semibold text-fg">{pay.short}</strong>. Updates go to{" "}
              <strong className="font-semibold text-fg">{email.trim() || "your email"}</strong>.
              <span className="mt-2 block text-base text-fg">
                {selected ? (
                  <>
                    Processing time: <strong className="font-semibold">{workingDays(selected.days)}</strong>.
                  </>
                ) : (
                  "Choose a document to see the processing time."
                )}
              </span>
            </p>
            <button type="submit" disabled={sending} className="btn-primary !px-9 !py-4 text-base disabled:cursor-wait disabled:opacity-60">
              {sending ? "Submitting…" : "Submit request"}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm font-semibold text-red-500">
              {error}
            </p>
          )}
        </form>
        </>
      )}
    </DashboardShell>
  );
}