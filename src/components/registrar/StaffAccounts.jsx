import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useRef, useState } from "react";
import { useSavedState } from "../../lib/useSavedState.js";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { StaffHeader, UndoNotice } from "./StaffParts.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import { usePaged, Pager } from "../shared/Pager.jsx";
import { getWorkspace } from "../superadmin/workspace.js";
import { signIn } from "../../data.js";
import { useAccounts, loadAccounts, addAccount, generatePassword, canDelete, canChangeEmail, changeEmail, roleLabel } from "./accountStore.js";
import PasswordChecklist from "../PasswordChecklist.jsx";
import { trashAccount, trashAccounts } from "./recycleStore.js";
import { useSelection, RowCheck, SelectBar, deleteSelectedClass } from "../shared/Selection.jsx";
import { formatWhen } from "./recycleStore.js";
import Select from "../shared/Select.jsx";
import StaffOnline, { useOnlineStaff } from "./StaffOnline.jsx";
import EmailInput from "../EmailInput.jsx";

const field =
  "w-full rounded-2xl border border-fg/20 bg-fg/[0.04] px-5 py-3 text-sm text-fg placeholder:text-fg/40 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";
const fieldError = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";

const roleTone = {
  student: "bg-leaf/20 text-fg",
  alumni: "bg-fg/10 text-fg/70",
  staff: "bg-accent/15 text-accent",
};

const empty = { role: signIn.roles[0].id, surname: "", firstName: "", middleName: "", suffix: "", email: "", password: "" };

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      ) : (
        hint && <p className="mt-2 text-xs text-fg/60">{hint}</p>
      )}
    </div>
  );
}

function RegisterForm({ onRegistered }) {
  // typed text survives a refresh. password is never saved
  const [saveKey] = useState(() => `${window.location.hash}:register-form`);
  const [form, setForm] = useState(() => ({ ...empty, ...JSON.parse(sessionStorage.getItem(saveKey)) }));
  useEffect(() => {
    sessionStorage.setItem(saveKey, JSON.stringify({ ...form, password: "" }));
  }, [saveKey, form]);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };
  const props = (key) => ({
    id: `acct-${key}`,
    value: form[key],
    onChange: set(key),
    "aria-invalid": errors[key] ? "true" : undefined,
    "aria-describedby": errors[key] ? `acct-${key}-error` : undefined,
    className: `${field} ${errors[key] ? fieldError : ""}`,
  });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await addAccount(form);
    setSaving(false);
    if (!res.ok) {
      setErrors(res.errors);
      document.getElementById(`acct-${Object.keys(res.errors)[0]}`)?.focus();
      return;
    }
    // keep the same account type so you can add several in a row
    setForm({ ...empty, role: form.role });
    setErrors({});
    setShowPassword(false);
    onRegistered(res.account, form.password);
  };

  return (
    <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="register-title">
      <p className="eyebrow !text-[11px]">New account</p>
      <h2 id="register-title" className="mt-2 font-display text-3xl font-semibold">
        Register a user account
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-fg/70">
        Create a sign-in for a student, an alumnus or alumna, or another member of the Registrar’s Office. Give them the
        password in person or by a secure channel.
      </p>

      <form onSubmit={submit} noValidate className="mt-6">
        <div role="radiogroup" aria-label="Account type" className="grid grid-cols-3 gap-1 rounded-2xl bg-fg/[0.06] p-1.5 sm:max-w-md">
          {signIn.roles.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={form.role === r.id}
              onClick={() => {
                setForm((f) => ({ ...f, role: r.id }));
                setErrors((x) => ({ ...x, role: undefined }));
              }}
              className={`rounded-xl px-2 py-2.5 text-sm font-semibold transition ${
                form.role === r.id ? "bg-tile text-tilefg shadow-lg shadow-fg/10 ring-1 ring-accent/45" : "text-fg/80 hover:text-fg"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field id="acct-surname" label="Surname" error={errors.surname}>
            <input {...props("surname")} type="text" autoComplete="off" placeholder="e.g. Santos" />
          </Field>
          <Field id="acct-firstName" label="First name" error={errors.firstName}>
            <input {...props("firstName")} type="text" autoComplete="off" placeholder="e.g. Maria" />
          </Field>
          <Field id="acct-middleName" label="Middle name (optional)" error={errors.middleName}>
            <input {...props("middleName")} type="text" autoComplete="off" placeholder="e.g. Reyes" />
          </Field>
          <Field id="acct-suffix" label="Suffix (optional)">
            <Select {...props("suffix")}>
              {["", "Jr.", "Sr.", "II", "III", "IV", "V"].map((s) => (
                <option key={s} value={s} className="text-black">
                  {s || "None"}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="acct-email" label="Email address" error={errors.email} hint="Status updates and password notices are sent here.">
            <EmailInput {...props("email")} type="email" autoComplete="off" placeholder="name@example.com" />
          </Field>
          <Field
            id="acct-password"
            label="Password"
            error={errors.password}
            hint={form.password ? undefined : "Share it with the person privately."}
          >
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-0 grow basis-56">
                <input {...props("password")} type={showPassword ? "text" : "password"} autoComplete="new-password" className={`${props("password").className} pr-20`} placeholder="Type or generate one" />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-fg/[0.08] px-3 py-1.5 text-xs font-semibold transition hover:bg-fg/15"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, password: generatePassword() }));
                  setErrors((x) => ({ ...x, password: undefined }));
                  setShowPassword(true);
                }}
                className="btn-outline shrink-0 !px-5 !py-3"
              >
                Generate password
              </button>
            </div>
            <PasswordChecklist value={form.password} />
          </Field>
        </div>

        {errors.form && (
          <p role="alert" className="mt-4 text-sm text-red-500">
            {errors.form}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="btn-primary !px-7 !py-3">
            {saving ? "Registering..." : "Register account"}
          </button>
          <button
            type="button"
            onClick={() => {
              setForm({ ...empty, role: form.role });
              setErrors({});
            }}
            className="btn-outline !px-6 !py-3"
          >
            Clear form
          </button>
        </div>
      </form>
    </section>
  );
}

// keys shown in fixed sections, or never shown
const SHOWN_KEYS = new Set([
  "id", "name", "surname", "firstName", "middleName", "suffix", "email", "role", "createdAt", "createdBy",
  "mobileNumber", "phoneNumber", "birthDate", "gender", "studentNumber", "yearGraduated", "programAdmitted",
  "admittedAs", "highSchool", "highSchoolYear", "elementarySchool", "elementaryYear",
]);
const HIDDEN_KEY = /pass|secret|token|hash/i;
const labelOf = (k) => k.replace(/([A-Z])/g, " $1").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
const dateOnly = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" }) : "");
const cap = (v) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : "");

// read-only view of one account. password is never shown
function AccountDetails({ account, onClose, onEmailChanged }) {
  const closeRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const startEdit = () => {
    setDraft(account.email || "");
    setErr("");
    setEditing(true);
  };
  const saveEmail = async (e) => {
    e.preventDefault();
    setBusy(true);
    const problem = await changeEmail(account.id, draft);
    setBusy(false);
    if (problem) return setErr(problem);
    setEditing(false);
    onEmailChanged(draft.trim().toLowerCase());
  };
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const a = account;
  const sections = [
    {
      title: "Account",
      rows: [
        ["Account type", roleLabel[a.role] || a.role],
        ["Email address", a.email],
        ["Registered by", a.createdBy?.name ? `${a.createdBy.name}${a.createdBy.id ? ` (${a.createdBy.id})` : ""}` : ""],
        ["Registered on", a.createdAt ? formatWhen(a.createdAt) : ""],
      ],
    },
    {
      title: "Personal",
      rows: [
        ["Surname", a.surname],
        ["First name", a.firstName],
        ["Middle name", a.middleName],
        ["Suffix", a.suffix],
        ["Birth date", dateOnly(a.birthDate)],
        ["Gender", cap(a.gender)],
      ],
    },
    {
      title: "Contact",
      rows: [
        ["Mobile number", a.mobileNumber],
        ["Phone number", a.phoneNumber],
      ],
    },
    {
      title: "School record",
      rows: [
        ["Student number", a.studentNumber],
        ["Program admitted", a.programAdmitted],
        ["Admitted as", a.admittedAs],
        ["Year graduated", a.yearGraduated],
        ["High school", a.highSchool],
        ["High school year", a.highSchoolYear],
        ["Elementary school", a.elementarySchool],
        ["Elementary year", a.elementaryYear],
      ],
    },
  ];
  // other things the server returns, except anything like a password
  const other = Object.entries(a)
    .filter(([k, v]) => !SHOWN_KEYS.has(k) && !HIDDEN_KEY.test(k) && v !== null && v !== undefined && typeof v !== "object")
    .map(([k, v]) => [labelOf(k), String(v)]);
  if (other.length) sections.push({ title: "Other", rows: other });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-view-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-fg/15 bg-ink p-6 text-fg shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow !text-[11px]">Account information</p>
            <h2 id="account-view-title" className="mt-2 break-words font-display text-2xl font-semibold">
              {a.name}
            </h2>
          </div>
          <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${roleTone[a.role] || ""}`}>
            {roleLabel[a.role] || a.role}
          </span>
        </div>

        {sections.map((sec) => (
          <section key={sec.title} className="mt-6" aria-label={sec.title}>
            <h3 className="eyebrow !text-[11px]">{sec.title}</h3>
            <dl className="mt-1 divide-y divide-fg/10 text-sm">
              {sec.rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-fg/60">{label}</dt>
                  <dd className="min-w-0 break-words">
                    {label === "Email address" && editing ? (
                      <form onSubmit={saveEmail} noValidate>
                        <label htmlFor="acct-new-email" className="sr-only">
                          New email address
                        </label>
                        <EmailInput
                          id="acct-new-email"
                          type="email"
                          value={draft}
                          onChange={(e) => {
                            setDraft(e.target.value);
                            setErr("");
                          }}
                          autoFocus
                          autoComplete="off"
                          aria-invalid={err ? "true" : undefined}
                          aria-describedby="acct-new-email-note"
                          className={`${field} !py-2 ${err ? fieldError : ""}`}
                        />
                        {err && (
                          <p role="alert" className="mt-2 text-sm text-red-500">
                            {err}
                          </p>
                        )}
                        <p id="acct-new-email-note" className="mt-2 text-xs text-fg/60">
                          Only change this after you have confirmed who the owner is. They will sign in with the new address. Their password stays the same.
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button type="submit" disabled={busy} className="btn-primary !px-5 !py-2 !text-sm">
                            {busy ? "Saving..." : "Save email"}
                          </button>
                          <button type="button" onClick={() => setEditing(false)} className="btn-outline !px-5 !py-2 !text-sm">
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {value || <span className="text-fg/40">Not provided</span>}
                        {label === "Email address" && canChangeEmail(a) && (
                          <button type="button" onClick={startEdit} className="text-sm font-semibold text-accent hover:underline">
                            Change
                          </button>
                        )}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
              {sec.title === "Account" && (
                <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="font-semibold text-fg/60">Password</dt>
                  <dd className="text-fg/50">Hidden for security</dd>
                </div>
              )}
            </dl>
          </section>
        ))}

        <div className="mt-6 flex justify-end">
          <button ref={closeRef} type="button" onClick={onClose} className="btn-outline !px-6 !py-3">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StaffAccounts() {
  const ws = getWorkspace();
  const accounts = useAccounts();
  const [filter, setFilter] = useSavedState("filter", "all", { account: true });
  const [query, setQuery] = useDraft("search", "");
  // shown once after registering so the registrar can pass on the password
  const [created, setCreated] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deletingPicked, setDeletingPicked] = useState(false);
  const [viewingId, setViewingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [savedTab, setTab] = useSavedState("tab", "register", { account: true });
  const tab = savedTab === "list" || savedTab === "online" ? savedTab : "register";
  const online = useOnlineStaff();
  useEffect(() => {
    loadAccounts().then(setLoadError);
  }, []);
  const tabs = [
    { id: "register", label: "Register account" },
    { id: "list", label: "Registered accounts", count: accounts.length },
    { id: "online", label: "Online accounts", count: online.rows?.filter((s) => s.online).length },
  ];
  // left and right arrow keys switch tabs
  const onTabKey = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : tabs.length - 1;
    const next = tabs[(tabs.findIndex((t) => t.id === tab) + step) % tabs.length];
    setTab(next.id);
    document.getElementById(`accounts-tab-${next.id}`)?.focus();
  };

  const confirmDelete = () => {
    const entry = trashAccount(toDelete.id);
    setNotice(
      entry
        ? { text: `${toDelete.name} was moved to the recycle bin.`, id: entry.id }
        : { text: "This account cannot be deleted." },
    );
    setToDelete(null);
  };

  const viewing = viewingId ? accounts.find((a) => a.id === viewingId) : null;
  const q = query.trim().toLowerCase();
  const rows = accounts.filter(
    (a) =>
      (filter === "all" || a.role === filter) &&
      (!q || [a.name, a.id, a.email, roleLabel[a.role]].some((v) => (v || "").toLowerCase().includes(q))),
  );
  const count = (id) => accounts.filter((a) => a.role === id).length;
  const paged = usePaged(rows, `${filter}|${query}`, 6);
  // only deletable accounts can be ticked (registrar staff are protected unless superadmin)
  const sel = useSelection(rows.filter(canDelete), paged.rows.filter(canDelete), (a) => a.id, accounts.filter(canDelete));

  const confirmDeletePicked = () => {
    const entries = trashAccounts(sel.rows.map((a) => a.id));
    setNotice(
      entries.length
        ? { text: `${entries.length} ${entries.length === 1 ? "account was" : "accounts were"} moved to the recycle bin.`, ids: entries.map((e) => e.id) }
        : { text: "These accounts cannot be deleted." },
    );
    sel.clear();
    setDeletingPicked(false);
  };

  return (
    <DashboardShell active="Accounts" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <StaffHeader eyebrow={ws.isSuper ? "Superadmin" : "Registrar admin"} title="Accounts">
        <a href={ws.base} className="btn-outline !px-6 !py-3">
          Back to overview
        </a>
      </StaffHeader>

      <p className="mt-6 max-w-2xl text-fg/70">
        Register the people who can sign in to DocuTrack. Only the Registrar’s Office and the superadmin can create accounts.{ws.isSuper && " As superadmin you can also delete registrar staff accounts."}
      </p>

      <UndoNotice notice={notice} setNotice={setNotice} />
      {loadError && (
        <p role="alert" className="mt-4 text-sm text-red-500">
          {loadError}
        </p>
      )}

      {created && (
        <div role="status" aria-live="polite" className="glass mt-6 flex flex-wrap items-start justify-between gap-3 rounded-2xl px-5 py-4 text-sm">
          <div className="min-w-0 break-words">
            <p>
              <strong>{created.account.name}</strong> ({roleLabel[created.account.role]}, {created.account.email}) can now sign in with their email address.
            </p>
            <p className="mt-1 text-fg/70">
              Password: <code className="rounded-md bg-fg/10 px-2 py-0.5 font-mono text-fg">{created.password}</code>. It is not shown again after you
              close this message, so pass it on first.
            </p>
          </div>
          <button type="button" onClick={() => setCreated(null)} aria-label="Dismiss" className="text-fg/60 hover:text-fg">
            ✕
          </button>
        </div>
      )}

      <div role="tablist" aria-label="Accounts" onKeyDown={onTabKey} className="mt-8 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              id={`accounts-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`accounts-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-5 py-3 text-sm font-semibold tabular-nums transition ${
                on ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
              }`}
            >
              {t.label}
              {t.count !== undefined && <> &middot; {t.count}</>}
            </button>
          );
        })}
      </div>

      {/* both panels stay mounted so a half-typed form is not lost */}
      <div role="tabpanel" id="accounts-panel-register" aria-labelledby="accounts-tab-register" hidden={tab !== "register"} className="mt-6">
        <RegisterForm onRegistered={(account, password) => setCreated({ account, password })} />
      </div>

      <div role="tabpanel" id="accounts-panel-list" aria-labelledby="accounts-tab-list" hidden={tab !== "list"} className="mt-6">
        <section className="glass rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8" aria-labelledby="accounts-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow !text-[11px]">Everyone with a sign-in</p>
              <h2 id="accounts-title" className="mt-2 font-display text-3xl font-semibold">
                Registered accounts
              </h2>
            </div>
            <div>
              <label htmlFor="acct-search" className="sr-only">
                Search accounts
              </label>
              <input
                id="acct-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, ID or email"
                className={`${field} sm:w-72`}
              />
            </div>
          </div>

          <div role="group" aria-label="Filter by account type" className="mt-5 flex flex-wrap gap-2">
            {[{ id: "all", label: "All", n: accounts.length }, ...signIn.roles.map((r) => ({ id: r.id, label: r.label, n: count(r.id) }))].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  filter === f.id ? "bg-brand-gradient text-onbrand" : "border border-fg/20 text-fg/80 hover:border-fg/50"
                }`}
              >
                {f.label} <span className="tabular-nums opacity-75">({f.n})</span>
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-fg/[0.04] px-6 py-6 text-center text-sm text-fg/65" role="status">
              No accounts match.
            </p>
          ) : (
            <>
            <SelectBar sel={sel} noun="accounts to delete">
              <button type="button" onClick={() => setDeletingPicked(true)} className={deleteSelectedClass}>
                Delete selected ({sel.count})
              </button>
            </SelectBar>
            <ul className="mt-2">
              {paged.rows.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-fg/10 py-4 last:border-b-0">
                  <div className="flex min-w-0 items-start gap-4">
                    {canDelete(a) ? <RowCheck sel={sel} item={a} label={`Select ${a.name}`} /> : <span className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    <div className="min-w-0">
                      <p className="font-semibold">{a.name}</p>
                      <p className="mt-1 break-words text-sm text-fg/65">
                        {a.email || a.id}
                      </p>
                      {a.createdAt && (
                        <p className="mt-1 text-xs text-fg/55">
                          Registered by {a.createdBy.name} ({a.createdBy.id}) · {formatWhen(a.createdAt)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`inline-block whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${roleTone[a.role]}`}>{roleLabel[a.role]}</span>
                    <button
                      type="button"
                      onClick={() => setViewingId(a.id)}
                      aria-label={`View ${a.name}`}
                      className="rounded-full border border-fg/25 px-4 py-1.5 text-sm font-semibold transition hover:border-fg/55"
                    >
                      View
                    </button>
                    {canDelete(a) ? (
                      <button
                        type="button"
                        onClick={() => setToDelete(a)}
                        aria-label={`Delete ${a.name}`}
                        className="text-sm font-semibold text-red-500 hover:underline"
                      >
                        Delete
                      </button>
                    ) : (
                      <span className="text-xs text-fg/55" title="Registrar staff accounts cannot be deleted">
                        Protected
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pager paged={paged} label="accounts" />
            </>
          )}
        </section>
      </div>
      <div role="tabpanel" id="accounts-panel-online" aria-labelledby="accounts-tab-online" hidden={tab !== "online"} className="mt-6">
        <StaffOnline {...online} />
      </div>
      {viewing && <AccountDetails account={viewing} onClose={() => setViewingId(null)} onEmailChanged={setViewingId} />}
      {deletingPicked && (
        <ConfirmDialog
          title={`Move ${sel.count} selected ${sel.count === 1 ? "account" : "accounts"} to the recycle bin?`}
          confirmLabel="Move selected to recycle bin"
          onConfirm={confirmDeletePicked}
          onClose={() => setDeletingPicked(false)}
        >
          <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {sel.rows.map((a) => (
              <li key={a.id}>
                <strong className="text-fg">{a.name}</strong> ({roleLabel[a.role]}, {a.id})
              </li>
            ))}
          </ul>
          <p>They will no longer be able to sign in. The other accounts stay.</p>
          {sel.rows.some((a) => a.role === "staff") && (
            <p className="text-red-500">
              This includes registrar staff accounts.
              {sel.rows.some((a) => String(a.id).toLowerCase() === String(getWorkspace().user.id).toLowerCase()) ? " One of them is your current sign-in, so you will be locked out until it is restored." : ""}
            </p>
          )}
          <p>
            Their requests are kept. Your name and the time are recorded.{" "}
            {ws.isSuper ? "Use Undo right after, or restore the accounts from the registrar’s recycle bin." : "You can restore the accounts from the recycle bin."}
          </p>
        </ConfirmDialog>
      )}
      {toDelete && (
        <ConfirmDialog title="Move this account to the recycle bin?" confirmLabel="Move to recycle bin" onConfirm={confirmDelete} onClose={() => setToDelete(null)}>
          <p>
            <strong className="text-fg">{toDelete.name}</strong> ({roleLabel[toDelete.role]}, {toDelete.id}) will no longer be able to sign in.
          </p>
          {toDelete.role === "staff" && (
            <p className="text-red-500">
              This is a registrar staff account.{String(toDelete.id).toLowerCase() === String(getWorkspace().user.id).toLowerCase() ? " It is the registrar’s current sign-in, so they will be locked out until you restore it." : ""}
            </p>
          )}
          <p>
            Their requests are kept. Your name and the time are recorded.{" "}
            {ws.isSuper ? "Use Undo right after, or restore the account from the registrar’s recycle bin." : "You can restore the account from the recycle bin."}
          </p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}