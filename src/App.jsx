import React, { useEffect, useState } from "react";
import Navbar from "./components/homepage/Navbar.jsx";
import Hero from "./components/homepage/Hero.jsx";
import Documents from "./components/homepage/Documents.jsx";
import HowItWorks from "./components/homepage/HowItWorks.jsx";
import Monitoring from "./components/homepage/Monitoring.jsx";
import RegistrarInfo from "./components/homepage/RegistrarInfo.jsx";
import Footer from "./components/homepage/Footer.jsx";
import SignIn from "./components/homepage/SignIn.jsx";
import Register from "./components/homepage/Register.jsx";
import Dashboard from "./components/requester/Dashboard.jsx";
import NewRequest from "./components/requester/NewRequest.jsx";
import MyRequests from "./components/requester/MyRequests.jsx";
import RequestStatus from "./components/requester/RequestStatus.jsx";
import Notifications from "./components/requester/Notifications.jsx";
import Help from "./components/requester/Help.jsx";
import StaffOverview from "./components/registrar/StaffOverview.jsx";
import StaffRequests from "./components/registrar/StaffRequests.jsx";
import StaffManage from "./components/registrar/StaffManage.jsx";
import StaffMessages from "./components/registrar/StaffMessages.jsx";
import StaffAccounts from "./components/registrar/StaffAccounts.jsx";
import StaffRecycleBin from "./components/registrar/StaffRecycleBin.jsx";
import StaffRequestDetail from "./components/registrar/StaffRequestDetail.jsx";
import Settings from "./components/shared/Settings.jsx";

import SuperRecycleBin from "./components/superadmin/SuperRecycleBin.jsx";
import { getProfile, supabase } from "./lib/supabase.js";
import { setWorkspaceUser } from "./components/superadmin/workspace.js";
import { signInSuperadmin, isSuperadminSignedIn } from "./components/superadmin/session.js";

// superadmin pages need a superadmin sign-in
function SuperadminOnly({ children }) {
  const allowed = isSuperadminSignedIn();
  useEffect(() => {
    if (!allowed) window.location.replace("#sign-in");
  }, [allowed]);
  return allowed ? children : null;
}

// which account types can open a page
const allowedFor = (page, role) =>
  page === "settings"
    ? ["student", "alumni", "staff", "superadmin"].includes(role)
    : page.startsWith("superadmin")
    ? role === "superadmin"
    : page.startsWith("staff")
      ? role === "staff" || role === "superadmin"
      : role === "student" || role === "alumni";

// remember the profile from the last page, check again in background
let verified = null;
supabase?.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT" || event === "SIGNED_IN") verified = null;
});

// pages need a signed-in account of the right type
function RequireRole({ page, children }) {
  const [ok, setOk] = useState(() => !!verified && allowedFor(page, verified.role));
  useEffect(() => {
    let live = true;
    const known = verified && allowedFor(page, verified.role);
    if (known) setWorkspaceUser(verified);
    setOk(!!known);
    getProfile().then((profile) => {
      if (!live) return;
      verified = profile;
      const role = profile?.role ?? null;
      if (!allowedFor(page, role)) {
        setOk(false);
        return window.location.replace("#sign-in");
      }
      setWorkspaceUser(profile);
      if (role === "superadmin") signInSuperadmin();
      setOk(true);
    });
    return () => { live = false; };
  }, [page]);
  return ok ? children : null;
}

// simple hash router, anything else is home
function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

function pageOf(hash) {
  return hash === "#settings" ? "settings" : hash === "#sign-in" ? "sign-in" : hash === "#register" ? "register" : hash === "#dashboard" ? "dashboard" : hash === "#new-request" ? "new-request" : hash === "#my-requests" ? "my-requests" : hash === "#notifications" ? "notifications" : hash === "#help" ? "help" : hash.startsWith("#request-") ? "request-status" : hash === "#staff" ? "staff" : hash === "#staff-requests" ? "staff-requests" : hash === "#staff-messages" ? "staff-messages" : hash === "#staff-manage" ? "staff-manage" : hash === "#staff-accounts" ? "staff-accounts" : hash === "#staff-recycle" ? "staff-recycle" : hash.startsWith("#staff-request-") ? "staff-request" : hash === "#superadmin" ? "superadmin" : hash === "#superadmin-requests" ? "superadmin-requests" : hash === "#superadmin-messages" ? "superadmin-messages" : hash === "#superadmin-manage" ? "superadmin-manage" : hash === "#superadmin-accounts" ? "superadmin-accounts" : hash === "#superadmin-recycle" ? "superadmin-recycle" : hash.startsWith("#superadmin-request-") ? "superadmin-request" : "home";
}

function Pages({ hash }) {
  const page = pageOf(hash);

  // scroll to top or to the section in the hash
  useEffect(() => {
    if (page !== "home" || !hash) {
      window.scrollTo(0, 0);
      return;
    }
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  if (page === "sign-in") return <SignIn />;
  if (page === "register") return <Register />;
  if (page === "dashboard") return <Dashboard />;
  if (page === "new-request") return <NewRequest />;
  if (page === "my-requests") return <MyRequests />;
  if (page === "settings") return <Settings />;
  if (page === "help") return <Help />;
  if (page === "notifications") return <Notifications />;
  if (page === "staff") return <StaffOverview />;
  if (page === "staff-manage") return <StaffManage />;
  if (page === "staff-messages") return <StaffMessages />;
  if (page === "staff-accounts") return <StaffAccounts />;
  if (page === "staff-recycle") return <StaffRecycleBin />;
  if (page === "staff-requests") return <StaffRequests />;
  if (page === "staff-request") return <StaffRequestDetail reference={hash.slice("#staff-request-".length)} />;
  if (page === "superadmin") return <SuperadminOnly><StaffOverview key="super" /></SuperadminOnly>;
  if (page === "superadmin-requests") return <SuperadminOnly><StaffRequests key="super" /></SuperadminOnly>;
  if (page === "superadmin-messages") return <SuperadminOnly><StaffMessages key="super" /></SuperadminOnly>;
  if (page === "superadmin-manage") return <SuperadminOnly><StaffManage key="super" /></SuperadminOnly>;
  if (page === "superadmin-accounts") return <SuperadminOnly><StaffAccounts key="super" /></SuperadminOnly>;
  if (page === "superadmin-recycle") return <SuperadminOnly><SuperRecycleBin key="super" /></SuperadminOnly>;
  if (page === "superadmin-request") return <SuperadminOnly><StaffRequestDetail reference={hash.slice("#superadmin-request-".length)} /></SuperadminOnly>;
  if (page === "request-status") return <RequestStatus reference={hash.slice("#request-".length).split("?")[0]} from={new URLSearchParams(hash.split("?")[1] || "").get("from")} />;

  return (
    <div className="min-h-screen bg-ink text-fg">
      <Navbar />
      <main>
        <Hero />
        <Documents />
        <HowItWorks />
        <Monitoring />
        <RegistrarInfo />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  const hash = useHash();
  const page = pageOf(hash);
  const pages = <Pages hash={hash} />;
  if (page === "home" || page === "sign-in" || page === "register") return pages;
  return <RequireRole page={page}>{pages}</RequireRole>;
}