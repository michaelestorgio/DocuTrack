import { clearDraftFiles } from "../../lib/useDraftFile.js";
import React, { useEffect, useState } from "react";
import { Icon, Logo } from "../shared/Icons.jsx";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { PrivacyLink } from "../shared/PrivacyNotice.jsx";
import { TermsLink } from "../shared/TermsOfUse.jsx";
import { signIn } from "../../data.js";
import { useSavedState } from "../../lib/useSavedState.js";
import { supabase, emailForId, getProfile, getRole, setRemember, signInWithId } from "../../lib/supabase.js";
import { signInSuperadmin } from "../superadmin/session.js";
import EmailInput from "../EmailInput.jsx";
import { schoolEmailOk, SCHOOL_EMAIL_ERROR, SCHOOL_EMAIL_EXAMPLE } from "../../lib/email.js";

const NO_EMAIL = "Enter your email address.";
const NO_SCHOOL_EMAIL = "Enter your school email address.";
const NO_PASSWORD = "Enter your password.";
const redField = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";

// fits one screen when it can and scrolls when it can't, sizes scale with window height
const v = (min, vh, max) => `clamp(${min}rem, ${vh}vh, ${max}rem)`;

const field =
  "w-full rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 text-base text-fg placeholder:text-fg/40 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";

export default function SignIn() {
  const [role, setRole] = useSavedState("role", signIn.roles[0].id);
  // ID number kept on refresh, password never saved
  const [userId, setUserId] = useSavedState("user-id", "");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const current = signIn.roles.find((r) => r.id === role);
  // errors shown under the email box
  const emailError = error === NO_EMAIL || error === NO_SCHOOL_EMAIL || error === SCHOOL_EMAIL_ERROR;

  // already signed in, go to dashboard
  useEffect(() => {
    let live = true;
    // clear half-filled registration form
    Object.keys(sessionStorage)
      .filter((k) => k.endsWith(":register-form") || k.startsWith("draft:"))
      .forEach((k) => sessionStorage.removeItem(k));
    clearDraftFiles();
    getProfile().then((profile) => {
      if (!live || !profile) return;
      if (profile.role === "superadmin") signInSuperadmin();
      window.location.replace(profile.role === "superadmin" ? "#superadmin" : profile.role === "staff" ? "#staff" : "#dashboard");
    });
    return () => {
      live = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // nothing is sent unless both fields are filled in. the email is checked first
    const typed = String(form.get("user-id")).trim();
    const elements = event.currentTarget.elements;
    if (!typed) {
      elements["user-id"].focus();
      return setError(role === "staff" ? NO_EMAIL : NO_SCHOOL_EMAIL);
    }
    // students and alumni sign in with the school email only. staff can use any email
    if (role !== "staff" && !schoolEmailOk(typed)) {
      elements["user-id"].focus();
      return setError(SCHOOL_EMAIL_ERROR);
    }
    if (!form.get("password")) {
      elements.password.focus();
      return setError(NO_PASSWORD);
    }
    if (!supabase) return setError("Sign-in is not set up yet. Add the Supabase keys to .env.local.");
    setBusy(true);
    setError("");
    setRemember(form.get("remember") === "on");
    const login = String(form.get("user-id")).trim();
    const password = String(form.get("password"));
    // sign in with email, no "@" works as old ID number
    const { error: failed } = login.includes("@")
      ? await supabase.auth.signInWithPassword({ email: login.toLowerCase(), password })
      : await signInWithId(login, password);
    const account = failed ? null : await getRole();
    setBusy(false);
    if (failed) return setError(failed.status === 400 ? "Wrong email address or password." : "Could not reach the server. Try again.");
    // superadmin uses "Registrar staff" tab
    const allowed = account === role || (role === "staff" && account === "superadmin");
    if (!allowed) {
      await supabase.auth.signOut({ scope: "local" });
      return setError("This account does not belong to the selected account type.");
    }
    sessionStorage.removeItem("#sign-in:user-id"); // don't leave it for next person
    if (account === "superadmin") signInSuperadmin();
    window.location.hash = account === "superadmin" ? "#superadmin" : role === "staff" ? "#staff" : "#dashboard";
  };

  return (
    <div className="min-h-[100dvh] bg-ink text-fg lg:grid lg:h-[100dvh] lg:grid-cols-2 lg:grid-rows-1 lg:overflow-hidden">
      {/* Left: brand panel (desktop only) */}
      <aside className="band band-a grain relative isolate hidden overflow-x-hidden overflow-y-auto px-14 lg:flex lg:min-h-0 lg:flex-col lg:justify-between lg:gap-6" style={{ paddingBlock: v(1, 4, 2.5) }}>
        {/* clipped box, so the glows never add a scrollbar */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="glow absolute -left-32 top-1/4 h-[460px] w-[460px] rounded-full bg-blob1/20 blur-[140px]" />
          <div className="glow absolute -bottom-32 right-0 h-[420px] w-[420px] rounded-full bg-blob2/20 blur-[140px]" />
        </div>

        <a href="#top" className="flex w-fit items-center gap-3">
          <Logo className="h-10 w-auto" />
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold text-fg">DocuTrack</span>
            <span className="block text-xs text-fg/60">College of St. Catherine · Quezon City</span>
          </span>
        </a>

        <div>
          <span className="inline-flex rounded-full border border-fg/15 bg-fg/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-accent backdrop-blur">
            {signIn.eyebrow}
          </span>
          <h1
            className="max-w-lg font-display font-semibold leading-[1.1] tracking-tight"
            style={{ marginTop: v(0.75, 3, 1.75), fontSize: v(1.875, 5.5, 3) }}
          >
            {signIn.headline[0]}
            <span className="grad-text">{signIn.headline[1]}</span>
          </h1>

          <ul className="flex flex-col" style={{ marginTop: v(1, 4, 2.5), gap: v(0.5, 2.2, 1.25) }}>
            {signIn.perks.map((perk) => (
              <li key={perk.icon} className="flex items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fg/[0.08] text-accent">
                  <Icon name={perk.icon} className="h-5 w-5" />
                </span>
                <span className="text-base text-fg/90">{perk.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-fg/55">{signIn.copyright}</p>
      </aside>

      {/* Right: form */}
      <main className="relative isolate flex min-h-[100dvh] flex-col overflow-x-hidden px-6 sm:px-14 lg:min-h-0 lg:overflow-y-auto" style={{ paddingBlock: v(0.5, 3, 1.5) }}>
        <div className="glow pointer-events-none absolute right-[-120px] top-[-80px] -z-10 h-[360px] w-[360px] rounded-full bg-blob1/15 blur-[130px]" />

        <div className="flex items-center justify-between lg:justify-end">
          <a href="#top" className="flex items-center gap-2 lg:hidden">
            <Logo className="h-8 w-auto" />
            <span className="font-display text-lg font-bold">DocuTrack</span>
          </a>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center pb-6 pt-4 lg:py-2">
          <h2 className="font-display font-semibold leading-tight" style={{ fontSize: v(1.4, 4.8, 2.25) }}>
            {signIn.title}
          </h2>
          <p className="leading-snug text-fg/65" style={{ marginTop: v(0.25, 1.2, 0.75), fontSize: v(0.8, 2, 1) }}>
            {signIn.intro}
          </p>

          <div
            role="tablist"
            aria-label="Account type"
            className="grid grid-cols-3 gap-1 rounded-2xl bg-fg/[0.06] p-1.5"
            style={{ marginTop: v(0.6, 3, 2) }}
          >
            {signIn.roles.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={role === r.id}
                onClick={() => {
                  setRole(r.id);
                  setError("");
                }}
                style={{ paddingBlock: v(0.35, 1.4, 0.75) }}
                className={`rounded-xl px-2 text-sm font-semibold transition ${
                  role === r.id ? "bg-tile text-tilefg shadow-lg shadow-fg/10 ring-1 ring-accent/45" : "text-fg/80 hover:text-fg"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} onChange={() => setError("")} className="flex flex-col" style={{ marginTop: v(0.6, 2.8, 1.75), gap: v(0.4, 2, 1.25) }}>
            <div>
              <label htmlFor="user-id" className="text-sm font-semibold">
                {role === "staff" ? "Email address" : "School email address"}
              </label>
              <EmailInput
                id="user-id"
                name="user-id"
                type="text"
                inputMode="email"
                autoComplete="username"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder={role === "staff" ? "you@example.com" : SCHOOL_EMAIL_EXAMPLE}
                style={{ paddingBlock: v(0.45, 1.6, 0.875) }}
                aria-invalid={emailError ? "true" : undefined}
                aria-describedby={emailError ? "sign-in-error" : undefined}
                className={`${field} mt-1.5 ${emailError ? redField : ""}`}
              />
              {emailError && (
                <p id="sign-in-error" role="alert" className="mt-2 text-sm font-semibold text-red-500">
                  {error}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="password" className="text-sm font-semibold">
                  Password
                </label>
                <a href="/?reset=1" className="text-sm font-semibold text-accent hover:underline">
                  Forgot password?
                </a>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  style={{ paddingBlock: v(0.45, 1.6, 0.875) }}
                  aria-invalid={error === NO_PASSWORD ? "true" : undefined}
                  aria-describedby={error === NO_PASSWORD ? "sign-in-error" : undefined}
                  className={`${field} pr-24 ${error === NO_PASSWORD ? redField : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-fg/[0.08] px-4 py-2 text-sm font-semibold transition hover:bg-fg/15"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && !emailError && (
              <p id="sign-in-error" role="alert" className="text-sm font-semibold text-red-500">
                {error}
              </p>
            )}

            <label className="flex cursor-pointer items-center gap-3 text-sm text-fg/80">
              <input name="remember" type="checkbox" className="h-5 w-5 rounded accent-accent" />
              Keep me signed in on this device
            </label>

            <button type="submit" disabled={busy} className="btn-primary w-full justify-center text-base"
              style={{ paddingBlock: v(0.6, 2, 1) }}>
              {busy ? "Signing in..." : "Sign in"}
              <Icon name="arrow" className="h-4 w-4" />
            </button>
            <p className="text-center text-xs leading-snug text-fg/60">
              By signing in, you agree to our <TermsLink /> and <PrivacyLink>Privacy Statement</PrivacyLink>.
            </p>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-fg/10 text-left" style={{ marginTop: v(0.5, 3, 2), paddingTop: v(0.4, 2, 1.25) }}>
            <a href="#top" className="inline-block border-b border-accent pb-1 text-sm font-semibold text-fg">
              Back to homepage
            </a>
            {role !== "staff" && (
              <span className="text-sm text-fg/70">
                No account yet?{" "}
                <a href="#register" className="font-semibold text-accent hover:underline">
                  Create one
                </a>
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}