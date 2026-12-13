import React from "react";
import { MIN_PASSWORD } from "../lib/supabase.js";

// password rules, turn green when met
export const passwordChecks = (pw = "") => [
  { label: `At least ${MIN_PASSWORD} characters`, ok: pw.length >= MIN_PASSWORD },
  { label: "One uppercase letter (A-Z)", ok: /[A-Z]/.test(pw) },
  { label: "One number (0-9)", ok: /[0-9]/.test(pw) },
  { label: "One special character (! @ # $ %)", ok: /[^A-Za-z0-9\s]/.test(pw) },
];

export default function PasswordChecklist({ value, className = "" }) {
  if (!value) return null;
  return (
    <ul className={`mt-2 space-y-1 text-xs font-medium ${className}`} aria-live="polite">
      {passwordChecks(value).map((c) => (
        <li key={c.label} className={`flex items-center gap-1.5 transition-colors ${c.ok ? "text-green-500" : "text-red-500"}`}>
          <span aria-hidden="true" className="inline-block w-3 text-center">{c.ok ? "✓" : "✗"}</span>
          {c.label}
          <span className="sr-only">{c.ok ? " (met)" : " (not met)"}</span>
        </li>
      ))}
    </ul>
  );
}