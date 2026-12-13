import React from "react";
import Select from "./Select.jsx";

// one dropdown instead of status tabs
export default function StatusFilter({ filters, value, onChange, count, id = "status-filter", label = "Filter by status", width = "sm:w-72" }) {
  return (
    <div className={`w-full ${width}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        name={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        searchable={false}
        className="glass w-full rounded-full border border-fg/20 px-5 py-3 text-sm font-semibold tabular-nums outline-none transition hover:border-fg/45 focus:ring-2 focus:ring-accent/40"
      >
        {filters.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label} &middot; {count(f.id)}
          </option>
        ))}
      </Select>
    </div>
  );
}