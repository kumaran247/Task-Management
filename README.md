# TaskFlow AI — AI-Powered Task and Project Management Platform

<p align="center">
  <strong>Full-stack multi-workspace productivity platform with Kanban boards, deterministic analytics, role-based team collaboration, Firebase Authentication, and server-side Google Gemini AI.</strong>
</p>

<p align="center">
  <a href="https://github.com/kumaran247/Task-Management/stargazers"><img src="https://img.shields.io/github/stars/kumaran247/Task-Management?style=for-the-badge&color=E84535" alt="GitHub Stars" /></a>
  <a href="https://github.com/kumaran247/Task-Management/network/members"><img src="https://img.shields.io/github/forks/kumaran247/Task-Management?style=for-the-badge&color=FF8A3D" alt="GitHub Forks" /></a>
  <a href="https://github.com/kumaran247/Task-Management/issues"><img src="https://img.shields.io/github/issues/kumaran247/Task-Management?style=for-the-badge&color=2563EB" alt="GitHub Issues" /></a>
</p>

---

## 1. Project Overview

**TaskFlow AI** is a full-stack task and workspace management platform built with React, Vite, Tailwind CSS, Express.js, MongoDB (Mongoose), and Firebase (Authentication & Firestore support), augmented with server-side **Google Gemini AI** via the official `@google/genai` SDK.

It supports isolated private **Personal Workspaces**, collaborative **Shared Workspaces** with strict role-based access control (`1 Admin` + up to `10 Members` per workspace), invitation workflows, Kanban drag-and-drop scheduling, monthly deadline calendars, deterministic productivity analytics, profile/preference management, and context-aware AI assistance.

---

## 2. Project Description

Modern individual contributors and small engineering teams need a unified workspace that enforces privacy on personal work while enabling structured collaboration on shared projects. TaskFlow AI solves this through:

- **Account & Workspace Isolation:** Authenticated sessions (`ProtectedRoute` keyed per user identity) separate personal tasks, local storage caches, shared workspaces, and preferences across accounts.
- **Role-Based Shared Collaboration:** Admins manage workspace membership, invitations (`Accept` / `Decline` / `Cancel`), activation/deactivation toggles, and Admin ownership transfers, while both Admins and active Members can create, edit, assign, and discuss tasks.
- **Practical Server-Side AI:** Instead of exposing model keys or returning hardcoded responses in the browser, all Gemini requests pass through authenticated, rate-limited Express routes (`/api/ai/*`) that verify active workspace membership and ground prompts in authorized workspace tasks.

---

## 3. Main Features

Verified features implemented across the current codebase:

- **User Authentication:** Email/Password registration and login via Firebase Authentication and/or Express + MongoDB JWT (`HS256`, `bcryptjs` password hashing), plus static offline demo fallback when no backend/Firebase endpoint is reachable.
- **Firebase Google Sign-In:** Popup sign-in (`signInWithPopup`) with automatic redirect fallback (`signInWithRedirect` / `getRedirectResult`), session persistence, and explicit auth error translation (`firebaseAuthService.js`).
- **Task Creation, Updating, Deletion & Status Management:** Create, edit, search, filter, and delete tasks with `Pending`, `In Progress`, and `Completed` statuses, `Low`/`Medium`/`High` priorities, due dates, estimated time, projects, tags, activity audit history, and comments.
- **Project Management:** Workspace-scoped project creation and removal (`General`, `Website Redesign`, `Mobile App`, `API Platform` starters with hidden-marker deletion persistence) and per-project progress tracking (`ProjectsView.jsx`).
- **Kanban Board:** 3-column HTML5 drag-and-drop board (`To Do` / `Pending`, `In Progress`, `Completed`) with per-column quick task creation and real-time completion timestamp updates (`KanbanBoard.jsx`).
- **Calendar View:** Monthly calendar grid with timezone-safe `YYYY-MM-DD` date key parsing, month navigation (`Prev`, `Today`, `Next`), unscheduled task tray, and date-prefilled task creation (`CalendarView.jsx`).
- **Analytics Dashboard:** Deterministic workspace KPI engine (`analyticsService.js`) computing Total Tasks, Completed, In Progress, Pending, Overdue, Completion Rate, Average Completion Time, and Active Days across preset/custom date ranges, rendered with interactive charts (`AnalyticsView.jsx`, `AnalyticsCharts.jsx`, `PieChart.jsx`).
- **Personal & Shared Workspaces:** Create multiple Private Personal workspaces (`personal_{uid}` / `personal_{uid}_{id}`) or collaborative Shared workspaces (`shared_*`), plus rename, activate/deactivate workspace toggles, and delete controls (`WorkspaceManager.jsx`).
- **Workspace Memberships & Role-Based Permissions:** Enforced maximum `1 Admin` and `10 Members` per shared workspace; Admins control invitations, member activation/deactivation, removal, and Admin role transfer; revoked/deactivated members receive `403` across APIs and Firestore rules.
- **Task Assignment & Comments:** Shared tasks support `Assign To Member` selection in both create and edit flows (available to both Admin and active Members), a quick `Comment` trigger positioned between `View` and `Edit` on task cards, and full discussion/activity timelines on `/tasks/:id` (`TaskDetails.jsx`).
- **Invitations & Collaboration:** Admins invite collaborators by email; invitees review and `Accept` or `Decline` pending invitations directly under **Workspaces** and in the **Notifications** dropdown.
- **Notifications:** Live header notification badge & feed (`NotificationCenter.jsx`) surfacing pending workspace invitations, teammates' task comments (explicitly excluding your own sent comments), and due/overdue alerts controlled by user preferences.
- **Profile & Settings:** Modular SaaS account hub (`frontend/src/components/profile/*`) displaying live workspace completion metrics, profile completeness, Edit Profile modal (`displayName`, `photoURL`), Account Security (Firebase password reset for email/password accounts), Active Workspace summary, persisted Preferences (`defaultWorkspaceId`, `dueAlertsEnabled`, `commentAlertsEnabled`), and Sign Out confirmation modal.
- **Gemini AI Chat Assistant:** Context-aware conversational Q&A grounded in authorized workspace tasks (`AIAssistant.jsx`, `/api/ai/chat`).
- **AI Goal / Task Breakdown:** Converts high-level goals into 4–8 ordered, editable draft tasks before saving (`POST /api/ai/breakdown`).
- **AI Priority Analysis:** Evaluates urgency, deadlines, and impact to recommend `High`/`Medium`/`Low` priority with one-click apply (`POST /api/ai/analyze-priority`).
- **AI Daily Planner:** Builds non-overlapping time-blocked work schedules from open workspace tasks (`Pending`/`In Progress`) within specified `startTime`, `endTime`, and `availableHours` (`POST /api/ai/generate-planner`).

---

## 4. Genuine Gemini AI Integration

Gemini AI is integrated strictly on the **Express backend** using the official `@google/genai` SDK (`^3.7.0`) in [`backend/services/geminiService.js`](backend/services/geminiService.js) (default model `gemini-3.5-flash-lite`, configurable via `GEMINI_MODEL`).

### Backend AI Route Prefix (`/api/ai`)

All AI routes are mounted in [`backend/server.js`](backend/server.js) at `/api/ai` (`express.json({ limit: '100kb' })`) and defined in [`backend/routes/aiRoutes.js`](backend/routes/aiRoutes.js):

| Method | Endpoint | Purpose | Protection & Validation |
|---|---|---|---|
| `POST` | `/api/ai/chat` | Conversational guidance scoped to active workspace tasks | `authMiddleware`, `15 req/min` rate limiter, active membership check, `message <= 1500` chars |
| `POST` | `/api/ai/breakdown` | Breaks a goal into 4–8 structured actionable tasks | `authMiddleware`, `15 req/min` rate limiter, `3 <= goal.length <= 1000` |
| `POST` | `/api/ai/analyze-priority` | Semantic priority/urgency scoring (`High`, `Medium`, `Low`) | `authMiddleware`, `15 req/min` rate limiter, task `title` required |
| `POST` | `/api/ai/generate-planner` | Time-blocked schedule across open tasks (`schedule` JSON schema) | `authMiddleware`, `15 req/min` rate limiter, `0.5 <= availableHours <= 24`, `startTime`/`endTime` prompt if omitted |

### API Key & Security Boundary
- `GEMINI_API_KEY` is read exclusively in `backend/services/geminiService.js` via `process.env.GEMINI_API_KEY`.
- The frontend (`frontend/src/services/aiService.js`) never receives or stores the Gemini API key and sends requests only with a verified Firebase ID token or backend JWT (`demo` unsigned tokens are rejected with `401`).
- Missing `GEMINI_API_KEY` returns `503 AI_NOT_CONFIGURED` cleanly without synthetic template fallbacks.

---

## 5. Frontend & Backend Architecture

```text
+-------------------------------------------------------------------------+
|                   React 18 + Vite Frontend (frontend/)                  |
|  AuthContext + WorkspaceContext + Modular Pages & Components            |
|  - Route guard per user UID (`ProtectedRoute` `key={userKey}`)          |
|  - Direct Firebase Auth + optional Firestore real-time sync             |
|  - Axios REST calls -> `/api/auth`, `/api/tasks`, `/api/workspaces`,    |
|    `/api/ai` (VITE_API_URL or `http://localhost:5000/api`)              |
+-----------------------+------------------------------+------------------+
                        |                              |
       Firebase ID Token / HS256 JWT                   | Firebase SDK
                        v                              v
+----------------------------------------+   +----------------------------+
|   Express.js Backend (backend/)        |   |   Firebase Project         |
| - authMiddleware.js (RS256 & HS256)    |   |   (task-management-8455c)  |
| - rateLimitMiddleware.js (15 req/min)  |   | - Firebase Auth (Google    |
| - authController.js & taskController.js|   |   & Email/Password)        |
| - workspaceRoutes.js (store + RBAC)    |   | - Firestore Rules Ready    |
| - aiRoutes.js + geminiService.js       |   |   (`firestore.rules`)      |
+-----------+---------------+------------+   +----------------------------+
            |               |
            v               v
+-------------------+   +----------------------------------+
| MongoDB (Mongoose)|   | Backend JSON Persistence Store   |
| - User collection |   | (git-ignored `backend/data/`)    |
| - Task collection |   | - workspacesStore.json           |
+-------------------+   | - userProfilesStore.json         |
                        +----------------------------------+
```

---

## 6. Technology Stack

### Frontend (`frontend/package.json`)
- **UI Library:** React `18.2.0`, React DOM `18.2.0`
- **Routing:** React Router DOM `6.20.0` (`HashRouter`)
- **Build Tooling:** Vite `5.0.8` with `@vitejs/plugin-react` `4.2.1`
- **Styling:** Tailwind CSS `3.3.6`, PostCSS `8.4.32`, Autoprefixer `10.4.16`
- **HTTP & Cloud SDK:** Axios `1.6.2`, Firebase Web SDK `13.4.0`

### Backend (`backend/package.json`)
- **Runtime & Framework:** Node.js, Express `4.18.2`
- **AI SDK:** `@google/genai` `^3.7.0`
- **Database ODM:** Mongoose `8.0.0` (MongoDB)
- **Authentication & Security:** `jsonwebtoken` `9.0.2`, `bcryptjs` `2.4.3`, `cors` `2.8.5`, `dotenv` `16.3.1`
- **Dev Tooling:** `nodemon` `3.0.1`

---

## 7. Application Screenshots

All screenshots below are stored under [`assets/screenshots/`](assets/screenshots/) and shown in end-to-end workflow order.

### 1. Landing Page
![TaskFlow AI Landing Page](assets/screenshots/landing.png)

### 2. Dashboard Overview
![TaskFlow AI Dashboard](assets/screenshots/dashboard.png)

### 3. Interactive Kanban Board
![TaskFlow AI Kanban Board](assets/screenshots/kanban.png)

### 4. Calendar Schedule
![TaskFlow AI Calendar](assets/screenshots/calendar.png)

### 5. Productivity Analytics
![TaskFlow AI Analytics](assets/screenshots/analytics.png)

### 6. Workspaces & Team Collaboration
![TaskFlow AI Workspaces](assets/screenshots/workspace.png)

### 7. Gemini AI Workspace Assistant
![TaskFlow AI Assistant](assets/screenshots/ai-assistant.png)

### 8. Profile & Account Settings
![TaskFlow AI Profile & Settings](assets/screenshots/profile-settings.png)

---

## 8. Project Folder Structure

```text
Task-Management/
├── .github/
│   └── workflows/
│       └── deploy.yml                   # GitHub Actions workflow deploying frontend/dist to Pages
├── .gitignore                           # Excludes .env, node_modules, dist, backend/data
├── assets/
│   └── screenshots/                     # Real application UI screenshots
│       ├── landing.png
│       ├── dashboard.png
│       ├── kanban.png
│       ├── calendar.png
│       ├── analytics.png
│       ├── workspace.png
│       ├── ai-assistant.png
│       └── profile-settings.png
├── backend/
│   ├── config/
│   │   └── db.js                        # Non-blocking MongoDB Mongoose connection
│   ├── controllers/
│   │   ├── authController.js            # Register, login, Google auth, profile & preferences
│   │   └── taskController.js            # Task CRUD, comments, validation & ObjectId guards
│   ├── middleware/
│   │   ├── authMiddleware.js            # Firebase RS256 ID token + backend HS256 JWT verification
│   │   └── rateLimitMiddleware.js       # Per-user 15 req/min sliding window limiter for AI routes
│   ├── models/
│   │   ├── Task.js                      # Mongoose Task schema with comments & activity history
│   │   └── User.js                      # Mongoose User schema with preferences
│   ├── routes/
│   │   ├── aiRoutes.js                  # /api/ai/* endpoints (chat, breakdown, priority, planner)
│   │   ├── authRoutes.js                # /api/auth/* endpoints
│   │   ├── taskRoutes.js                # /api/tasks/* endpoints
│   │   └── workspaceRoutes.js           # /api/workspaces/* multi-user RBAC & invitation routes
│   ├── services/
│   │   ├── geminiService.js             # Google GenAI SDK prompts, schemas & error mapping
│   │   └── workspaceAuthService.js      # Workspace authorization & task context loader for AI
│   ├── .env.example                     # Backend environment variable template
│   ├── package.json
│   └── server.js                        # Express app entry point
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── AIAssistant.jsx          # 4-mode Gemini AI UI (Chat, Breakdown, Priority, Planner)
│   │   │   ├── AnalyticsCharts.jsx      # Analytics visualizations
│   │   │   ├── AnalyticsView.jsx        # Workspace KPI dashboard & filters
│   │   │   ├── AuthBackground.jsx
│   │   │   ├── CalendarView.jsx         # Monthly calendar & undated tasks drawer
│   │   │   ├── KanbanBoard.jsx          # Drag-and-drop 3-column task board
│   │   │   ├── Logo.jsx
│   │   │   ├── NotificationCenter.jsx   # Invitations, teammate comments & due alerts
│   │   │   ├── PieChart.jsx
│   │   │   ├── ProjectsView.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── TaskCard.jsx             # Card actions (View -> Comment -> Edit), assignee badge
│   │   │   ├── TaskForm.jsx             # Create/edit task modal with shared assignee picker
│   │   │   ├── TopNavbar.jsx
│   │   │   ├── WorkspaceManager.jsx     # Workspace creation, roles, invites & member management
│   │   │   └── profile/                 # Modular Profile & Settings components & utilities
│   │   ├── config/
│   │   │   └── firebase.js              # Firebase Auth + Firestore initialization
│   │   ├── context/
│   │   │   ├── AuthContext.jsx          # Multi-provider session & preferences state
│   │   │   └── WorkspaceContext.jsx     # Multi-workspace, tasks, projects & invitations state
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx            # Main application shell & tab router
│   │   │   ├── LandingPage.jsx          # Public marketing landing page
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   └── TaskDetails.jsx          # Dedicated task discussion & activity log view
│   │   ├── services/
│   │   │   ├── aiService.js             # Authenticated HTTP client for /api/ai/*
│   │   │   ├── analyticsService.js      # Deterministic analytics computation engine
│   │   │   ├── api.js                   # Axios client for /api/auth, /api/tasks, /api/workspaces
│   │   │   ├── firebaseAuthService.js   # Firebase Google & Email/Password Auth helpers
│   │   │   ├── migrationService.js      # Local workspace task migration helpers
│   │   │   └── workspaceService.js      # Workspace CRUD & Firestore/REST coordination
│   │   ├── utils/
│   │   │   ├── googleOAuth.js
│   │   │   └── taskStorage.js           # Per-UID isolated localStorage helpers
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example                     # Frontend Firebase/API template
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── firestore.rules                      # Strict Firestore security rules for workspaces/members/invites
├── FIREBASE_SETUP.md                    # Firebase & GitHub Pages setup instructions
├── TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md
└── README.md
```

---

## 9. Authentication and Authorization

- **Frontend Auth Modes ([`AuthContext.jsx`](frontend/src/context/AuthContext.jsx)):**
  - Attempts Firebase Email/Password authentication first when `VITE_FIREBASE_*` keys are configured, or Google Sign-In via [`firebaseAuthService.js`](frontend/src/services/firebaseAuthService.js).
  - Falls back to the Express `/api/auth` backend (MongoDB + `bcryptjs` + JWT) when reachable.
  - Uses local offline demo session tokens (`taskflow-demo-jwt-*`) only when both Firebase Auth and the backend API are unreachable; backend middleware rejects demo tokens with `401` on protected AI/DB endpoints.
- **Backend Token Verification ([`authMiddleware.js`](backend/middleware/authMiddleware.js)):**
  - Automatically verifies Firebase ID tokens (`RS256` against Google public certificates for `FIREBASE_PROJECT_ID`) or local Express JWTs (`HS256` against `JWT_SECRET`).
  - Missing, malformed, expired, or unsigned tokens return `401 UNAUTHENTICATED`.
- **Workspace & Role Authorization ([`workspaceRoutes.js`](backend/routes/workspaceRoutes.js), [`workspaceAuthService.js`](backend/services/workspaceAuthService.js), [`firestore.rules`](firestore.rules)):**
  - Enforces active membership (`status !== 'deactivated'`) across task CRUD, comments, project changes, and Gemini AI endpoints (`403`).
  - Admin-only operations (invite member, cancel invite, rename/delete workspace, activate/deactivate members, transfer Admin ownership) are blocked for non-admin members (`403`).

---

## 10. Database Architecture

TaskFlow AI supports three coordinated persistence layers:

1. **MongoDB (`backend/config/db.js`, `models/User.js`, `models/Task.js`):**
   - `User`: `name`, `email` (unique, lowercase), `password` (`bcryptjs` hashed), `role`, `photoURL`, `preferences` (`defaultWorkspaceId`, `dueAlertsEnabled`, `commentAlertsEnabled`).
   - `Task`: `title`, `description`, `status` (`Pending` | `In Progress` | `Completed`), `priority` (`Low` | `Medium` | `High`), `dueDate`, `project`, `tags`, `estimatedTime`, `comments`, `activities`, `userId` (`ObjectId` ref `User`).
   - Fail-fast `503 DATABASE_UNAVAILABLE` guard returns immediately when MongoDB is disconnected rather than hanging on Mongoose buffering.
2. **Cloud Firestore (`firestore.rules`, `FIREBASE_SETUP.md`):**
   - Document hierarchy: `users/{uid}`, `workspaces/{workspaceId}` (`personal_{uid}` / `shared_*`), subcollections `members/{uid}`, `projects/{projectId}`, `tasks/{taskId}`, and top-level `invitations/{invitationId}`.
   - Governed by strict `firestore.rules` validating authentication, personal isolation, active member status, valid pending invitations on join, max-1 Admin transfer, and zero wildcard `allow read, write: if true` rules.
3. **Backend JSON Workspace Store (`backend/data/workspacesStore.json`, git-ignored):**
   - Stores shared workspaces, invitations, workspace tasks, and workspace projects for local/backend Express sessions when Firestore is disabled.

---

## 11. API Overview

All protected routes require `Authorization: Bearer <token>` (Firebase ID token or backend JWT).

### Health
- `GET /` — Returns `{ message: "Task Management API is running" }`

### Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Create MongoDB user & issue JWT
- `POST /api/auth/login` — Verify credentials & issue JWT
- `POST /api/auth/google` — Sign in / provision MongoDB user record
- `GET /api/auth/profile` *(Auth)* — Fetch user profile & saved preferences
- `PUT /api/auth/profile` *(Auth)* — Update `name`/`displayName` & `http(s)` `photoURL` (email modification rejected with `400`)
- `PUT /api/auth/preferences` *(Auth)* — Update `defaultWorkspaceId`, `dueAlertsEnabled`, `commentAlertsEnabled`

### Personal Tasks — MongoDB (`/api/tasks`)
- `GET /api/tasks` *(Auth)* — Query tasks (`?status=&priority=&project=&tag=&search=`) scoped to authenticated `userId`
- `GET /api/tasks/:id` *(Auth)* — Get single task (with `ObjectId` & ownership checks)
- `POST /api/tasks` *(Auth)* — Create task
- `PUT /api/tasks/:id` *(Auth)* — Update task & append activity log
- `POST /api/tasks/:id/comments` *(Auth)* — Append comment & activity log
- `DELETE /api/tasks/:id` *(Auth)* — Delete task

### Workspaces, Invitations & Shared Collaboration (`/api/workspaces`)
- `GET /api/workspaces` *(Auth)* — List user workspaces, pending invitations for account email, and workspace invitations
- `POST /api/workspaces` *(Auth)* — Create personal or shared workspace (sending initial invitations)
- `PATCH /api/workspaces/:workspaceId` *(Auth, Admin)* — Rename / update workspace description
- `DELETE /api/workspaces/:workspaceId` *(Auth, Admin)* — Delete workspace and scoped data
- `POST /api/workspaces/:workspaceId/invitations` *(Auth, Admin)* — Invite member by email (enforces max 10 non-admin members & max 1 Admin)
- `POST /api/workspaces/invitations/:invitationId/accept` *(Auth, Invitee)* — Accept pending invitation
- `POST /api/workspaces/invitations/:invitationId/decline` *(Auth, Invitee)* — Decline pending invitation
- `DELETE /api/workspaces/invitations/:invitationId` *(Auth, Admin)* — Cancel pending invitation
- `PATCH /api/workspaces/:workspaceId/members/:memberUid/status` *(Auth, Admin)* — Activate or deactivate member
- `POST /api/workspaces/:workspaceId/transfer-admin` *(Auth, Admin)* — Transfer single Admin ownership to another active member
- `DELETE /api/workspaces/:workspaceId/members/:memberUid` *(Auth, Admin or Self)* — Remove member or leave workspace
- `GET /api/workspaces/:workspaceId/data` *(Auth, Active Member)* — Load workspace tasks & projects
- `POST /api/workspaces/:workspaceId/tasks` *(Auth, Active Member)* — Create shared task (supports `assignedToUid`/`Name`/`Email`)
- `PUT /api/workspaces/:workspaceId/tasks/:taskId` *(Auth, Active Member)* — Update shared task & log status/assignee activity
- `POST /api/workspaces/:workspaceId/tasks/:taskId/comments` *(Auth, Active Member)* — Post task comment
- `DELETE /api/workspaces/:workspaceId/tasks/:taskId` *(Auth, Active Member)* — Delete workspace task
- `POST /api/workspaces/:workspaceId/projects` *(Auth, Active Member)* — Create workspace project
- `DELETE /api/workspaces/:workspaceId/projects` *(Auth, Active Member)* — Delete project or hide starter project

### Gemini AI (`/api/ai`)
- `POST /api/ai/chat` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/breakdown` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/analyze-priority` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/generate-planner` *(Auth, 15/min, Workspace Scoped)*

---

## 12. Environment Variables and Configuration

Use the provided `.env.example` templates and never commit actual `.env` files.

### Backend (`backend/.env` from [`backend/.env.example`](backend/.env.example))
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/taskflow
JWT_SECRET=replace_with_strong_random_secret

FIREBASE_PROJECT_ID=task-management-8455c

# Server-side only — never expose in frontend environment variables
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

### Frontend (`frontend/.env` from [`frontend/.env.example`](frontend/.env.example))
```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=

# Optional backend API base URL (defaults to http://localhost:5000/api on localhost)
# VITE_API_URL=http://localhost:5000/api
```

---

## 13. Local Installation Instructions

### Prerequisites
- Node.js `v18+` (verified with `v24.16.0`) and `npm`
- MongoDB local server or MongoDB Atlas URI (optional if running workspace/Firebase features only, required for `/api/auth` & `/api/tasks` persistence)
- Git
- Google Gemini API key (required for `/api/ai/*` endpoints)

```bash
git clone https://github.com/kumaran247/Task-Management.git
cd Task-Management
```

---

## 14. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with your MONGODB_URI, JWT_SECRET, FIREBASE_PROJECT_ID, and GEMINI_API_KEY
```

Run in development or production mode:
```bash
npm run dev    # nodemon server.js
# or
npm start      # node server.js
```
The Express server listens on `http://localhost:5000`.

---

## 15. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# Edit frontend/.env with your Firebase Web App credentials (and optional VITE_API_URL)
npm run dev
```
Per [`frontend/vite.config.js`](frontend/vite.config.js), the Vite development server starts on `http://localhost:3000`.

---

## 16. Running the Application

1. Start MongoDB (optional if using only shared workspace store / Firebase Auth).
2. Start the backend from `backend/` (`npm run dev` on port `5000`).
3. Start the frontend from `frontend/` (`npm run dev` on port `3000`).
4. Open `http://localhost:3000` in your browser. On `localhost`/`127.0.0.1`, [`frontend/src/services/api.js`](frontend/src/services/api.js) and [`frontend/src/services/aiService.js`](frontend/src/services/aiService.js) automatically target `http://localhost:5000/api` unless overridden via `VITE_API_URL`.

---

## 17. Building the Frontend

```bash
cd frontend
npm run build
```
Vite compiles the production bundle into `frontend/dist/` (`assets/index.js`, `assets/index.css`, `index.html`). To preview locally:
```bash
npm run preview
```

---

## 18. Deployment Architecture and Current Deployment Status

| Layer | Current Status | Notes & Requirements |
|---|---|---|
| **Frontend (GitHub Pages)** | **Workflow Configured** | [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs `npm ci && npm run build` inside `frontend/` using GitHub Repository Secrets (`VITE_FIREBASE_*`) and deploys `frontend/dist` to GitHub Pages on push to `main`. |
| **Backend (`Express + Gemini + MongoDB`)** | **Not Hosted / Local Only** | GitHub Pages serves static assets only. Production deployments of `/api/auth`, `/api/tasks`, `/api/workspaces`, and `/api/ai` require hosting `backend/` on a Node.js host (e.g., Render, Railway, Fly.io, or VPS) with `GEMINI_API_KEY`, `JWT_SECRET`, `MONGODB_URI`, and setting `VITE_API_URL` in frontend build secrets. |
| **Cloud Firestore (`task-management-8455c`)** | **Pending Console Activation** | Verified via Firebase CLI (`15.37.0`): `Cloud Firestore API` currently returns `HTTP 403` (not yet enabled in Firebase Console), so [`firestore.rules`](firestore.rules) must be published after creating the `(default)` Firestore database. |

---

## 19. Security Considerations

- **Secret Hygiene:** `backend/.env`, `frontend/.env`, `backend/data/`, and `node_modules/` are excluded via [`.gitignore`](.gitignore). `GEMINI_API_KEY` is never exposed in `VITE_*` variables or client bundles.
- **Strict Token Validation:** Protected backend endpoints verify RS256 Firebase ID tokens or HS256 JWTs and reject unsigned demo tokens (`taskflow-demo-jwt-*`) with `401`.
- **Rate Limiting & Payload Caps:** `/api/ai/*` limits payload bodies to `100kb` and enforces `15 requests / 60 seconds` per user (`429 RATE_LIMITED`).
- **Workspace Isolation & Deactivation:** Cross-user personal data and deactivated shared workspace members are denied (`403` / `404`), and [`firestore.rules`](firestore.rules) contains strict role/membership checks without permissive wildcard rules.
- **Note on Local Development JWT Fallback:** [`authController.js`](backend/controllers/authController.js) and [`authMiddleware.js`](backend/middleware/authMiddleware.js) include a development fallback secret if `JWT_SECRET` is unset; always set a strong random `JWT_SECRET` in `backend/.env` for any deployed environment.

---

## 20. Testing and QA Status

Comprehensive QA documentation is recorded in [`TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md`](TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md).

- **Isolated MongoDB CRUD & Auth Verification (`12/12` checks PASS):** Verified real `User` & `Task` persistence, filters, comments, activity logs, cross-user `404` isolation, invalid `ObjectId` (`400`), invalid enum validation (`400`), and live AI Chat grounded in MongoDB tasks against isolated `mongod.exe 8.3`.
- **5-Account Multi-User End-to-End Test (`PASS`):** Verified full lifecycle across 5 accounts (`ravi@gmail.com`, `kumar@gmail.com`, `mukesh@gmail.com`, `priya@gmail.com`, `anita@gmail.com`) covering registration, logins, profiles/preferences, private personal isolation, shared invitations (`Accept`/`Decline`/cancel/hijack block), max `1 Admin` / `10 Members` enforcement, deactivate/reactivate (`403`/`200`), Admin role transfer, member self-leave, assigned tasks, comments, `NotificationCenter` self-comment exclusion, deterministic `analyticsService`, SSR rendering (`TaskCard`, `KanbanBoard`, `CalendarView`, `ProfileOverviewCard`), and all 4 live Gemini endpoints.
- **AI Backend Security & Bundle Hygiene (`9/9` checks PASS):** Verified `401`, `403`, `400`, `429`, `503 AI_NOT_CONFIGURED` behavior and zero secret leakage in compiled bundles.
- **Frontend Production Build:** Verified clean `vite build` output with exit code `0`.

---

## 21. Known Limitations

- **Live Chrome DevTools Browser E2E:** Host Chrome `158.0.8127.108` did not have `DevToolsActivePort` remote debugging enabled during automated QA, so live browser DOM interaction and desktop/tablet/mobile viewport overflow assertions were verified via Vite SSR/component tests and manual UI inspection rather than live Chrome DevTools MCP capture.
- **Cloud Firestore Live Execution:** Cloud Firestore API is not yet enabled on `task-management-8455c` (`403`), so shared-workspace backend persistence ran against the Express JSON workspace store (`backend/data/workspacesStore.json`) while `firestore.rules` passed static verification.

---

## 22. Future Improvements

- Enable Cloud Firestore API in Firebase Console for `task-management-8455c` and deploy `firestore.rules` for real-time cloud multi-client sync.
- Run live Chrome DevTools E2E and responsive viewport regression tests across all desktop, tablet, and mobile breakpoints.
- Host the Express backend with managed MongoDB Atlas and configure `VITE_API_URL` in GitHub Actions Secrets so hosted GitHub Pages users can invoke live Gemini AI endpoints.

---

## 23. Author & Repository Links

**Kumaran R T**
- Repository: https://github.com/kumaran247/Task-Management
- GitHub Profile: https://github.com/kumaran247
- LinkedIn: https://www.linkedin.com/in/kumaran24/
