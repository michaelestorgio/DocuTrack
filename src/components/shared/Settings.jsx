import { useDraft } from "../../lib/useDraft.js";
import React, { useEffect, useState } from "react";
import { DashboardShell } from "./DashboardShell.jsx";
import ProfileMenu from "./ProfileMenu.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import { InfoTab, EmailTab, PasswordTab, ROLE_LABEL } from "./AccountForms.jsx";
import { getProfile } from "../../lib/supabase.js";
import { callSelf, notifyProfileChanged } from "../../lib/accountSelf.js";
import { setWorkspaceUser, workspaceForRole } from "../superadmin/workspace.js";

const PILL_ROLE = { superadmin: "Superadmin", staff: "Registrar", student: "Student", alumni: "Alumni" };

const show = (v) => (v === null || v === undefined || String(v).trim() === "" ? null : String(v));

const longDate = (v) => {
  if (!v) return null;
  // read date as that day, no timezone shift
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
};

// one label and value
function Item({ label, value, wide }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-fg/55">{label}</dt>
      <dd className={`mt-1 break-words text-sm ${value ? "font-semibold text-fg" : "text-fg/45"}`}>{value || "Not set"}</dd>
    </div>
  );
}

function Group({ title, children }) {
  return (
    <section className="mt-8 first:mt-0">
      <h3 className="eyebrow !text-[11px]">{title}</h3>
      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

// account info, read-only
function InfoView({ profile, memberSince, onEdit }) {
  const isLearner = profile.role === "student" || profile.role === "alumni";
  return (
    <div>
      <Group title="Personal">
        <Item label="Surname" value={show(profile.surname)} />
        <Item label="First name" value={show(profile.firstName)} />
        <Item label="Middle name" value={show(profile.middleName)} />
        <Item label="Suffix" value={show(profile.suffix)} />
        <Item label="Date of birth" value={longDate(profile.birthDate)} />
        <Item label="Gender" value={show(profile.gender)} />
      </Group>

      <Group title="Contact">
        <Item label="Email address" value={show(profile.email)} wide />
        <Item label="Mobile number" value={show(profile.mobileNumber)} />
        <Item label="Phone number" value={show(profile.phoneNumber)} />
      </Group>

      {isLearner && (
        <Group title="School record">
          <Item label="Student number" value={show(profile.studentNumber)} />
          <Item label="Admitted as" value={show(profile.admittedAs)} />
          <Item label="Program when admitted" value={show(profile.programAdmitted)} wide />
          {profile.role === "alumni" && <Item label="Year graduated (college)" value={show(profile.yearGraduated)} />}
          <Item label="High school graduated from" value={show(profile.highSchool)} />
          <Item label="Year graduated (high school)" value={show(profile.highSchoolYear)} />
          <Item label="Elementary school graduated from" value={show(profile.elementarySchool)} />
          <Item label="Year graduated (elementary)" value={show(profile.elementaryYear)} />
        </Group>
      )}

      <Group title="Account">
        <Item label="Account type" value={ROLE_LABEL[profile.role]} />
        <Item label="Member since" value={longDate(memberSince)} />
      </Group>

      <div className="mt-8 flex justify-end">
        <button type="button" onClick={onEdit} className="btn-primary !px-7 !py-3">
          Edit information
        </button>
      </div>
    </div>
  );
}

const TABS = [
  { id: "info", label: "Account information" },
  { id: "email", label: "Email" },
  { id: "password", label: "Password" },
];

// Settings page for every account type
export default function Settings() {
  const [profile, setProfile] = useState(null);
  const [memberSince, setMemberSince] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useDraft("settings-tab", "info");
  const [editing, setEditing] = useDraft("settings-editing", false);
  const [flash, setFlash] = useState("");
  // students and alumni keep the school email they registered with
  const learner = profile?.role === "student" || profile?.role === "alumni";
  const tabs = learner ? TABS.filter((t) => t.id !== "email") : TABS;
  useEffect(() => {
    if (learner && tab === "email") setTab("info");
  }, [learner, tab]);

  useEffect(() => {
    let live = true;
    callSelf({ action: "get" }).then((res) => {
      if (!live) return;
      if (res.profile) setProfile(res.profile);
      else setLoadError(res.error || "Could not load your account.");
    });
    // get sign-up date from the profile row
    getProfile().then((p) => live && setMemberSince(p?.created_at || null));
    return () => {
      live = false;
    };
  }, []);

  // keep the workspace store up to date
  const refreshEverywhere = async () => {
    const fresh = await getProfile();
    if (fresh) setWorkspaceUser(fresh);
    notifyProfileChanged();
  };
  const reloadProfile = async () => {
    const res = await callSelf({ action: "get" });
    if (res.profile) setProfile(res.profile);
    refreshEverywhere();
  };

  const onTabKey = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    setTab(next.id);
    document.getElementById(`set-tab-${next.id}`)?.focus();
  };

  if (!profile) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink px-6 text-fg">
        {loadError ? (
          <div className="text-center">
            <p role="alert" className="text-sm text-red-500">
              {loadError}
            </p>
            <a href="#sign-in" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">
              Back to sign in
            </a>
          </div>
        ) : (
          <p role="status" className="text-sm text-fg/60">
            Loading...
          </p>
        )}
      </div>
    );
  }

  const ws = workspaceForRole(profile.role);
  const initials = ((profile.firstName || "")[0] || "") + ((profile.surname || "")[0] || "");

  return (
    <DashboardShell active="" nav={ws.nav} office={ws.office} navLabel={ws.navLabel}>
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <a href={ws.base} className="text-sm font-semibold text-accent hover:underline">
            &larr; Back to {profile.role === "student" || profile.role === "alumni" ? "dashboard" : "overview"}
          </a>
          <p className="eyebrow mt-4">My account</p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">Settings</h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <ProfileMenu user={{ initials: initials.toUpperCase() || "?", name: profile.fullName, roleLabel: PILL_ROLE[profile.role] || "" }} />
        </div>
      </header>

      <div className="glass mt-8 flex flex-wrap items-center gap-5 rounded-[2rem] p-6">
        <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-gradient text-xl font-bold text-onbrand">
          {initials.toUpperCase() || "?"}
        </span>
        <div className="min-w-0">
          <p className="break-words font-display text-2xl font-semibold">{profile.fullName}</p>
          <p className="mt-1 break-all text-sm text-fg/70">{profile.email}</p>
        </div>
        <span className="rounded-full bg-accent/15 px-4 py-1.5 text-sm font-semibold text-accent sm:ml-auto">{ROLE_LABEL[profile.role]}</span>
      </div>

      <div className="glass mt-6 rounded-[2rem] p-4 min-[420px]:p-6 sm:p-8">
        <div role="tablist" aria-label="Settings" onKeyDown={onTabKey} className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              id={`set-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`set-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                tab === t.id ? "border-transparent bg-brand-gradient text-onbrand" : "border-fg/20 hover:border-fg/45"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* keep all panels mounted */}
        <div role="tabpanel" id="set-panel-info" aria-labelledby="set-tab-info" hidden={tab !== "info"} className="mt-8">
          {flash && (
            <p role="status" className="mb-6 rounded-2xl bg-leaf/20 px-4 py-3 text-sm font-semibold">
              {flash}
            </p>
          )}
          {editing ? (
            <InfoTab
              profile={profile}
              onCancel={() => setEditing(false)}
              onSaved={(p) => {
                setProfile((old) => ({ ...old, ...p }));
                setEditing(false);
                setFlash("Your information was saved.");
                refreshEverywhere();
              }}
            />
          ) : (
            <InfoView
              profile={profile}
              memberSince={memberSince}
              onEdit={() => {
                setFlash("");
                setEditing(true);
              }}
            />
          )}
        </div>
        {!learner && (
          <div role="tabpanel" id="set-panel-email" aria-labelledby="set-tab-email" hidden={tab !== "email"} className="mt-8">
            <EmailTab profile={profile} onChanged={reloadProfile} />
          </div>
        )}
        <div role="tabpanel" id="set-panel-password" aria-labelledby="set-tab-password" hidden={tab !== "password"} className="mt-8">
          <PasswordTab />
        </div>
      </div>
    </DashboardShell>
  );
}