# AI Development Log — clockwrk

Chronological record of AI-assisted development sessions, architectural decisions, and manual refinements for the **clockwrk** project.

---

### Session 1 — Backend Foundation, Storage & Core Schemas
- **Goal:** Scaffold the Node.js/Express backend, Azure Blob Storage uploader, MongoDB connection, and Mongoose models.
- **AI Output:** Generated `package.json`, `.env.example`, `config/db.js` (with automatic Team Lead seeding), `config/azureBlob.js`, and schemas for `User`, `Design`, `Pin`, and `HistoryLog`.
- **Human Review / Adjustments:** Verified unique compound indexing on `{ designId: 1, pinNumber: 1 }` and `immutable: true` timestamps on `HistoryLog` entries.

---

### Session 2 — AI Element Detector, SHA-256 Audit Chain & Access Middleware
- **Goal:** Implement Gemini UI element detection, tamper-evident history hashing, and token-based route guards.
- **AI Output:** Built `services/elementDetector.js` using `gemini-3.8-flash` structured JSON output, `services/historyChain.js` with recursive key canonicalization and full-chain verification, and `middleware/reviewToken.js`.
- **Human Review / Adjustments:** Ensured `detectUiElements()` fails gracefully to `[]` on API errors so uploads are never blocked, and confirmed `computeEntryHash` binds `createdAt` and `prevHash` into every digest.

---

### Session 3 — Transactional Review API & Real-Time Socket.IO Sync
- **Goal:** Implement pin creation, threaded replies, pin resolution, design approval, and live room updates.
- **AI Output:** Created `routes/designs.js`, `routes/review.js`, and `src/index.js` using Mongoose sessions/transactions and Socket.IO broadcasts (`pin:created`, `pin:commented`, `pin:resolved`, `design:approved`).
- **Human Review / Adjustments:** Confirmed Socket.IO emissions occur only after `session.withTransaction()` commits, `teamToken`/`clientToken` are stripped from review payloads via `sanitizeDesignForReview()`, and design approval enforces zero open pins.

---

### Session 4 — Authentication Pivot: Nodemailer Onboarding & `httpOnly` JWT Cookies
- **Goal:** Replace Google OAuth with automated email-based unique passwords for team members, restrict team reviewers to Team Review Links only, and store JWTs in `httpOnly` cookies.
- **AI Output:** Added `services/mailer.js` (`nodemailer`), updated `models/User.js`, `middleware/auth.js`, `middleware/reviewToken.js`, `routes/auth.js`, `routes/team.js`, and `routes/review.js`.
- **Human Review / Adjustments:** Split login validation by `loginType` (`dashboard` vs. `review`) so invited teammates cannot log into the Lead dashboard, and added rollback deletion in `POST /api/team` if SMTP email delivery fails.

---

### Session 5 — Frontend Migration to Cookie Auth & Team Link Login Gate
- **Goal:** Remove Google OAuth references from the React frontend and enforce the Team Link login modal.
- **AI Output:** Updated `src/lib/api.js` (`credentials: 'include'`), `DashboardPage.jsx`, and `ReviewPage.jsx` to support Lead dashboard login, Team Link email/password authentication, and zero-login Client Link name entry.
- **Human Review / Adjustments:** Verified that client links remain frictionless (name-only) while team links prompt for emailed credentials when no `httpOnly` session cookie is present.

---

### Session 6 — Canvas Pin Sizing, Clean View Toggle & Step-Wise Upload Progress
- **Goal:** Prevent pins from obscuring small UI elements, allow hiding all pins to inspect the clean design, and replace static upload loading states with step-by-step progress feedback.
- **AI Output:** Reduced pin size to `20px` in `DesignCanvas.css`, added the **Hide Pins / Show Pins** toggle button in `ReviewPage.jsx`, and built a 3-step upload progress bar in `DashboardPage.jsx`.
- **Human Review / Adjustments:** Added smallest-area bounding-box selection in `DesignCanvas.jsx` so nested buttons take priority over outer containers, and auto-restored pins when a user drops a new pin or selects one from the sidebar.

---

### Session 7 — Mobile Draggable Bottom Sheet for Chat Threads
- **Goal:** Improve mobile readability (`<= 768px`) where the bottom sidebar limited chat thread visibility.
- **AI Output:** Added pointer-event drag handlers (`onPointerDown`, `onPointerMove`, `onPointerUp`) and expand/collapse controls to `ReviewSidebar.jsx` and `ReviewSidebar.css`.
- **Human Review / Adjustments:** Adjusted mobile canvas bottom padding (`46vh`) in `DesignCanvas.css` so the initial bottom sheet does not cover the bottom edge of the design.

---

### Session 8 — Project Documentation
- **Goal:** Create `README.md`, `AGENT.md`, `AI-Report.md`, and `AI-Log.md`.
- **AI Output:** Authored concise setup/overview documentation in `README.md`, architectural invariants in `AGENT.md`, and AI usage records in `AI-Report.md` and `AI-Log.md`.