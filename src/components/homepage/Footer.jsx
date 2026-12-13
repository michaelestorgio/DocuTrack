import React from "react";
import { Logo } from "../shared/Icons.jsx";
import { PrivacyLink } from "../shared/PrivacyNotice.jsx";
import { footer, registrar } from "../../data.js";

export default function Footer() {
  return (
    <footer className="band band-b relative border-t border-fg/10">
      <div className="absolute inset-x-0 top-0 h-px bg-brand-gradient" />

      <div className="mx-auto max-w-page px-6 pb-8 pt-14">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <Logo className="h-10 w-auto" />
              <span className="font-display text-xl font-bold">DocuTrack</span>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fg/60">{footer.blurb}</p>
          </div>

          <div>
            <p className="eyebrow !text-[11px]">Explore</p>
            <ul className="mt-5 space-y-3.5 text-sm">
              {footer.explore.map((label) => (
                <li key={label}>
                  <a
                    href={label === "Sign in" ? "#sign-in" : "#"}
                    className="text-fg/85 transition hover:text-accent"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow !text-[11px]">Registrar's Office</p>
            <div className="mt-5 space-y-2.5 text-sm text-fg/85">
              <p>
                College of St. Catherine
                <br />
                Quezon City
              </p>
              <p>{registrar.address}</p>
              <p className="break-words">{registrar.email}</p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-fg/10 pt-6 text-xs text-fg/50">
          <span>{footer.copyright}</span>
          <PrivacyLink className="text-fg/70 underline-offset-2 hover:text-accent hover:underline">
            Data Privacy Notice (RA 10173)
          </PrivacyLink>
        </div>
      </div>
    </footer>
  );
}