import React, { useEffect, useState } from "react";
import { supabase, passwordProblem } from "./lib/supabase.js";
import PasswordChecklist from "./components/PasswordChecklist.jsx";
import EmailInput from "./components/EmailInput.jsx";
import { useCodeTimer, CODE_MINUTES } from "./lib/useCodeTimer.js";

// remembers where the code was sent, in case the page reloads while the user checks their email
const SENT_TO = "docutrack-reset-email";

export default function ResetPassword() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState(() => sessionStorage.getItem(SENT_TO) || "");
  const [sent, setSent] = useState(() => !!sessionStorage.getItem(SENT_TO));
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useCodeTimer("docutrack-reset-code-sent");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, []);

  const sendCode = async () => {
    // only an explicit "no" stops here, so reset still works if the check itself fails
    const { data: registered } = await supabase.rpc("email_registered", { p_email: email.trim() });
    if (registered === false) return setMessage("This email is not registered.");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/?reset=1` });
    if (error) return setMessage(error.message);
    sessionStorage.setItem(SENT_TO, email.trim());
    setSent(true);
    timer.start();
    setCode("");
    setMessage("We sent a code to your email. Check your inbox and spam folder.");
  };

  // a correct code signs the user in, so they can set a new password
  const checkCode = async () => {
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
    if (error) return setMessage("That code is wrong or has expired. Check the latest email or send a new code.");
    sessionStorage.removeItem(SENT_TO);
    timer.clear();
    setSession(data.session);
    setMessage("");
  };

  const savePassword = async () => {
    if (passwordProblem(password)) return setMessage(passwordProblem(password));
    if (password !== confirm) return setMessage("The two passwords do not match.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setMessage(error.message);
    // sign out so they use the new password to sign in
    await supabase.auth.signOut({ scope: "local" });
    setMessage("Password changed. You can sign in now.");
  };

  const run = async (action) => {
    setBusy(true);
    setMessage("");
    await action();
    setBusy(false);
  };
  const submit = (e) => {
    e.preventDefault();
    run(session ? savePassword : sent ? checkCode : sendCode);
  };
  const changeEmail = () => {
    sessionStorage.removeItem(SENT_TO);
    timer.clear();
    setSent(false);
    setCode("");
    setMessage("");
  };

  const base = "rounded-2xl border bg-fg/5 px-5 py-3 outline-none transition focus:ring-2";
  const ok = "border-fg/20 focus:border-accent focus:ring-accent/30";
  const bad = "border-red-500 focus:border-red-500 focus:ring-red-500/30";
  const field = `${base} ${ok}`;
  // the message is red when it is an error and green/neutral when it is a confirmation
  const isError = message && !/^(We sent|Password changed)/.test(message);
  const redIf = (cond) => `${base} ${cond ? bad : ok}`;
  const noMatch = confirm && confirm !== password;
  const pwError = session && password && passwordProblem(password);
  return (
    <form onSubmit={submit} className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6 text-fg">
      <h1 className="font-display text-3xl font-semibold">{session ? "Set a new password" : sent ? "Enter your code" : "Reset password"}</h1>
      {session ? (
        <>
          {[
            ["new", "New password", password, setPassword],
            ["confirm", "Confirm new password", confirm, setConfirm],
          ].map(([key, label, value, setValue]) => (
            <div key={key} className="relative">
              <input type={show ? "text" : "password"} required autoComplete="new-password" aria-label={label}
                aria-invalid={(key === "confirm" && noMatch) || (key === "new" && pwError) ? "true" : undefined}
                value={value} onChange={(e) => { setValue(e.target.value); setMessage(""); }} placeholder={label}
                className={`${redIf((key === "confirm" && noMatch) || (key === "new" && pwError))} w-full pr-20`} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-fg/[0.08] px-3 py-1.5 text-xs font-semibold transition hover:bg-fg/15">
                {show ? "Hide" : "Show"}
              </button>
            </div>
          ))}
          {noMatch && <p role="alert" className="-mt-2 text-sm text-red-500">The two passwords do not match.</p>}
          <PasswordChecklist value={password} className="!mt-0 text-sm" />
        </>
      ) : sent ? (
        <>
          <p className="break-words text-sm text-fg/70">Type the code from the email sent to {email.trim()}. The code works for {CODE_MINUTES} minutes.</p>
          {timer.expired && <p role="alert" className="text-sm font-semibold text-red-500">This code has expired. Send a new code.</p>}
          <input key="code" type="text" required inputMode="numeric" autoComplete="one-time-code" maxLength={10} aria-label="Code from the email"
            aria-invalid={isError ? "true" : undefined}
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setMessage(""); }} placeholder="Code"
            className={`${redIf(isError)} text-center text-2xl tracking-[0.3em]`} />
        </>
      ) : (
        <EmailInput key="email" type="email" required autoComplete="email" aria-label="Your email"
          aria-invalid={isError ? "true" : undefined}
          value={email} onChange={(e) => { setEmail(e.target.value); setMessage(""); }} placeholder="Your email" className={redIf(isError)} />
      )}
      <button disabled={busy || (!session && sent && timer.expired)} className="btn-primary justify-center disabled:opacity-60">
        {session ? "Save password" : sent ? "Verify code" : "Send code"}
      </button>
      {!session && sent && (
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <button type="button" disabled={busy || timer.wait > 0} onClick={() => run(sendCode)} className="underline disabled:opacity-60 disabled:no-underline">{timer.wait > 0 ? `Send a new code (${timer.wait}s)` : "Send a new code"}</button>
          <button type="button" onClick={changeEmail} className="underline">Use a different email</button>
        </div>
      )}
      <p role={isError ? "alert" : "status"} className={isError ? "text-sm font-semibold text-red-500" : ""}>{message}</p>
      <a
        href="/#sign-in"
        className="underline"
        onClick={async (e) => {
          e.preventDefault();
          sessionStorage.removeItem(SENT_TO);
          if (session) await supabase.auth.signOut({ scope: "local" });
          location.assign("/#sign-in");
        }}
      >Back to sign in</a>
    </form>
  );
}