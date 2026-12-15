# AI Engineering Report — clockwrk

## 1. Overview
This report documents how AI was used across both the **development workflow** and the **runtime product architecture** of **clockwrk**, a real-time collaborative design-feedback workspace built with React, Node.js/Express, MongoDB Atlas, Azure Blob Storage, Socket.IO, and Google Gemini.

AI served as an iterative engineering pair-programmer for scaffolding modules, writing schema and transaction boilerplate, and refining UI interactions, while human engineering oversight governed security boundaries, access control changes, database invariants, and mobile/desktop UX testing.

---

## 2. In-Product AI Architecture (`gemini-3.8-flash`)
To eliminate manual tagging of UI mockups, the upload pipeline integrates **Google Gemini (`gemini-3.8-flash`)** via `@google/genai`:

- **Single-Pass Structured Detection:** When a design image is uploaded, `detectUiElements()` runs in parallel with the Azure Blob Storage upload. Using a strict JSON response schema (`label`, `elementType`, `box_2d`), Gemini identifies buttons, form inputs, navigation bars, cards, modals, headings, and icons.
- **Responsive Coordinate Normalization:** Normalized `0–1000` bounding boxes (`[ymin, xmin, ymax, xmax]`) are converted into `0–100%` relative coordinates so hover highlights and dropped pins scale accurately across any screen size.
- **Nested Element Disambiguation:** When a reviewer hovers or clicks on the canvas, the frontend selects the matching bounding box with the smallest area (`w * h`), ensuring specific inner controls (such as a CTA button inside a pricing card) take precedence over outer containers.
- **Graceful Degradation:** If `GEMINI_API_KEY` is unconfigured or rate-limited, detection catches the error and returns an empty element list (`[]`) so design uploads never fail.

---

## 3. Human-Directed Architectural Pivots & Hardening
During development, several initial AI-generated implementations were revised or hardened through manual review and testing:

1. **Authentication & Role Isolation Pivot:**
   - *Initial draft:* Used Google OAuth with a team email allowlist.
   - *Revision:* Replaced Google OAuth with automated unique-password onboarding via **Nodemailer**. When the Team Lead adds a teammate's email, the server generates a random URL-safe password, hashes it with `bcryptjs`, emails the credentials, and stores the session JWT in an `httpOnly` cookie (`clockwrk_session`).
   - *Access boundaries:* Enforced separate login scopes (`loginType: "dashboard"` vs. `loginType: "review"`) so invited team members can only authenticate on shared Team Review Links, while the main dashboard remains restricted to the Team Lead.

2. **Server-Enforced Link Permissions & Data Invariants:**
   - Review roles (`team` vs. `client`) are derived exclusively on the backend from `:token` (`design.teamToken` vs. `design.clientToken`), never from client-supplied request fields.
   - Pin creation, replies, resolution, and design approval execute inside **MongoDB multi-document transactions** with an atomic `design.pinCounter` and a unique compound index (`{ designId: 1, pinNumber: 1 }`) to prevent duplicate pin numbers under concurrent clicks.
   - Design approval is blocked at the database transaction level whenever `open` pins remain (`countDocuments({ status: 'open' }) > 0`).

3. **Tamper-Evident Audit Chain:**
   - Every state transition appends an immutable `HistoryLog` record whose SHA-256 digest incorporates canonicalized JSON fields, `prevHash`, and `createdAt`, allowing full-chain verification via `GET /api/review/:token/history/verify`.

4. **UX & Mobile Ergonomics Refinements:**
   - **Compact Pins & Clean View:** Reduced pin markers to `20px` so small UI elements stay visible underneath, and added a top-bar **Hide Pins / Show Pins** toggle for unobstructed artwork inspection.
   - **Upload Feedback:** Added a step-wise progress indicator during cloud upload, AI element scanning, and share-link generation.
   - **Mobile Draggable Bottom Sheet:** Converted the static mobile sidebar (`<= 768px`) into a pointer-event draggable bottom sheet so reviewers on phones can pull chat threads up to full height or collapse them to inspect the canvas.

---

## 4. Limitations & Trade-Offs
- **Replica Set Requirement:** Multi-document transactions require a MongoDB replica set (supported out of the box on MongoDB Atlas M0 and above).
- **One-Time AI Scan:** UI element detection runs once at upload time to minimize latency and API quota usage; re-scanning an existing design requires re-uploading.
- **SMTP Delivery Dependency:** Team member onboarding relies on valid outbound SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`); failed email dispatch rolls back the newly created user record to prevent orphaned accounts.