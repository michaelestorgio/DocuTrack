import React, { useEffect, useState } from "react";
import { supabase, passwordProblem } from "./lib/supabase.js";
import PasswordChecklist from "./components/PasswordChecklist.jsx";

export default function ResetPassword() {
  const [session, setSession] = useState(null);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (session && passwordProblem(value)) return setMessage(passwordProblem(value));
    const { error } = session
      ? await supabase.auth.updateUser({ password: value })
      : await supabase.auth.resetPasswordForEmail(value, { redirectTo: `${location.origin}/?reset=1` });
    // sign out so they use the new password to sign in
    if (session && !error) await supabase.auth.signOut({ scope: "local" });
    setMessage(error ? error.message : session ? "Password changed. You can sign in now." : "Check your email for the reset link.");
  };

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6 text-fg">
      <h1 className="font-display text-3xl font-semibold">{session ? "Set a new password" : "Reset password"}</h1>
      <input key={session ? "new" : "email"} type={session ? "password" : "email"} required
        value={value} onChange={(e) => setValue(e.target.value)} placeholder={session ? "New password" : "Your email"}
        className="rounded-2xl border border-fg/20 bg-fg/5 px-5 py-3" />
      {session && <PasswordChecklist value={value} className="!mt-0 text-sm" />}
      <button className="btn-primary justify-center">{session ? "Save password" : "Send reset link"}</button>
      <p role="status">{message}</p>
      <a
        href="/#sign-in"
        className="underline"
        onClick={async (e) => {
          e.preventDefault();
          if (session) await supabase.auth.signOut({ scope: "local" });
          location.assign("/#sign-in");
        }}
      >Back to sign in</a>
    </form>
  );
}