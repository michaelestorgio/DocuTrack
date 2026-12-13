import React from "react";
import Select from "./Select.jsx";

// one dropdown instead of status tabs
export default function StatusFilter({ filters, value, onChange, count }) {
  return (
    <div className="w-full sm:w-72">
      <label htmlFor="status-filter" className="sr-only">
        Filter by status
      </label>
      <Select
        id="status-filter"
        name="status-filter"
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