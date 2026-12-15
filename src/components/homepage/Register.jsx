import { useDraft, hasDraft } from "../../lib/useDraft.js";
import { useCodeTimer, CODE_MINUTES } from "../../lib/useCodeTimer.js";
import React, { useEffect, useState } from "react";
import { Icon, Logo } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { PrivacyLink } from "../shared/PrivacyNotice.jsx";
import { TermsLink } from "../shared/TermsOfUse.jsx";
import { supabase, MIN_PASSWORD, passwordProblem } from "../../lib/supabase.js";
import PasswordChecklist from "../PasswordChecklist.jsx";
import { programs, admissionTypes, mobileOk, phoneOk, studentNumberOk, STUDENT_NUMBER_ERROR, years, today } from "../../lib/profileOptions.js";
import Select from "../shared/Select.jsx";
import EmailInput from "../EmailInput.jsx";
import { emailOk, EMAIL_ERROR, schoolEmailOk, SCHOOL_EMAIL_ERROR, SCHOOL_EMAIL_EXAMPLE } from "../../lib/email.js";


const field =
  "w-full rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 py-3 text-base text-fg placeholder:text-fg/40 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";

// red border and ring for a field with an error
const fieldError = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";

// program status decides account type: student or alumni
const statuses = [
  { id: "student", label: "Not graduated" },
  { id: "alumni", label: "Graduated" },
];

// message when a detail is already registered
const taken = {
  email: ["email", "This email address is already registered."],
  student_number: ["studentNumber", "This student number is already registered."],
};

const empty = {
  email: "", confirmEmail: "", password: "", confirm: "", mobile: "", phone: "",
  surname: "", firstName: "", middleName: "", suffix: "", birthDate: "", gender: "",
  role: "student", studentNumber: "", program: "", admittedAs: "", yearGraduated: "",
  highSchool: "", highSchoolYear: "", elementary: "", elementaryYear: "",
};

const options = (list, blank) =>
  ["", ...list].map((v) => (
    <option key={v} value={v} className="text-black">
      {v || blank}
    </option>
  ));

function Section({ title, children }) {
  return (
    <fieldset className="mt-8 border-t border-fg/10 pt-5 first:mt-0 first:border-0 first:pt-0">
      <legend className="float-left w-full font-display text-xl font-semibold">{title}</legend>
      <div className="clear-both grid grid-cols-1 gap-5 pt-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div>
      <label htmlFor={id} className={`text-sm font-semibold ${error ? "text-red-500" : ""}`}>
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Register() {
  const [hadDraft] = useState(() => hasDraft("register"));
  const [form, setForm, resetForm] = useDraft("register", empty, { omit: ["password", "confirm"] });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // { email }
  const [pending, setPending, resetPending] = useDraft("register-pending", null); // email waiting for its 6-digit code
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [codeNote, setCodeNote] = useState("");
  const timer = useCodeTimer("docutrack-register-code-sent");

  // start on the tab from sign-in page
  useEffect(() => {
    const saved = sessionStorage.getItem("#sign-in:role");
    if (saved === "alumni" && !hadDraft) setForm((f) => ({ ...f, role: "alumni" }));
  }, []);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined, form: undefined }));
  };
  const props = (key) => ({
    id: `reg-${key}`,
    name: key,
    value: form[key],
    onChange: set(key),
    "aria-invalid": errors[key] ? "true" : undefined,
    "aria-describedby": errors[key] ? `reg-${key}-error` : undefined,
    className: `${field} ${errors[key] ? fieldError : ""}`,
  });

  const validate = () => {
    const er = {};
    const email = form.email.trim().toLowerCase();
    if (!email) er.email = "Enter your email address.";
    else if (!emailOk(email)) er.email = EMAIL_ERROR;
    else if (!schoolEmailOk(email)) er.email = SCHOOL_EMAIL_ERROR;
    if (form.confirmEmail.trim().toLowerCase() !== email) er.confirmEmail = "The email addresses do not match.";
    if (passwordProblem(form.password)) er.password = passwordProblem(form.password);
    if (form.confirm !== form.password) er.confirm = "The passwords do not match.";
    if (!form.mobile.trim()) er.mobile = "Enter your mobile number.";
    else if (!mobileOk(form.mobile)) er.mobile = "Use the format 09171234567 or +639171234567.";
    if (form.phone.trim() && !phoneOk(form.phone.trim())) er.phone = "Enter a valid phone number.";
    if (!form.firstName.trim()) er.firstName = "Enter your first name.";
    if (!form.surname.trim()) er.surname = "Enter your last name.";
    if (!form.birthDate) er.birthDate = "Enter your date of birth.";
    else if (form.birthDate >= today || form.birthDate < "1900-01-01") er.birthDate = "Check your date of birth.";
    if (!form.gender) er.gender = "Choose your gender.";
    if (!form.studentNumber.trim()) er.studentNumber = "Enter your student number.";
    else if (!studentNumberOk(form.studentNumber)) er.studentNumber = STUDENT_NUMBER_ERROR;
    if (!form.program) er.program = "Choose your program.";
    if (!form.admittedAs) er.admittedAs = "Choose how you were admitted.";
    if (form.role === "alumni" && !form.yearGraduated) er.yearGraduated = "Choose the year you graduated.";
    if (!form.highSchool.trim()) er.highSchool = "Enter the name of your high school.";
    if (!form.highSchoolYear) er.highSchoolYear = "Choose a year.";
    if (!form.elementary.trim()) er.elementary = "Enter the name of your elementary school.";
    if (!form.elementaryYear) er.elementaryYear = "Choose a year.";
    else if (form.highSchoolYear && form.elementaryYear >= form.highSchoolYear) er.elementaryYear = "This must be earlier than your high school year.";
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!supabase) return setErrors({ form: "Sign-up is not set up yet. Add the Supabase keys to .env.local." });
    const er = validate();
    setErrors(er);
    const firstBad = Object.keys(er)[0];
    if (firstBad) return document.getElementById(`reg-${firstBad}`)?.focus();

    const fullName = [form.firstName.trim(), form.middleName.trim(), form.surname.trim(), form.suffix].filter(Boolean).join(" ");
    setBusy(true);
    const { data: conflict } = await supabase.rpc("registration_conflict", {
      p_email: form.email.trim().toLowerCase(),
      p_student_number: form.studentNumber.trim(),
    });
    if (taken[conflict]) {
      setBusy(false);
      const [key, message] = taken[conflict];
      setErrors({ [key]: message, form: message });
      return document.getElementById(`reg-${key}`)?.focus();
    }
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim().toLowerCase(),
      password: form.password,
      options: {
        emailRedirectTo: `${location.origin}/#sign-in`,
        data: {
          self_register: "true",
          full_name: fullName,
          surname: form.surname.trim(),
          first_name: form.firstName.trim(),
          middle_name: form.middleName.trim(),
          suffix: form.suffix,
          role: form.role,
          mobile_number: form.mobile.replace(/[\s-]/g, ""),
          phone_number: form.phone.trim(),
          birth_date: form.birthDate,
          gender: form.gender,
          student_number: form.studentNumber.trim(),
          year_graduated: form.role === "alumni" ? form.yearGraduated : "",
          program_admitted: form.program,
          admitted_as: form.admittedAs,
          high_school: form.highSchool.trim(),
          high_school_year: form.highSchoolYear,
          elementary_school: form.elementary.trim(),
          elementary_year: form.elementaryYear,
        },
      },
    });
    setBusy(false);

    if (error) {
      const msg = /database error/i.test(error.message)
        ? "This account is already registered. If it is yours, sign in or use Forgot password."
        : /already registered/i.test(error.message)
          ? "This email address is already registered."
          : /password/i.test(error.message)
            ? error.message
            : "Could not create the account. Try again.";
      return setErrors({ form: msg });
    }
    // email already registered: Supabase gives no identities, no code
    if (data.user?.identities?.length === 0) return setErrors({ email: taken.email[1], form: taken.email[1] });
    const email = form.email.trim().toLowerCase();
    // email confirmation off: sign out, they sign in normally
    if (data.session) {
      await supabase.auth.signOut({ scope: "local" });
      resetForm(form);
      return setDone({ email });
    }
    // otherwise ask for the 6-digit code
    setCode("");
    setCodeError("");
    setCodeNote("");
    timer.start();
    setPending(email);
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setCodeError("Enter the 6-digit code from your email.");
    if (timer.expired) return setCodeError("This code has expired. Send a new code.");
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: pending, token: code, type: "signup" });
    setBusy(false);
    if (error) return setCodeError("That code is wrong or has expired. Check it or ask for a new one.");
    await supabase.auth.signOut({ scope: "local" }); // they sign in normally
    resetForm(form);
    resetPending(null);
    timer.clear();
    setDone({ email: pending });
  };

  const resendCode = async () => {
    setCodeError("");
    setCodeNote("");
    const { error } = await supabase.auth.resend({ type: "signup", email: pending });
    if (error) return setCodeError("Could not send a new code yet. Wait a minute and try again.");
    setCode("");
    timer.start();
    setCodeNote("A new code was sent.");
  };

  return (
    <div className="min-h-screen bg-ink text-fg">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <a href="#top" className="flex items-center gap-2">
            <Logo className="h-9 w-auto" />
            <span className="font-display text-lg font-bold">DocuTrack</span>
          </a>
          <ThemeToggle />
        </div>

        <main className="flex flex-1 flex-col justify-center py-8">
          {done ? (
            <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" role="status">
              <p className="eyebrow !text-[11px]">Account created</p>
              <h1 className="mt-2 font-display text-3xl font-semibold">You’re all set</h1>
              <p className="mt-3 text-fg/75">You can now sign in with your email address and the password you chose.</p>
              <a href="#sign-in" className="btn-primary mt-6 inline-flex">
                Go to sign in
                <Icon name="arrow" className="h-4 w-4" />
              </a>
            </section>
          ) : pending ? (
            <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="code-title">
              <p className="eyebrow !text-[11px]">Verify your email</p>
              <h1 id="code-title" className="mt-2 font-display text-3xl font-semibold">
                Enter your code
              </h1>
              <p className="mt-3 text-fg/75">
                We sent a 6-digit code to <strong>{pending}</strong>. Type it below to finish creating your account. The code works for {CODE_MINUTES} minutes.
              </p>
              <form onSubmit={verifyCode} noValidate className="mt-6">
                <Field id="reg-code" label="6-digit code" error={codeError}>
                  <input
                    id="reg-code"
                    name="code"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setCodeError("");
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="123456"
                    aria-invalid={codeError ? "true" : undefined}
                    aria-describedby={codeError ? "reg-code-error" : undefined}
                    className={`${field} text-center font-mono text-2xl tracking-[0.5em] ${codeError ? fieldError : ""}`}
                  />
                </Field>
                {codeNote && (
                  <p role="status" className="mt-3 text-sm font-semibold text-green-500">
                    {codeNote}
                  </p>
                )}
                <button type="submit" disabled={busy || code.length !== 6 || timer.expired} className="btn-primary mt-6 w-full justify-center text-base disabled:opacity-60">
                  {busy ? "Verifying..." : "Verify and finish"}
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
              </form>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-fg/10 pt-4 text-sm">
                <button type="button" onClick={resendCode} disabled={timer.wait > 0} className="font-semibold text-accent hover:underline disabled:opacity-60 disabled:no-underline">
                  {timer.wait > 0 ? `Send a new code (${timer.wait}s)` : "Send a new code"}
                </button>
                <button type="button" onClick={() => { timer.clear(); setPending(null); }} className="border-b border-accent pb-1 font-semibold text-fg">
                  Change email
                </button>
              </div>
            </section>
          ) : (
            <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="register-title">
              <p className="eyebrow !text-[11px]">New account</p>
              <h1 id="register-title" className="mt-2 font-display text-3xl font-semibold">
                Create your account
              </h1>
              <p className="mt-2 text-sm text-fg/70">
                For students and alumni. Fields are required unless marked optional. Registrar staff accounts are made by the Registrar&rsquo;s Office.
              </p>

              <form onSubmit={submit} noValidate className="mt-6">
                <Section title="Account information">
                  <Field id="reg-email" label="School email address" error={errors.email}>
                    <EmailInput {...props("email")} type="email" autoComplete="email" placeholder={SCHOOL_EMAIL_EXAMPLE} />
                  </Field>
                  <Field id="reg-confirmEmail" label="Confirm school email address" error={errors.confirmEmail}>
                    <EmailInput {...props("confirmEmail")} type="email" autoComplete="off" placeholder="Type it again" />
                  </Field>
                  <Field id="reg-password" label="Password" error={errors.password}>
                    <div className="relative">
                      <input {...props("password")} type={showPassword ? "text" : "password"} autoComplete="new-password" className={`${props("password").className} pr-20`} placeholder={`${MIN_PASSWORD}+ characters`} />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-pressed={showPassword}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-fg/[0.08] px-3 py-1.5 text-xs font-semibold transition hover:bg-fg/15"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <PasswordChecklist value={form.password} />
                  </Field>
                  <Field id="reg-confirm" label="Confirm password" error={errors.confirm}>
                    <input {...props("confirm")} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Type it again" />
                  </Field>
                  <Field id="reg-mobile" label="Mobile number" error={errors.mobile}>
                    <input {...props("mobile")} type="tel" autoComplete="tel" placeholder="09171234567" />
                  </Field>
                  <Field id="reg-phone" label="Phone number (optional)" error={errors.phone}>
                    <input {...props("phone")} type="tel" autoComplete="off" placeholder="e.g. (02) 8123 4567" />
                  </Field>
                </Section>

                <Section title="Personal information">
                  <Field id="reg-firstName" label="First name" error={errors.firstName}>
                    <input {...props("firstName")} type="text" autoComplete="given-name" placeholder="e.g. Maria" />
                  </Field>
                  <Field id="reg-middleName" label="Middle name (optional)">
                    <input {...props("middleName")} type="text" autoComplete="additional-name" placeholder="e.g. Reyes" />
                  </Field>
                  <Field id="reg-surname" label="Last name" error={errors.surname}>
                    <input {...props("surname")} type="text" autoComplete="family-name" placeholder="e.g. Dela Cruz" />
                  </Field>
                  <Field id="reg-suffix" label="Suffix (optional)">
                    <Select {...props("suffix")}>
                      {["", "Jr.", "Sr.", "II", "III", "IV", "V"].map((s) => (
                        <option key={s} value={s} className="text-black">
                          {s || "None"}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field id="reg-birthDate" label="Date of birth" error={errors.birthDate}>
                    <input {...props("birthDate")} type="date" autoComplete="bday" min="1900-01-01" max={today} />
                  </Field>
                  <Field id="reg-gender" label="Gender" error={errors.gender}>
                    <Select {...props("gender")}>
                      {["", "Female", "Male"].map((g) => (
                        <option key={g} value={g} className="text-black">
                          {g || "Choose one"}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </Section>

                <Section title="Educational information">
                  <div className="sm:col-span-2">
                    <p id="reg-status" className="text-sm font-semibold">
                      Program status
                    </p>
                    <div role="radiogroup" aria-labelledby="reg-status" className="mt-1.5 grid grid-cols-2 gap-1 rounded-2xl bg-fg/[0.06] p-1.5">
                      {statuses.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="radio"
                          aria-checked={form.role === t.id}
                          onClick={() => {
                            setForm((f) => ({ ...f, role: t.id }));
                            setErrors((er) => ({ ...er, yearGraduated: undefined }));
                          }}
                          className={`rounded-xl px-2 py-2.5 text-sm font-semibold transition ${
                            form.role === t.id ? "bg-tile text-tilefg shadow-lg shadow-fg/10 ring-1 ring-accent/45" : "text-fg/80 hover:text-fg"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Field id="reg-studentNumber" label="Student number" error={errors.studentNumber}>
                    <input {...props("studentNumber")} type="text" inputMode="numeric" autoComplete="off" maxLength={12} placeholder="e.g. 20190531" />
                  </Field>
                  <Field id="reg-admittedAs" label="Admitted as" error={errors.admittedAs}>
                    <Select {...props("admittedAs")}>{options(admissionTypes, "Choose one")}</Select>
                  </Field>
                  <div className="sm:col-span-2">
                    <Field id="reg-program" label="Program when admitted" error={errors.program}>
                      <Select {...props("program")}>{options(programs, "Choose a program")}</Select>
                    </Field>
                  </div>
                  {form.role === "alumni" && (
                    <Field id="reg-yearGraduated" label="Year graduated (college)" error={errors.yearGraduated}>
                      <Select {...props("yearGraduated")}>{options(years, "Choose a year")}</Select>
                    </Field>
                  )}
                  <div className="sm:col-start-1">
                    <Field id="reg-highSchool" label="High school graduated from" error={errors.highSchool}>
                      <input {...props("highSchool")} type="text" autoComplete="off" maxLength={120} placeholder="High school" />
                    </Field>
                  </div>
                  <Field id="reg-highSchoolYear" label="Year graduated (high school)" error={errors.highSchoolYear}>
                    <Select {...props("highSchoolYear")}>{options(years, "Choose a year")}</Select>
                  </Field>
                  <Field id="reg-elementary" label="Elementary school graduated from" error={errors.elementary}>
                    <input {...props("elementary")} type="text" autoComplete="off" maxLength={120} placeholder="Elementary school" />
                  </Field>
                  <Field id="reg-elementaryYear" label="Year graduated (elementary)" error={errors.elementaryYear}>
                    <Select {...props("elementaryYear")}>{options(years, "Choose a year")}</Select>
                  </Field>
                </Section>

                {errors.form && (
                  <p role="alert" className="mt-4 text-sm font-semibold text-red-500">
                    {errors.form}
                  </p>
                )}

                <button type="submit" disabled={busy} className="btn-primary mt-6 w-full justify-center text-base">
                  {busy ? "Creating account..." : "Create account"}
                  <Icon name="arrow" className="h-4 w-4" />
                </button>
                <p className="mt-3 text-center text-xs leading-snug text-fg/60">
                  By creating an account, you agree to our <TermsLink /> and <PrivacyLink>Privacy Statement</PrivacyLink>.
                </p>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-fg/10 pt-4 text-sm">
                <span className="text-fg/70">
                  Already have an account?{" "}
                  <a href="#sign-in" className="font-semibold text-accent hover:underline">
                    Sign in
                  </a>
                </span>
                <a href="#top" className="border-b border-accent pb-1 font-semibold text-fg">
                  Back to homepage
                </a>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}