import React, { useEffect, useRef, useState } from "react";
import { supabase, getProfile, passwordProblem } from "../../lib/supabase.js";
import { callSelf, notifyProfileChanged } from "../../lib/accountSelf.js";
import { programs, admissionTypes, suffixes, genders, years, today, studentNumberOk, STUDENT_NUMBER_ERROR } from "../../lib/profileOptions.js";
import { setWorkspaceUser } from "../superadmin/workspace.js";
import PasswordChecklist from "../PasswordChecklist.jsx";
import { schoolEmailOk, SCHOOL_EMAIL_ERROR, SCHOOL_EMAIL_EXAMPLE } from "../../lib/email.js";

const field =
  "w-full rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 py-3 text-sm text-fg placeholder:text-fg/40 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";
const fieldError = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";
const ROLE_LABEL = { superadmin: "Superadmin", staff: "Registrar staff", student: "Student", alumni: "Alumni" };

// options for a select. keeps an old saved value
const opts = (list, blank, current) =>
  ["", ...list, ...(current && !list.includes(current) ? [current] : [])].map((v) => (
    <option key={v || "blank"} value={v} className="text-black">
      {v || blank}
    </option>
  ));

const toForm = (p) => {
  const s = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    surname: s(p.surname), firstName: s(p.firstName), middleName: s(p.middleName), suffix: s(p.suffix),
    birthDate: s(p.birthDate).slice(0, 10), gender: s(p.gender),
    mobileNumber: s(p.mobileNumber), phoneNumber: s(p.phoneNumber),
    studentNumber: s(p.studentNumber), programAdmitted: s(p.programAdmitted), admittedAs: s(p.admittedAs),
    yearGraduated: s(p.yearGraduated), highSchool: s(p.highSchool), highSchoolYear: s(p.highSchoolYear),
    elementarySchool: s(p.elementarySchool), elementaryYear: s(p.elementaryYear),
  };
};

function Field({ id, label, error, hint, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      ) : (
        hint && <p className="mt-2 text-xs text-fg/60">{hint}</p>
      )}
    </div>
  );
}

// password box with show/hide button
function PasswordBox({ id, value, onChange, error, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${field} pr-20 ${error ? fieldError : ""}`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-pressed={show}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-fg/[0.08] px-3 py-1.5 text-xs font-semibold transition hover:bg-fg/15"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

const Saved = ({ children }) => (
  <p role="status" className="mt-4 rounded-2xl bg-leaf/20 px-4 py-3 text-sm font-semibold">
    {children}
  </p>
);

// ---------------------------------------------------------------------------------------------------------------
// Tab 1: user info
function InfoTab({ profile, onSaved }) {
  const [form, setForm] = useState(() => toForm(profile));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const isLearner = profile.role === "student" || profile.role === "alumni";

  const props = (key) => ({
    id: `me-${key}`,
    value: form[key],
    onChange: (e) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setSaved(false);
      if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
    },
    "aria-invalid": errors[key] ? "true" : undefined,
    "aria-describedby": errors[key] ? `me-${key}-error` : undefined,
    className: `${field} ${errors[key] ? fieldError : ""}`,
  });

  const submit = async (e) => {
    e.preventDefault();
    // student number is 8 digits, no dash
    if (isLearner && !studentNumberOk(form.studentNumber)) {
      setErrors({ studentNumber: form.studentNumber.trim() ? STUDENT_NUMBER_ERROR : "Enter your student number." });
      return document.getElementById("me-studentNumber")?.focus();
    }
    setBusy(true);
    const res = await callSelf({ action: "update_profile", fields: form });
    setBusy(false);
    if (res.error) {
      setSaved(false);
      setErrors({ [res.field || "form"]: res.error });
      if (res.field) document.getElementById(`me-${res.field}`)?.focus();
      return;
    }
    setErrors({});
    setForm(toForm(res.profile));
    setSaved(true);
    onSaved(res.profile);
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-sm text-fg/70">
        {ROLE_LABEL[profile.role]} account. {isLearner ? "To change your password, use the Password tab. Your school email cannot be changed." : "To change your email address or password, use the other tabs."}
      </p>

      <h3 className="eyebrow mt-6 !text-[11px]">Personal</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field id="me-surname" label="Surname" error={errors.surname}>
          <input {...props("surname")} type="text" autoComplete="family-name" maxLength={60} />
        </Field>
        <Field id="me-firstName" label="First name" error={errors.firstName}>
          <input {...props("firstName")} type="text" autoComplete="given-name" maxLength={60} />
        </Field>
        <Field id="me-middleName" label="Middle name (optional)" error={errors.middleName}>
          <input {...props("middleName")} type="text" autoComplete="additional-name" maxLength={60} />
        </Field>
        <Field id="me-suffix" label="Suffix (optional)" error={errors.suffix}>
          <select {...props("suffix")}>
            {suffixes.map((s) => (
              <option key={s || "none"} value={s} className="text-black">
                {s || "None"}
              </option>
            ))}
          </select>
        </Field>
        <Field id="me-birthDate" label="Date of birth" error={errors.birthDate}>
          <input {...props("birthDate")} type="date" autoComplete="bday" min="1900-01-01" max={today} />
        </Field>
        <Field id="me-gender" label="Gender" error={errors.gender}>
          <select {...props("gender")}>{opts(genders, "Not set", form.gender)}</select>
        </Field>
      </div>

      <h3 className="eyebrow mt-8 !text-[11px]">Contact</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field id="me-mobileNumber" label="Mobile number" error={errors.mobileNumber} hint="Like 09171234567 or +639171234567.">
          <input {...props("mobileNumber")} type="tel" autoComplete="tel" placeholder="09171234567" />
        </Field>
        <Field id="me-phoneNumber" label="Phone number (optional)" error={errors.phoneNumber}>
          <input {...props("phoneNumber")} type="tel" autoComplete="off" placeholder="e.g. (02) 8123 4567" />
        </Field>
      </div>

      {isLearner && (
        <>
          <h3 className="eyebrow mt-8 !text-[11px]">School record</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field id="me-studentNumber" label="Student number" error={errors.studentNumber} hint="Each student number can belong to one account only.">
              <input {...props("studentNumber")} type="text" inputMode="numeric" autoComplete="off" maxLength={12} placeholder="e.g. 20190531" />
            </Field>
            <Field id="me-admittedAs" label="Admitted as" error={errors.admittedAs}>
              <select {...props("admittedAs")}>{opts(admissionTypes, "Choose one", form.admittedAs)}</select>
            </Field>
            <Field id="me-programAdmitted" label="Program when admitted" error={errors.programAdmitted} className="sm:col-span-2">
              <select {...props("programAdmitted")}>{opts(programs, "Choose a program", form.programAdmitted)}</select>
            </Field>
            {profile.role === "alumni" && (
              <Field id="me-yearGraduated" label="Year graduated (college)" error={errors.yearGraduated}>
                <select {...props("yearGraduated")}>{opts(years, "Choose a year", form.yearGraduated)}</select>
              </Field>
            )}
            <Field id="me-highSchool" label="High school graduated from" error={errors.highSchool}>
              <input {...props("highSchool")} type="text" autoComplete="off" maxLength={120} />
            </Field>
            <Field id="me-highSchoolYear" label="Year graduated (high school)" error={errors.highSchoolYear}>
              <select {...props("highSchoolYear")}>{opts(years, "Choose a year", form.highSchoolYear)}</select>
            </Field>
            <Field id="me-elementarySchool" label="Elementary school graduated from" error={errors.elementarySchool}>
              <input {...props("elementarySchool")} type="text" autoComplete="off" maxLength={120} />
            </Field>
            <Field id="me-elementaryYear" label="Year graduated (elementary)" error={errors.elementaryYear}>
              <select {...props("elementaryYear")}>{opts(years, "Choose a year", form.elementaryYear)}</select>
            </Field>
          </div>
        </>
      )}

      {errors.form && (
        <p role="alert" className="mt-4 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      {saved && <Saved>Your information was saved.</Saved>}
      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={busy} className="btn-primary !px-7 !py-3">
          {busy ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Tab 2: change email
function EmailTab({ profile, onChanged }) {
  const [step, setStep] = useState("ask"); // ask -> code -> done
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [doneEmail, setDoneEmail] = useState("");

  // countdown before asking for a new code
  useEffect(() => {
    if (step !== "code") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);
  const wait = Math.max(0, 60 - Math.floor((now - sentAt) / 1000));

  const clear = (key) => errors[key] && setErrors((x) => ({ ...x, [key]: undefined }));

  const ask = async (e) => {
    e?.preventDefault();
    // students and alumni must use the school email
    if (step === "ask" && profile.role !== "staff" && profile.role !== "superadmin" && !schoolEmailOk(newEmail)) {
      setErrors({ newEmail: SCHOOL_EMAIL_ERROR });
      return document.getElementById("me-newEmail")?.focus();
    }
    setBusy(true);
    const res = await callSelf({ action: "request_email_change", newEmail, password });
    setBusy(false);
    if (res.error) {
      setErrors({ [res.field || "form"]: res.error });
      return res.field && document.getElementById(`me-${res.field}`)?.focus();
    }
    setErrors({});
    setCode("");
    setSentAt(Date.now());
    setNow(Date.now());
    setStep("code");
  };

  const confirm = async (e) => {
    e.preventDefault();
    setBusy(true);
    const res = await callSelf({ action: "confirm_email_change", code });
    if (res.error) {
      setBusy(false);
      setErrors({ code: res.error });
      return document.getElementById("me-code")?.focus();
    }
    // email changed, so refresh the session
    await supabase?.auth.refreshSession();
    setBusy(false);
    setPassword("");
    setDoneEmail(res.email);
    setStep("done");
    onChanged();
  };

  const startOver = async () => {
    await callSelf({ action: "cancel_email_change" });
    setStep("ask");
    setCode("");
    setErrors({});
  };

  if (step === "done")
    return (
      <div>
        <Saved>
          Your email address is now <strong>{doneEmail}</strong>. Use it the next time you sign in. We also told your old address about the change.
        </Saved>
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={() => { setStep("ask"); setNewEmail(""); }} className="btn-outline !px-6 !py-3">
            Change it again
          </button>
        </div>
      </div>
    );

  if (step === "code")
    return (
      <form onSubmit={confirm} noValidate>
        <p className="text-sm text-fg/70">
          We sent a 6-digit code to <strong className="text-fg">{newEmail.trim().toLowerCase()}</strong>. It works for 10 minutes. Check your spam folder if you
          do not see it.
        </p>
        <div className="mt-5 max-w-xs">
          <Field id="me-code" label="Verification code" error={errors.code}>
            <input
              id="me-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                clear("code");
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              placeholder="123456"
              aria-invalid={errors.code ? "true" : undefined}
              aria-describedby={errors.code ? "me-code-error" : undefined}
              className={`${field} text-center font-mono text-lg tracking-[0.4em] ${errors.code ? fieldError : ""}`}
            />
          </Field>
        </div>
        {errors.form && (
          <p role="alert" className="mt-4 text-sm text-red-500">
            {errors.form}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || code.length !== 6} className="btn-primary !px-7 !py-3">
            {busy ? "Checking..." : "Confirm new email"}
          </button>
          <button type="button" onClick={ask} disabled={busy || wait > 0} className="btn-outline !px-6 !py-3 disabled:opacity-50">
            {wait > 0 ? `Send a new code (${wait}s)` : "Send a new code"}
          </button>
          <button type="button" onClick={startOver} className="text-sm font-semibold text-accent hover:underline">
            Use a different email
          </button>
        </div>
      </form>
    );

  return (
    <form onSubmit={ask} noValidate>
      <p className="text-sm text-fg/70">
        Your email address is <strong className="text-fg">{profile.email}</strong>. This is what you sign in with, and where status updates are sent. For your
        safety, enter your password first. We will then send a code to the new address to prove it is yours.
      </p>
      <div className="mt-5 grid gap-4">
        <Field id="me-newEmail" label="New email address" error={errors.newEmail}>
          <input
            id="me-newEmail"
            type="email"
            value={newEmail}
            onChange={(e) => {
              setNewEmail(e.target.value);
              clear("newEmail");
            }}
            autoComplete="off"
            placeholder={profile.role === "staff" || profile.role === "superadmin" ? "name@example.com" : SCHOOL_EMAIL_EXAMPLE}
            aria-invalid={errors.newEmail ? "true" : undefined}
            aria-describedby={errors.newEmail ? "me-newEmail-error" : undefined}
            className={`${field} ${errors.newEmail ? fieldError : ""}`}
          />
        </Field>
        <Field id="me-password" label="Your password" error={errors.password}>
          <PasswordBox
            id="me-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clear("password");
            }}
            error={errors.password}
            autoComplete="current-password"
          />
        </Field>
      </div>
      {errors.form && (
        <p role="alert" className="mt-4 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={busy || !newEmail.trim() || !password} className="btn-primary !px-7 !py-3">
          {busy ? "Sending..." : "Send code to new email"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Tab 3: change password
function PasswordTab() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const clear = (key) => {
    setSaved(false);
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!current) er.currentPassword = "Enter your current password.";
    const problem = passwordProblem(next);
    if (problem) er.newPassword = problem;
    else if (again !== next) er.again = "The passwords do not match.";
    if (Object.keys(er).length) {
      setErrors(er);
      return document.getElementById(`me-${Object.keys(er)[0]}`)?.focus();
    }
    setBusy(true);
    const res = await callSelf({ action: "change_password", currentPassword: current, newPassword: next });
    setBusy(false);
    if (res.error) {
      setErrors({ [res.field || "form"]: res.error });
      return res.field && document.getElementById(`me-${res.field}`)?.focus();
    }
    setErrors({});
    setCurrent("");
    setNext("");
    setAgain("");
    setSaved(true);
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-sm text-fg/70">Enter your current password, then choose a new one.</p>
      <div className="mt-5 grid gap-4 sm:max-w-md">
        <Field id="me-currentPassword" label="Current password" error={errors.currentPassword}>
          <PasswordBox id="me-currentPassword" value={current} onChange={(e) => { setCurrent(e.target.value); clear("currentPassword"); }} error={errors.currentPassword} autoComplete="current-password" />
        </Field>
        <Field id="me-newPassword" label="New password" error={errors.newPassword}>
          <PasswordBox id="me-newPassword" value={next} onChange={(e) => { setNext(e.target.value); clear("newPassword"); }} error={errors.newPassword} autoComplete="new-password" />
          <PasswordChecklist value={next} />
        </Field>
        <Field id="me-again" label="Type the new password again" error={errors.again}>
          <PasswordBox id="me-again" value={again} onChange={(e) => { setAgain(e.target.value); clear("again"); }} error={errors.again} autoComplete="new-password" />
        </Field>
      </div>
      {errors.form && (
        <p role="alert" className="mt-4 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      {saved && <Saved>Your password was changed.</Saved>}
      <div className="mt-6 flex justify-end">
        <button type="submit" disabled={busy} className="btn-primary !px-7 !py-3">
          {busy ? "Saving..." : "Change password"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// dialog opened from the profile button
export default function ProfileDialog({ onClose }) {
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState("info");
  const closeRef = useRef(null);

  useEffect(() => {
    let live = true;
    callSelf({ action: "get" }).then((res) => {
      if (!live) return;
      if (res.profile) setProfile(res.profile);
      else setLoadError(res.error || "Could not load your profile.");
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // keep the workspace store up to date
  const refreshEverywhere = async () => {
    const fresh = await getProfile();
    if (fresh) setWorkspaceUser(fresh);
    notifyProfileChanged();
  };
  const reloadProfile = async () => {
    const res = await callSelf({ action: "get" });
    if (res.profile) setProfile(res.profile);
    refreshEverywhere();
  };

  // students and alumni keep the school email they registered with
  const learner = profile.role === "student" || profile.role === "alumni";
  const tabs = [
    { id: "info", label: "My information" },
    ...(learner ? [] : [{ id: "email", label: "Email" }]),
    { id: "password", label: "Password" },
  ];
  const onTabKey = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    setTab(next.id);
    document.getElementById(`me-tab-${next.id}`)?.focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-fg/15 bg-ink p-6 text-fg shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow !text-[11px]">My profile</p>
            <h2 id="profile-title" className="mt-2 break-words font-display text-2xl font-semibold">
              {profile?.fullName || "Your account"}
            </h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="rounded-full px-3 py-1 text-fg/60 hover:text-fg">
            ✕
          </button>
        </div>

        {!profile ? (
          loadError ? (
            <p role="alert" className="mt-6 text-sm text-red-500">
              {loadError}
            </p>
          ) : (
            <p role="status" className="mt-6 text-sm text-fg/60">
              Loading...
            </p>
          )
        ) : (
          <>
            <div role="tablist" aria-label="Profile" onKeyDown={onTabKey} className="mt-6 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  id={`me-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  aria-controls={`me-panel-${t.id}`}
                  tabIndex={tab === t.id ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                    tab === t.id ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {/* keep all tabs mounted so the form is not lost */}
            <div role="tabpanel" id="me-panel-info" aria-labelledby="me-tab-info" hidden={tab !== "info"} className="mt-6">
              <InfoTab profile={profile} onSaved={(p) => { setProfile((old) => ({ ...old, ...p })); refreshEverywhere(); }} />
            </div>
            {!learner && (
              <div role="tabpanel" id="me-panel-email" aria-labelledby="me-tab-email" hidden={tab !== "email"} className="mt-6">
                <EmailTab profile={profile} onChanged={reloadProfile} />
              </div>
            )}
            <div role="tabpanel" id="me-panel-password" aria-labelledby="me-tab-password" hidden={tab !== "password"} className="mt-6">
              <PasswordTab />
            </div>
          </>
        )}
      </div>
    </div>
  );
}