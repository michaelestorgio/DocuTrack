// all text lives here, easy to edit

export const navLinks = [
  { label: "Documents", href: "#documents" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Track a request", href: "#monitoring" },
  { label: "Registrar", href: "#registrar" },
];

export const sampleRequest = {
  eyebrow: "Sample request",
  title: "Transcript of Records",
  status: "Processing",
  meta: "DT-2026-00418 · Filed Nov 12, 2026",
  steps: [
    { title: "Submitted", note: "Nov 12 · 9:41 AM", state: "done" },
    { title: "Under review", note: "Nov 13 · 2:15 PM", state: "done" },
    { title: "Awaiting payment", note: "Payment confirmed · Nov 14 · 10:30 AM", state: "done" },
    { title: "Processing", note: "Records are being prepared and signed", state: "current" },
    { title: "Ready for pick-up", note: "You will get an email", state: "todo" },
  ],
};

export const features = [
  { icon: "phone", text: "File a request from your phone or computer" },
  { icon: "bell", text: "Email alerts at every status change" },
  { icon: "lock", text: "Secure login with your email address" },
  { icon: "home", text: "Claim your document at the Registrar's Office" },
];

export const documents = [
  {
    icon: "transcript",
    title: "Transcript of Records",
    text: "Official record of your subjects, units and grades for transfer, employment or board exams.",
  },
  {
    icon: "file",
    title: "Certificate of Enrollment",
    text: "Proof that you are currently enrolled, with your program, year level and term.",
  },
  {
    icon: "shield",
    title: "Good Moral Certificate",
    text: "Certification of good standing for scholarships, applications and employment.",
  },
  {
    icon: "chart",
    title: "Certification of Grades",
    text: "A signed list of your grades for a specific term, when you do not need the full transcript.",
  },
  {
    icon: "exit",
    title: "Honorable Dismissal",
    text: "Clearance papers for students transferring to another school.",
  },
  {
    icon: "award",
    title: "Diploma and Graduation Certification",
    text: "Certified true copies and certifications for graduates and alumni.",
  },
];

export const steps = [
  {
    title: "Sign in",
    text: "Use your email address and password. Students and alumni can create an account in a minute.",
  },
  {
    title: "Fill in the request",
    text: "Choose the document, number of copies, then attach any required files.",
  },
  {
    title: "Track the status",
    text: "Staff review your request first. Once it is approved you pay, and your reference number shows where it is and what happens next.",
  },
  {
    title: "Pick it up",
    text: "When the status turns to Ready for pick-up, bring your ID and reference number to the Registrar.",
  },
];

export const statuses = [
  { label: "Under review", tone: "mist", text: "Staff are checking your request and requirements." },
  {
    label: "Awaiting payment",
    tone: "gold",
    text: "Your request is approved. Pay the document fee. If you chose GCash, send the receipt screenshot here.",
  },
  { label: "Processing", tone: "gold", text: "The document is being prepared, printed and signed." },
  { label: "Ready for pick-up", tone: "green", text: "Claim it at the Registrar’s Office with a valid ID." },
  {
    label: "Action needed",
    tone: "red",
    text: "A requirement is missing. Upload it to keep your request moving.",
  },
];

export const registrar = {
  eyebrow: "Registrar's Office",
  title: "College of St. Catherine, Quezon City",
  address: "362 Quirino Highway, Sangandaan, Quezon City",
  hours: "Monday to Friday, 8:00 AM to 5:00 PM; Saturday, 8:00 AM to 2:00 PM",
  email: "registrar@cscqc.edu.ph",
  phone: "(02) 8330-4883 / (02) 8330-3620",
};

// Data Protection Officer shown in the Data Privacy Notice
// fill in the name and email once the school confirms its DPO, the notice falls back to the Registrar email
export const dpo = {
  name: "",
  email: "",
};

// shown on homepage and Help page
export const contactRows = [
  ["Address", registrar.address],
  ["Office hours", registrar.hours],
  ["Registrar email", registrar.email],
  ["Phone", registrar.phone],
];

export const checklist = {
  eyebrow: "Before you request",
  title: "Have these ready",
  items: [
    "Your full name and enrolled program",
    "A valid ID for pick-up",
    "A scanned authorization letter if someone else will claim it",
  ],
};

export const footer = {
  blurb: "A web-based document request and monitoring system for College of St. Catherine Quezon City.",
  explore: ["Documents", "How it works", "Track a request", "Sign in"],
  copyright: "© 2026 College of St. Catherine Quezon City. All rights reserved.",
};

export const signIn = {
  eyebrow: "Registrar's Office \u00b7 Online",
  headline: ["Sign in to request and ", "follow your documents."],
  perks: [
    { icon: "clock", text: "See the status of every request in one place." },
    { icon: "bell", text: "Get email alerts when the status changes." },
    { icon: "card", text: "Pay the document fee at the Registrar\u2019s Office when you claim it." },
  ],
  title: "Let\u2019s get your documents moving",
  intro: "Use your email address and password to request documents and track them.",
  roles: [
    { id: "student", label: "Student", idLabel: "Student ID number", placeholder: "e.g. 20230148" },
    { id: "alumni", label: "Alumni", idLabel: "Former student number", placeholder: "e.g. 20190531" },
    { id: "staff", label: "Registrar staff", idLabel: "Staff ID number", placeholder: "Enter your staff ID" },
  ],
  copyright: "\u00a9 2026 College of St. Catherine Quezon City",
};

// sample data for requester dashboard, replace with backend
export const dashboard = {
  date: "Monday, November 16, 2026",
  greeting: "Good evening",
  nav: [
    { label: "Dashboard", icon: "grid", href: "#dashboard" },
    { label: "New request", icon: "plus", href: "#new-request" },
    { label: "My requests", icon: "list", href: "#my-requests" },
    { label: "Notifications", icon: "bell", href: "#notifications" },
    { label: "Help", icon: "help", href: "#help" },
  ],
  office: ["Registrar\u2019s Office", "College of St. Catherine,", "Quezon City"],
  stats: [
    { label: "Total requests", value: 7, icon: "file", tone: "green" },
    { label: "In progress", value: 3, icon: "clock", tone: "gold" },
    { label: "Ready for pick-up", value: 1, icon: "check", tone: "green" },
    { label: "Completed", value: 3, icon: "checkcircle", tone: "green" },
  ],
  latest: {
    eyebrow: "Latest active request",
    title: "Transcript of Records \u00b7 2 copies",
    meta: "DT-2026-00418",
    status: "Processing",
    steps: [
      { title: "Submitted", note: "Nov 12 \u00b7 9:41 AM", state: "done" },
      { title: "Reviewed", note: "Nov 13 \u00b7 2:15 PM", state: "done" },
      { title: "Processing", note: "Started today \u00b7 8:05 AM", state: "current" },
      { title: "Ready for pick-up", note: "Waiting", state: "todo" },
    ],
    update: "Last update by Registrar staff: records verified, signatures in progress.",
  },
};

// options for the "New request" form, replace submit with backend call
export const newRequest = {
  eyebrow: "Step by step",
  title: "New request",
  // fee in pesos per copy, days = working days (sample values)
  documents: [
    { title: "Transcript of Records", text: "Official record of subjects, units and grades.", fee: 150, days: 7 },
    { title: "Certificate of Enrollment", text: "Proof of current enrollment, program and term.", fee: 50, days: 2 },
    { title: "Good Moral Certificate", text: "Certification of good standing.", fee: 50, days: 3 },
    { title: "Certification of Grades", text: "Signed list of grades for one term.", fee: 75, days: 3 },
    { title: "Honorable Dismissal", text: "Clearance papers for transferring students.", fee: 100, days: 5 },
    { title: "Diploma and Graduation Certification", text: "Certified copies for graduates and alumni.", fee: 200, days: 10 },
  ],
  attachmentHint: "Required: upload a scanned school ID or valid ID. PDF, JPG or PNG, up to 5 MB.",
  payments: [
    { id: "office", title: "Pay the document fee at the registrar's office", text: "Pay the document fee when you claim it.", short: "Registrar\u2019s Office" },
  ],
};

// sample request history, replace with backend
// group: "progress" | "ready" | "completed", tone = badge color
export const myRequests = {
  eyebrow: "Everything you have filed",
  title: "My requests",
  searchPlaceholder: "Search by reference or document",
  filters: [
    { id: "all", label: "All" },
    { id: "progress", label: "In progress" },
    { id: "awaiting", label: "Awaiting payment" },
    { id: "review", label: "Under review" },
    { id: "processing", label: "Processing" },
    { id: "ready", label: "Ready" },
    { id: "completed", label: "Completed" },
    { id: "delayed", label: "Delayed" },
    { id: "cancelled", label: "Cancelled" },
  ],
  items: [
    { ref: "DT-2026-00431", doc: "Good Moral Certificate", copies: 1, filed: "Nov 16", status: "Awaiting payment", tone: "gold", group: "progress" },
    { ref: "DT-2026-00418", doc: "Transcript of Records", copies: 2, filed: "Nov 12", status: "Processing", tone: "gold", group: "progress" },
    { ref: "DT-2026-00406", doc: "Certificate of Enrollment", copies: 1, filed: "Nov 09", status: "Ready for pick-up", tone: "green", group: "ready" },
    { ref: "DT-2026-00391", doc: "Good Moral Certificate", copies: 1, filed: "Nov 04", status: "Completed", tone: "neutral", group: "completed" },
    { ref: "DT-2026-00377", doc: "Honorable Dismissal", copies: 1, filed: "Oct 28", status: "Action needed", tone: "red", group: "progress" },
    { ref: "DT-2026-00352", doc: "Certification of Grades", copies: 1, filed: "Oct 21", status: "Completed", tone: "neutral", group: "completed" },
    { ref: "DT-2026-00340", doc: "Certificate of Enrollment", copies: 2, filed: "Oct 02", status: "Completed", tone: "neutral", group: "completed" },
  ],
};

// how far each status is through the four stages
// stage = current stage index (5 = all done)
export const requestStages = ["Submitted", "Under review", "Awaiting payment", "Processing", "Ready for pick-up"];
export const statusFlow = {
  "Under review": {
    stage: 1,
    note: "Staff are checking your request and requirements.",
    next: { title: "Awaiting payment", text: "If everything is in order, staff approve your request and tell you how to pay. We send you an email when it moves forward." },
  },
  "Awaiting payment": {
    stage: 2,
    note: "Your request is approved. Pay the document fee so staff can start preparing it.",
    next: { title: "Processing", text: "Once staff confirm your payment, they start preparing your document. We send you an email when it moves forward." },
  },
  "Action needed": {
    stage: 1,
    note: "Staff need a corrected file from you. Read the message below and upload it.",
    next: { title: "Awaiting payment", text: "After you send what is missing, staff finish the review and then tell you how to pay." },
  },
  Processing: {
    stage: 3,
    note: "The document is being prepared, printed and signed.",
    next: { title: "Ready for pick-up", text: "When staff finish signing your documents, the status changes and we send you an email. Bring a valid ID and your reference number to the Registrar’s Office." },
  },
  "Ready for pick-up": {
    stage: 4,
    note: "Your document is ready. Claim it at the Registrar’s Office.",
    next: { title: "Claim your document", text: "Bring a valid ID and your reference number to the Registrar’s Office during office hours." },
  },
  Completed: {
    stage: 5,
    note: "",
    next: { title: "Completed", text: "This request is finished and the document was claimed. You can file a new request any time." },
  },
};

// sample notifications, replace with backend
export const notifications = {
  eyebrow: "Updates from the Registrar",
  title: "Notifications",
  items: [
    { ref: "DT-2026-00418", text: "DT-2026-00418 moved to Processing", when: "Today \u00b7 8:05 AM", unread: true },
    { ref: "DT-2026-00377", text: "DT-2026-00377 needs a signed clearance form", when: "Today \u00b7 7:30 AM", unread: true },
    { ref: "DT-2026-00431", text: "DT-2026-00431 is waiting for your payment", when: "Today \u00b7 6:12 PM", unread: false },
    { ref: "DT-2026-00406", text: "DT-2026-00406 is ready for pick-up", when: "Nov 15 \u00b7 10:20 AM", unread: false },
    { ref: "DT-2026-00391", text: "DT-2026-00391 was claimed", when: "Nov 06 \u00b7 1:45 PM", unread: false },
  ],
};

export const help = {
  eyebrow: "We are here to help",
  title: "Help",
  faqTitle: "Common questions",
  faqs: [
    { q: "How do I know my document is ready?", a: "The status changes to Ready for pick-up and you receive an email." },
    { q: "What do I bring to claim it?", a: "A valid ID and your reference number. Someone else can claim it with a signed authorization letter." },
    { q: "How long does a request take?", a: "[PROCESSING TIME: to be set by the Registrar]" },
    { q: "What does Action needed mean?", a: "A requirement is missing. Upload it from your request page so staff can continue." },
  ],
};

// ---------- Registrar staff side (sample data) ----------
export const staff = {
  office: ["Registrar\u2019s Office", "Staff workspace", "College of St. Catherine, Quezon City"],
  nav: [
    { label: "Overview", icon: "grid", href: "#staff" },
    { label: "Requests", icon: "list", href: "#staff-requests" },
    { label: "Messages", icon: "chat", href: "#staff-messages" },
    { label: "Manage options", icon: "shield", href: "#staff-manage" },
    { label: "Accounts", icon: "user", href: "#staff-accounts" },
    { label: "Recycle bin", icon: "trash", href: "#staff-recycle" },
  ],
  filters: [
    { id: "all", label: "All" },
    { id: "review", label: "To review" },
    { id: "awaiting", label: "Awaiting payment" },
    { id: "progress", label: "In progress" },
    { id: "ready", label: "Ready" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
  ],
};

// each status: tone, filter group, stage index, staff action
export const staffStatuses = {
  "Under review": { tone: "gold", group: "review", stage: 1, note: "Check the request and attachment. If everything is fine, approve it and ask for payment.",
    action: { label: "Approve and request payment", to: "Awaiting payment" },
    alt: { label: "Ask for a correction", to: "Action needed" } },
  "Awaiting payment": { tone: "gold", group: "review", stage: 2, note: "Waiting for the student\u2019s payment.",
    action: { label: "Confirm payment received", to: "Processing" } },
  "Action needed": { tone: "red", group: "progress", stage: 1, note: "Waiting for the student to send a correction.",
    action: { label: "Mark correction received", to: "Under review" } },
  Processing: { tone: "gold", group: "progress", stage: 3, note: "Prepare, print and sign the document.",
    action: { label: "Mark ready for pick-up", to: "Ready for pick-up" } },
  "Ready for pick-up": { tone: "green", group: "ready", stage: 4, note: "Waiting for the student to claim it.",
    action: { label: "Mark as claimed", to: "Completed" } },
  Completed: { tone: "neutral", group: "completed", stage: 5, note: "The document was claimed.", action: null },
  Cancelled: { tone: "neutral", group: "cancelled", stage: 0, note: "The requester cancelled this request. Nothing more to do.", action: null },
};

// reasons registrar can pick to ask for a correction
export const correctionReasons = [
  "The image is not clear. Please upload a sharper photo or scan.",
  "The attachment is the wrong file or is incomplete.",
  "The valid ID is expired or cannot be read.",
  "The name or student number does not match our records.",
  "Other (explain below)",
];

// reasons for cancelling, last one asks for explanation
export const cancelReasons = [
  "I filed this request by mistake",
  "I chose the wrong document",
  "I need to change the details (copies or purpose)",
  "I no longer need the document",
  "It is taking too long",
  "I found another way to get it",
];
export const CANCEL_OTHER = "Other";