import React from "react";
import { useTheme, setTheme } from "../../lib/settings.js";

// the four themes
export const THEMES = [
  { id: "gold-green", label: "Green and gold", swatch: "linear-gradient(135deg,#0f3d29 50%,#e0b03c 50%)" },
  { id: "dark-gold", label: "Dark yellow", swatch: "linear-gradient(135deg,#0a0e0c 50%,#e0b03c 50%)" },
  { id: "dark-green", label: "Dark green", swatch: "linear-gradient(135deg,#0a0e0c 50%,#2eaa64 50%)" },
  { id: "light", label: "Light", swatch: "linear-gradient(135deg,#f2f7f1 50%,#e0b03c 50%)" },
];

// theme is saved in lib/settings.js
export default function ThemeToggle() {
  const theme = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="flex items-center gap-2.5 rounded-full border border-fg/20 px-3 py-2"
    >
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={theme === t.id}
          aria-label={t.label}
          title={t.label}
          onClick={() => setTheme(t.id)}
          className="swatch h-5 w-5 rounded-full ring-1 ring-fg/30"
          style={{ background: t.swatch }}
        />
      ))}
    </div>
  );
}