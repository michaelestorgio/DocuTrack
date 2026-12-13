import React, { useEffect, useRef } from "react";

// asks before something that cannot be undone
// focus starts on Cancel so a stray Enter does not confirm
export default function ConfirmDialog({ title, confirmLabel, onConfirm, onClose, children, confirmDisabled = false }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirmDisabled) onConfirm();
        }}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[2rem] border border-fg/15 bg-ink p-6 text-fg shadow-2xl sm:p-8"
      >
        <h2 id="confirm-title" className="font-display text-2xl font-semibold">
          {title}
        </h2>
        <div className="mt-3 space-y-3 leading-relaxed text-fg/70">{children}</div>
        <div className="mt-8 flex flex-wrap justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            className="rounded-full border border-fg/25 px-6 py-3 text-sm font-semibold transition hover:border-fg/50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={confirmDisabled}
            className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-onbrand transition hover:brightness-105 disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}