import React, { useState } from "react";

// unsend link with an are you sure step
export default function UnsendLink({ onUnsend }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const go = async () => {
    setBusy(true);
    const message = await onUnsend();
    setBusy(false);
    if (message) return setError(message);
    setAsking(false);
  };

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="text-xs font-semibold text-fg/55 hover:text-red-500 hover:underline">
        Unsend
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span className="text-fg/70">Unsend this message?</span>
      <button type="button" disabled={busy} onClick={go} className="font-semibold text-red-500 hover:underline disabled:opacity-50">
        {busy ? "Unsending…" : "Unsend"}
      </button>
      <button type="button" disabled={busy} onClick={() => { setAsking(false); setError(""); }} className="font-semibold text-fg/70 hover:underline">
        Keep
      </button>
      {error && <span className="text-red-500" role="alert">{error}</span>}
    </span>
  );
}