# DocuTrack (front end)

React + Tailwind CSS (Vite). Front end only, no backend.

```bash
npm install
npm run dev
```

- Copy lives in `src/data.js`.
- One component per section in `src/components/`.
- Colors, fonts and the brand gradient live in `tailwind.config.js`.
- Reusable classes (`btn-primary`, `glass`, `eyebrow`, grain overlay) live in `src/index.css`.

- Four themes (Green and gold, Dark yellow, Dark green, Light): tokens in `src/index.css`, swatch picker in `src/components/ThemeToggle.jsx` (saved in localStorage, Green and gold by default).
- Sign-in page: `src/components/SignIn.jsx` (opens at `#sign-in`, copy in `src/data.js`). Form submit is a stub, wire it to your backend.
- Requester dashboard: `src/components/Dashboard.jsx` (opens at `#dashboard` after Sign in, sample data in `src/data.js`). There is no login check yet.

## Folder layout

```
src/
├── App.jsx, main.jsx, index.css, data.js
├── assets/                       logo
└── components/
    ├── homepage/                 Navbar, Hero, Documents, HowItWorks, Monitoring, RegistrarInfo, Footer, SignIn
    ├── requester/                Dashboard, NewRequest, MyRequests, RequestStatus, Notifications, Help
    ├── registrar/                StaffOverview, StaffInsights, archiveStore.js, ConfirmDialog, StaffRequests, StaffRequestDetail, StaffManage, StaffAccounts, accountStore.js, StaffParts, staffStore.js, optionsStore.js
    └── shared/                   DashboardShell (sidebar + layout), Icons, ThemeToggle
```

## Recycle bin (registrar)

Deleting a request (Requests list or request page) or an option (Manage options) moves it to **Recycle bin**
(`#staff-recycle`) instead of erasing it. Each entry records who deleted it (name and staff ID) and the date and time.
**Restore** puts the item back where it was; **Delete forever** removes it from the bin for good. Right after a delete,
an **Undo** notice appears. State lives in `src/components/registrar/recycleStore.js`; swap it for backend calls
(a `deleted_at` and `deleted_by` column per record works well).

## Accounts (registrar)

**Accounts** (`#staff-accounts`, between Manage options and Recycle bin) lets the registrar register a sign-in for a
Student, Alumni or Registrar staff member: full name, ID number, email and a password (type one or press
**Generate password**). It checks for empty fields, a valid email, a password of at least 8 characters, and duplicate
ID numbers or emails. After registering, the password is shown once so it can be handed over. The list below the form
can be filtered by account type and searched.

**Delete** moves a Student or Alumni account to the recycle bin (Restore and Undo work like for requests). Registrar
staff accounts are protected and cannot be deleted, enforced in `accountStore.js` (`canDelete`) as well as in the UI.
State lives in `src/components/registrar/accountStore.js`; swap it for backend calls (hash passwords on the server
and enforce the staff rule there too). The sign-in page is still a stub and does not check these accounts yet.

## Superadmin (developer)

On the sign-in page choose **Registrar staff** and enter ID `SUPADMIN-0001` with the developer's password
(set in `src/components/superadmin/session.js`). It opens `#superadmin`.

So far it has **Overview**, **Requests** (including the request page) and **Manage options** (`#superadmin-manage`)
and **Accounts** (`#superadmin-accounts`), the same screens as the registrar's. On Manage options the superadmin can turn documents, purposes and
payment methods on or off, add, edit and delete them. Deletes are recorded under the superadmin's name and go to the
registrar's recycle bin.

Accounts works like the registrar's, with one difference: the superadmin can also **delete registrar staff accounts**
(`canDelete` in `accountStore.js`; the registrar still cannot). The superadmin's own ID is reserved and is not in the list.

## Superadmin recycle bin

**Recycle bin** (`#superadmin-recycle`, last in the superadmin menu) receives whatever the registrar deletes forever
(**Delete forever** or **Delete all** in the registrar's recycle bin). Each entry keeps who deleted it and when, plus who
deleted it forever and when. **Restore** puts the item in the registrar's recycle bin again, where it can be
restored as usual. **Delete forever** here is the only place anything is really erased. State lives in `recycleStore.js`
(`purgeEntry` and `purgeMany` forward to the superadmin; `sendBackToRegistrar`, `purgeFromSuperBin` and `purgeManyFromSuper` are the superadmin's actions); swap it for backend calls.

The check runs in the browser only and is not secure. Move it to a server before real use.
