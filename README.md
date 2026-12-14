## ✨ Features

### 📄 Document Requests
- Students and alumni can file requests for school documents, with a choice of document, number of copies (1–99), and purpose
- Every request gets a unique reference number (e.g. `DT-2026-00001`)
- Configurable fees and processing days per document, purpose, and payment option
- Optional file attachments for supporting documents
- Requesters can cancel a request and give a reason

### 🔄 Request Tracking
- Clear status pipeline: **Awaiting payment → Under review → Action needed → Processing → Ready for pick-up → Completed** (or **Cancelled**)
- Full audit trail of every status change, with who made it, when, and any note
- Correction notes when a request needs changes from the requester

### 💳 Payments
- GCash payment support (account name and number)
- Upload payment receipts, with a payment note field
- Request totals computed automatically

### 💬 Messaging
- Per-request chat between requesters and staff (send, edit, and unsend messages)
- Staff-to-staff direct messaging with read receipts
- Staff online/offline presence indicator

### 🔔 Notifications
- In-app notifications for request updates
- Automated status emails through an email outbox with retry tracking (pending → sending → sent/failed)

### ⭐ Feedback
- Requesters rate both the service and the system (1–5) with optional comments and survey answers

### 👤 Accounts & Roles
- Role-based access: **Student, Alumni, Staff, Superadmin**
- Detailed profiles (name, contact info, student number, program, graduation year, schools attended)
- Sign in with ID (custom login-by-ID flow)
- Staff and superadmin tools for managing accounts
- Self-service account management, including email change with verification code

### 🛠️ Admin & Management
- Manage selectable documents, purposes, and payment options (reorder, enable/disable, set fees)
- Editable Help / FAQ section
- School year management: open, close, save, and reopen school years, with per-year statistics (totals, documents, purposes, payments)
- Soft-delete with restore and permanent purge (recycle-bin style) for requests, accounts, options, FAQs, and feedback, with superadmin tracking

### 🎨 Personalization
- Theme options: Gold & Green, Dark Gold, Dark Green, Light
- Saved per-user preferences

### 🔐 Security
- Row Level Security enabled on every table
- Server-side logic in Supabase Edge Functions (`account-self`, `manage-accounts`, `login-id`, `send-status-email`)

## 🧰 Tech Stack
- **Backend:** Supabase (PostgreSQL, Auth, Edge Functions, Row Level Security)
- **Frontend:** React, Javascript, Tailwind