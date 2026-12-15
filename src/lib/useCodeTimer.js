import { useEffect, useState } from "react";

// how long an emailed code works. The real limit is the "Email OTP Expiration" setting in Supabase
// (Authentication > Providers > Email), keep it at 600 seconds so it matches this number.
export const CODE_MINUTES = 10;
const RESEND_SECONDS = 60;

// remembers when the last code was sent (also after a page reload) and counts down
export function useCodeTimer(key) {
  const read = () => {
    try { return Number(sessionStorage.getItem(key)) || 0; } catch { return 0; }
  };
  const [sentAt, setSentAt] = useState(read);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!sentAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sentAt]);

  const start = () => {
    const t = Date.now();
    try { sessionStorage.setItem(key, String(t)); } catch { /* private mode, the timer just won't survive a reload */ }
    setSentAt(t);
    setNow(t);
  };
  const clear = () => {
    try { sessionStorage.removeItem(key); } catch { /* nothing to clean up */ }
    setSentAt(0);
  };
  const elapsed = sentAt ? Math.floor((now - sentAt) / 1000) : 0;
  return {
    start,
    clear,
    wait: sentAt ? Math.max(0, RESEND_SECONDS - elapsed) : 0, // seconds before a new code can be asked
    expired: !!sentAt && elapsed >= CODE_MINUTES * 60,
  };
}