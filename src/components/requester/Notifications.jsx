import React, { useEffect, useState } from "react";
import ThemeToggle from "../shared/ThemeToggle.jsx";
import { DashboardShell } from "../shared/DashboardShell.jsx";
import { notifications } from "../../data.js";
import { getProfile } from "../../lib/supabase.js";
import { profileView } from "./myRequestsStore.js";
import ConfirmDialog from "../registrar/ConfirmDialog.jsx";
import { useNotifications, loadNotifications, markRead, deleteNotifications, unreadCount, whenLabel } from "./notificationsStore.js";
import ProfileMenu from "../shared/ProfileMenu.jsx";

export default function Notifications() {
  const [profile, setProfile] = useState(null);
  const user = profileView(profile);
  const { status, error, items } = useNotifications();
  const [message, setMessage] = useState("");
  const unread = unreadCount(items);
  const [deletingAll, setDeletingAll] = useState(false);
  const [deletingOne, setDeletingOne] = useState(null); // notification waiting for delete confirm

  useEffect(() => {
    let live = true;
    getProfile().then((p) => live && setProfile(p));
    return () => {
      live = false;
    };
  }, []);

  const open = async (n) => {
    if (!n.read) {
      const err = await markRead([n.id]);
      if (err) setMessage(err);
    }
  };

  const markAll = async () => {
    setMessage((await markRead()) || "");
  };

  const removeOne = async () => {
    const n = deletingOne;
    setDeletingOne(null);
    if (n) setMessage((await deleteNotifications([n.id])) || "");
  };
  const removeAll = async () => {
    setDeletingAll(false);
    setMessage((await deleteNotifications()) || "");
  };

  return (
    <DashboardShell active="Notifications">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm text-fg/65">{notifications.eyebrow}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            {notifications.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ThemeToggle />
          <ProfileMenu user={user} />
        </div>
      </header>

      <section className="glass mt-8 max-w-5xl rounded-[2rem] px-6 py-4 sm:px-10">
        {status === "ready" && items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fg/10 py-4">
            <p className="text-sm text-fg/65 tabular-nums" role="status" aria-live="polite">
              {unread === 0 ? "You are all caught up." : `${unread} unread`}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <button
                type="button"
                onClick={markAll}
                disabled={unread === 0}
                className="text-sm font-semibold hover:text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:no-underline"
              >
                Mark all as read
              </button>
              <button
                type="button"
                onClick={() => setDeletingAll(true)}
                className="text-sm font-semibold text-red-500 hover:underline"
              >
                Delete all ({items.length})
              </button>
            </div>
          </div>
        )}

        {message && (
          <p role="alert" className="py-3 text-sm text-red-500">
            {message}
          </p>
        )}

        {status === "error" ? (
          <p role="alert" className="py-10 text-center text-red-500">
            {error}{" "}
            <button type="button" onClick={loadNotifications} className="font-semibold underline">
              Try again
            </button>
          </p>
        ) : status !== "ready" ? (
          <p className="py-10 text-center text-fg/65" role="status">
            Loading…
          </p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-fg/65" role="status">
            No updates yet. We will tell you here when a request changes.
          </p>
        ) : (
          <ul>
            {items.map((n) => (
              <li key={n.id} className="flex items-start gap-3 border-b border-fg/10 last:border-b-0">
                <a
                  href={`#request-${n.ref}?from=notifications`}
                  onClick={() => open(n)}
                  className="flex min-w-0 flex-1 items-start gap-5 rounded-2xl py-6 transition hover:bg-fg/[0.04] sm:px-2"
                >
                  <span
                    className={`mt-2.5 h-3 w-3 shrink-0 rounded-full ${n.read ? "bg-fg/25" : "bg-gold"}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className={`block break-words text-lg leading-snug ${n.read ? "font-medium" : "font-semibold"}`}>
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.text}
                    </span>
                    <span className="mt-1.5 block text-fg/60">{whenLabel(n.createdAt)}</span>
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setDeletingOne(n)}
                  aria-label={`Delete notification: ${n.text}`}
                  className="mt-6 shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {deletingOne && (
        <ConfirmDialog title="Delete this notification?" confirmLabel="Delete" onConfirm={removeOne} onClose={() => setDeletingOne(null)}>
          <p className="break-words rounded-2xl bg-fg/[0.05] px-4 py-3 text-fg">{deletingOne.text}</p>
          <p>This notification will be deleted for good. Your request is not affected.</p>
        </ConfirmDialog>
      )}
      {deletingAll && (
        <ConfirmDialog title="Delete all notifications?" confirmLabel="Delete all" onConfirm={removeAll} onClose={() => setDeletingAll(false)}>
          <p>
            All <strong className="text-fg">{items.length}</strong> {items.length === 1 ? "notification" : "notifications"} will be deleted. Your requests are not
            affected, and you will get new notifications when a request changes.
          </p>
        </ConfirmDialog>
      )}
    </DashboardShell>
  );
}