import { staff, dashboard } from "../../data.js";

// set after sign-in from the profile
let me = null;
// shown before the profile loads
const ROLE_LABEL = { superadmin: "Superadmin", staff: "Registrar", student: "Student", alumni: "Alumni" };
const nobody = { name: "", firstName: "there", initials: "", id: "", roleLabel: "" };
export function setWorkspaceUser(profile) {
  const parts = (profile?.full_name || "").trim().split(/\s+/).filter(Boolean);
  // initials from first name and surname
  const last = parts.slice(1).filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(p)).pop();
  me = parts.length
    ? {
        name: parts.join(" "),
        firstName: parts[0],
        initials: (parts[0][0] + (last ? last[0] : "")).toUpperCase(),
        id: profile.email,
        roleLabel: ROLE_LABEL[profile.role] || "",
      }
    : null;
}

// superadmin uses registrar pages, tells which side
export function getWorkspace() {
  const isSuper = window.location.hash.startsWith("#superadmin");
  if (!isSuper) {
    return { isSuper, base: "#staff", user: me || nobody, nav: staff.nav, office: staff.office, navLabel: "Staff" };
  }
  return {
    isSuper,
    base: "#superadmin",
    user: me || nobody,
    // same order as the registrar menu
    nav: [
      { label: "Overview", icon: "grid", href: "#superadmin" },
      { label: "Requests", icon: "list", href: "#superadmin-requests" },
      { label: "Messages", icon: "chat", href: "#superadmin-messages" },
      ...[["Manage options", "manage"], ["Accounts", "accounts"], ["Recycle bin", "recycle"]]
        .map(([label, page]) => {
          const item = staff.nav.find((n) => n.label === label);
          return item && { ...item, href: `#superadmin-${page}` };
        })
        .filter(Boolean),
    ],
    office: ["Superadmin", "Developer workspace", staff.office[2]],
    navLabel: "Superadmin",
  };
}
// menu and home page for an account type
// used by shared pages like Settings
export function workspaceForRole(role) {
  if (role === "superadmin") {
    const w = getWorkspace();
    // build the superadmin menu like getWorkspace does
    return {
      ...w,
      isSuper: true,
      base: "#superadmin",
      nav: [
        { label: "Overview", icon: "grid", href: "#superadmin" },
        { label: "Requests", icon: "list", href: "#superadmin-requests" },
      { label: "Messages", icon: "chat", href: "#superadmin-messages" },
        ...[["Manage options", "manage"], ["Accounts", "accounts"], ["Recycle bin", "recycle"]]
          .map(([label, page]) => {
            const item = staff.nav.find((n) => n.label === label);
            return item && { ...item, href: `#superadmin-${page}` };
          })
          .filter(Boolean),
      ],
      office: ["Superadmin", "Developer workspace", staff.office[2]],
      navLabel: "Superadmin",
    };
  }
  if (role === "staff") return { isSuper: false, base: "#staff", nav: staff.nav, office: staff.office, navLabel: "Staff" };
  return { isSuper: false, base: "#dashboard", nav: dashboard.nav, office: dashboard.office, navLabel: "Dashboard" };
}