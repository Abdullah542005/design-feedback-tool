# clockwrk

A real-time collaborative design review workspace where teams share mockups, gather visual feedback, and approve designs with a verifiable activity trail.

## How It Works

### 1. Design Upload and Component Recognition
The Team Lead signs into the dashboard and uploads a design mockup. While the artwork is stored in the cloud, an automated visual scan identifies interface elements such as buttons, inputs, cards, and navigation bars. When reviewers hover over the canvas, those components highlight automatically so feedback attaches to the exact element being discussed.

### 2. Separate Share Links for Clients and Teams
Every uploaded design generates two private links with distinct roles:

* **Client Link:** Designed for frictionless external review. Anyone with the link enters their name to join immediately, place feedback pins, and reply to threads without needing an account.
* **Team Link:** Built for internal reviewers. When the Team Lead invites a teammate by email, the system generates a unique password and sends it to their inbox. Signing into a Team Link unlocks the ability to resolve feedback and approve the final design.

### 3. Spatial Pinning and Live Collaboration
Reviewers click anywhere on the design to drop a numbered pin and open a focused conversation thread. All participants see new pins, replies, and status changes in real time. Reviewers can hide all pins with a single toggle to inspect the clean artwork, and mobile users can drag the feedback panel upward to read full discussions comfortably.

### 4. Sign-Off Gate and Verifiable Activity Trail
A design cannot be marked approved while any feedback pin remains open. Once all pins are resolved, a team member can sign off on the work. Every upload, pin, comment, resolution, and approval is recorded in a tamper-evident history log that reviewers can verify at any time to confirm the timeline has not been altered.

---

## How to Run It

### Prerequisites
* **Node.js** (v20 or newer)
* **MongoDB Atlas** database connection URI
* **Azure Storage** connection string for hosting design images
* **Google Gemini API key** for automatic UI element detection
* **SMTP email credentials** (such as a Gmail address and App Password) for sending team invite passwords

### 1. Start the Backend Server
```bash
cd server
npm install
cp .env.example .env
```

Open `server/.env` and fill in your values:
```env
PORT=5000
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:5000

MONGODB_URI=your-mongodb-atlas-uri
JWT_SECRET=your-secret-key

LEAD_EMAIL=lead@clockwrk.dev
LEAD_PASSWORD=ChangeMe123!

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="clockwrk <your-email@gmail.com>"

AZURE_STORAGE_CONNECTION_STRING=your-azure-storage-connection-string
AZURE_STORAGE_CONTAINER=designs

GEMINI_API_KEY=your-gemini-api-key
```

Start the backend:
```bash
npm run dev
```

### 2. Start the Frontend Client
In a separate terminal:
```bash
cd client
npm install
echo "VITE_API_URL=http://localhost:5000" > .env
npm run dev
```

### 3. Sign In
Open `http://localhost:5173` in your browser, sign in using the `LEAD_EMAIL` and `LEAD_PASSWORD` configured in `server/.env`, upload a design, and share the generated **Team Link** or **Client Link**.



This is just a test message