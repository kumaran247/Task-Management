<div align="center">
  <a href="https://github.com/kumaran247/Task-Management" target="_blank">
    <img src="./frontend/public/favicon.svg" width="84" alt="TaskFlow AI Logo" />
  </a>

  <h1>⚡ TaskFlow AI — AI-Powered Task &amp; Project Management Platform</h1>

  <p>
    <strong>Full-stack multi-workspace productivity platform with Kanban boards, deadline calendars, deterministic analytics, role-based team collaboration, Firebase Authentication, and server-side Google Gemini AI.</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
    <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" />
    <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
    <img src="https://img.shields.io/badge/Google_Gemini_AI-8E75B2?style=for-the-badge&logo=google-gemini&logoColor=white" alt="Google Gemini AI" />
  </p>

  <p>
    <a href="https://github.com/kumaran247/Task-Management/stargazers"><img src="https://img.shields.io/github/stars/kumaran247/Task-Management?style=for-the-badge&color=E84535" alt="GitHub Stars" /></a>
    <a href="https://github.com/kumaran247/Task-Management/network/members"><img src="https://img.shields.io/github/forks/kumaran247/Task-Management?style=for-the-badge&color=FF8A3D" alt="GitHub Forks" /></a>
    <a href="https://github.com/kumaran247/Task-Management/issues"><img src="https://img.shields.io/github/issues/kumaran247/Task-Management?style=for-the-badge&color=2563EB" alt="GitHub Issues" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge" alt="MIT License" /></a>
  </p>

  <br />

  <img src="./assets/screenshots/landing.png" width="95%" alt="TaskFlow AI Landing Page" />
</div>

---

### ✍️ Table of Contents

1. [💡 Project Overview](#-project-overview)
2. [✨ Key Features](#-key-features)
3. [📸 Screenshots Showcase](#-screenshots-showcase)
4. [👩‍💻 Tech Stack, Architecture &amp; Gemini AI](#-tech-stack-architecture--gemini-ai)
5. [📁 Project Folder Structure](#-project-folder-structure)
6. [📦 Getting Started: Setup &amp; Running Instructions](#-getting-started-setup--running-instructions)
7. [📡 API Documentation](#-api-documentation)
8. [🔒 Security, Deployment &amp; QA Status](#-security-deployment--qa-status)
9. [🤝 How to Contribute &amp; Report Issues](#-how-to-contribute--report-issues)
10. [🔥 Conclusion &amp; Author](#-conclusion--author)

---

## 💡 Project Overview

**TaskFlow AI** bridges personal execution tracking and structured small-team collaboration inside a single modern SaaS workspace. Built on React + Vite on the frontend and Express.js + MongoDB + Firebase on the backend, it enforces clear privacy boundaries on **Personal Workspaces** while enabling multi-member workflows in **Shared Workspaces**.

Instead of trusting browser clients with AI keys or static mock templates, TaskFlow AI proxies every **Google Gemini AI** request through authenticated, rate-limited Express routes (`/api/ai/*`) that check active workspace membership and ground responses in the user's real workspace tasks.

---

## ✨ Key Features

- **🔐 Authentication & Account Isolation:**
  - Email/Password registration & login via Firebase Authentication and/or Express MongoDB (`bcryptjs` + `HS256` JWT), plus static offline fallback when remote services are unreachable.
  - Firebase Google Sign-In (`signInWithPopup` with `signInWithRedirect` fallback) and `ProtectedRoute` state keyed per user UID (`App.jsx`) so switching accounts isolates local caches completely.
- **👥 Personal & Shared Workspaces with Role-Based Permissions:**
  - Create multiple private **Personal Workspaces** (`personal_{uid}`) and collaborative **Shared Workspaces** (`shared_*`).
  - Email invitation system (`Accept` / `Decline` / Admin `Cancel`) surfaced directly in **Workspaces** and **Notifications**.
  - Enforced shared limits of **1 Admin** and up to **10 Members** per shared workspace; Admins can rename, activate/deactivate workspaces or members (`403` immediate block for deactivated accounts), remove members, or transfer Admin ownership.
- **🗂️ Task CRUD, Assignment & Comment Collaboration:**
  - Create, filter, search, update, and delete tasks with `Pending`, `In Progress`, and `Completed` statuses, `Low`/`Medium`/`High` priorities, due dates, estimated time, projects, tags, activity audit trails, and comments.
  - Shared tasks include **Assign To Member** selection in both create and edit modals (usable by both Admin and active Members), quick **Comment** actions placed between `View` and `Edit` on task cards, and dedicated `/tasks/:id` detail pages.
- **📌 Interactive Kanban Board & Calendar Schedule:**
  - 3-column HTML5 drag-and-drop Kanban board (`To Do`, `In Progress`, `Completed`) with quick column task creation.
  - Monthly Calendar grid (`CalendarView.jsx`) with timezone-safe `YYYY-MM-DD` date parsing, undated backlog tray, and date-prefilled task creation.
- **📈 Deterministic Productivity Analytics:**
  - Workspace KPI engine (`analyticsService.js`) computing Total Tasks, Completed, In Progress, Pending, Overdue, Completion Rate, Average Completion Time, and Active Days across preset/custom date ranges with interactive charts.
- **🔔 Real-Time Style Notifications & Profile Settings:**
  - Header notification feed (`NotificationCenter.jsx`) surfacing incoming workspace invitations, teammates' task comments (automatically excluding the sender's own comments), and preference-controlled due/overdue alerts.
  - Modular **My Profile** hub (`components/profile/*`) showing real completion stats, completeness meter, Edit Profile modal (`displayName`, `photoURL`), password reset for password accounts, active workspace overview, persisted user preferences, and Sign Out confirmation.
- **🤖 Server-Side Gemini AI Assistant (`@google/genai`):**
  - **Workspace AI Chat:** Context-aware Q&A grounded in authorized workspace tasks (`/api/ai/chat`).
  - **AI Goal Breakdown:** Splits high-level goals into 4–8 ordered editable deliverables (`/api/ai/breakdown`).
  - **AI Priority Analysis:** Evaluates urgency, deadlines, and impact with one-click apply (`/api/ai/analyze-priority`).
  - **AI Daily Planner:** Builds non-overlapping daily time-blocks across open workspace tasks within your start/end window and capacity hours (`/api/ai/generate-planner`).

---

## 📸 Screenshots Showcase

All screenshots are stored under [`assets/screenshots/`](./assets/screenshots/) and presented in end-to-end user workflow order starting from the Landing Page.

### 1. Landing Page
![TaskFlow AI Landing Page](./assets/screenshots/landing.png)

### 2. Dashboard Overview
![TaskFlow AI Dashboard](./assets/screenshots/dashboard.png)

### 3. Interactive Kanban Board
![TaskFlow AI Kanban Board](./assets/screenshots/kanban.png)

### 4. Calendar Schedule
![TaskFlow AI Calendar Schedule](./assets/screenshots/calendar.png)

### 5. Productivity Analytics
![TaskFlow AI Productivity Analytics](./assets/screenshots/analytics.png)

### 6. Workspaces & Team Collaboration
![TaskFlow AI Workspaces & Team Collaboration](./assets/screenshots/workspace.png)

### 7. Gemini AI Workspace Assistant
![TaskFlow AI Assistant](./assets/screenshots/ai-assistant.png)

### 8. Profile & Account Settings
![TaskFlow AI Profile & Account Settings](./assets/screenshots/profile-settings.png)

---

## 👩‍💻 Tech Stack, Architecture & Gemini AI

### 🛠️ Tech Stack
| Layer | Technologies Used |
|---|---|
| **Frontend** | React `18.2.0`, Vite `5.0.8`, React Router DOM `6.20.0` (`HashRouter`), Tailwind CSS `3.3.6`, Axios `1.6.2`, Firebase Web SDK `13.4.0` |
| **Backend** | Node.js, Express `4.18.2`, Mongoose `8.0.0`, `jsonwebtoken` `9.0.2`, `bcryptjs` `2.4.3`, `cors`, `dotenv` |
| **AI SDK** | `@google/genai` `^3.7.0` (default model `gemini-3.5-flash-lite` configured via backend `GEMINI_MODEL`) |
| **Databases** | MongoDB (`User` & `Task` collections), Cloud Firestore rules (`firestore.rules`), Git-ignored local workspace store (`backend/data/workspacesStore.json`) |

### 🧠 Architecture Overview

```text
+-------------------------------------------------------------------------+
|                   React 18 + Vite Frontend (frontend/)                  |
|  AuthContext + WorkspaceContext + Modular Pages & Components            |
|  - ProtectedRoute keyed by user identity (`key={userKey}`)              |
|  - Firebase Auth (Google & Email/Password) + optional Firestore sync    |
|  - Axios REST client -> `/api/auth`, `/api/tasks`, `/api/workspaces`,   |
|    `/api/ai` (VITE_API_URL or `http://localhost:5000/api`)              |
+-----------------------+------------------------------+------------------+
                        |                              |
       Firebase ID Token / HS256 JWT                   | Firebase SDK
                        v                              v
+----------------------------------------+   +----------------------------+
|   Express.js Backend (backend/)        |   |   Firebase Project         |
| - authMiddleware.js (RS256 & HS256)    |   |   (task-management-8455c)  |
| - rateLimitMiddleware.js (15 req/min)  |   | - Firebase Authentication  |
| - authController.js & taskController.js|   | - Firestore Security Rules |
| - workspaceRoutes.js (RBAC & Invites)  |   |   (`firestore.rules`)      |
| - aiRoutes.js + geminiService.js       |   +----------------------------+
+-----------+---------------+------------+
            |               |
            v               v
+-------------------+   +----------------------------------+
| MongoDB (Mongoose)|   | Backend JSON Workspace Store     |
| - User collection |   | (git-ignored `backend/data/`)    |
| - Task collection |   | - workspacesStore.json           |
+-------------------+   +----------------------------------+
```

### ✨ Genuine Gemini AI Boundary
- `GEMINI_API_KEY` is read **exclusively on the backend** inside [`backend/services/geminiService.js`](./backend/services/geminiService.js) and is never placed in `VITE_*` frontend variables or compiled Vite bundles.
- All four routes under `/api/ai` (`backend/routes/aiRoutes.js`, capped at `100kb` JSON body) enforce:
  1. Valid Firebase RS256 ID token or backend HS256 JWT (`401` rejects missing/malformed/unsigned demo tokens).
  2. Sliding-window per-user rate limit (`15 requests / 60s` via `rateLimitMiddleware.js`, returning `429 RATE_LIMITED`).
  3. Active workspace membership authorization (`workspaceAuthService.js`, returning `403 WORKSPACE_FORBIDDEN` for non-members or deactivated accounts).
  4. Missing `GEMINI_API_KEY` returns `503 AI_NOT_CONFIGURED` cleanly without fake static templates.

---

## 📁 Project Folder Structure

```text
Task-Management/
├── .github/
│   └── workflows/
│       └── deploy.yml                   # GitHub Actions workflow deploying frontend/dist to Pages
├── .gitignore                           # Excludes .env, node_modules, dist, coverage, backend/data
├── assets/
│   └── screenshots/                     # Real application UI screenshots (landing page first)
│       ├── landing.png
│       ├── dashboard.png
│       ├── kanban.png
│       ├── calendar.png
│       ├── analytics.png
│       ├── workspace.png
│       ├── ai-assistant.png
│       └── profile-settings.png
├── backend/
│   ├── config/db.js                     # Non-blocking MongoDB Mongoose connection
│   ├── controllers/
│   │   ├── authController.js            # Register, login, Google auth, profile & preferences
│   │   └── taskController.js            # Task CRUD, comments, ObjectId & enum validation guards
│   ├── middleware/
│   │   ├── authMiddleware.js            # Firebase RS256 ID token + backend HS256 JWT verification
│   │   └── rateLimitMiddleware.js       # Per-user 15 req/min limiter for /api/ai
│   ├── models/
│   │   ├── Task.js                      # Mongoose Task schema with comments & activities
│   │   └── User.js                      # Mongoose User schema with saved preferences
│   ├── routes/
│   │   ├── aiRoutes.js                  # /api/ai/* endpoints
│   │   ├── authRoutes.js                # /api/auth/* endpoints
│   │   ├── taskRoutes.js                # /api/tasks/* endpoints
│   │   └── workspaceRoutes.js           # /api/workspaces/* RBAC, invites & tasks endpoints
│   ├── services/
│   │   ├── geminiService.js             # Google GenAI SDK prompts, schemas & error mapping
│   │   └── workspaceAuthService.js      # Workspace authorization & task context loader for AI
│   ├── .env.example                     # Backend environment variable template
│   ├── package.json
│   └── server.js                        # Express server entry point (port 5000)
├── frontend/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── AIAssistant.jsx          # 4-mode Gemini AI UI (Chat, Breakdown, Priority, Planner)
│   │   │   ├── AnalyticsCharts.jsx      # Charts & metrics visualizations
│   │   │   ├── AnalyticsView.jsx        # Workspace KPI dashboard & filters
│   │   │   ├── AuthBackground.jsx
│   │   │   ├── CalendarView.jsx         # Monthly deadline calendar & undated tray
│   │   │   ├── KanbanBoard.jsx          # Drag-and-drop 3-column task board
│   │   │   ├── Logo.jsx
│   │   │   ├── NotificationCenter.jsx   # Invitations, teammate comments & due alerts
│   │   │   ├── PieChart.jsx
│   │   │   ├── ProjectsView.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── TaskCard.jsx             # View -> Comment -> Edit action bar & assignee badge
│   │   │   ├── TaskForm.jsx             # Task modal with shared Assign To Member selector
│   │   │   ├── TopNavbar.jsx
│   │   │   ├── WorkspaceManager.jsx     # Personal/Shared creation, invites & member admin UI
│   │   │   └── profile/                 # Modular Profile & Settings cards & EditProfileModal
│   │   ├── config/firebase.js           # Firebase Auth & Firestore setup
│   │   ├── context/
│   │   │   ├── AuthContext.jsx          # Multi-provider auth & preferences state
│   │   │   └── WorkspaceContext.jsx     # Workspaces, invitations, tasks & projects state
│   │   ├── pages/                       # LandingPage, Login, Register, Dashboard, TaskDetails
│   │   ├── services/                    # aiService, analyticsService, api, firebaseAuthService, workspaceService
│   │   ├── utils/                       # googleOAuth, taskStorage (per-UID storage keys)
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example                     # Frontend Firebase/API environment template
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── firestore.rules                      # Strict Firestore security rules
├── FIREBASE_SETUP.md                    # Firebase Auth, Firestore & GitHub Pages guide
├── LICENSE                              # MIT License
├── TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md
└── README.md
```

---

## 📦 Getting Started: Setup & Running Instructions

### 🚀 Prerequisites
- **Node.js** `v18+` (verified on `v24.16.0`) and **npm**
- **MongoDB** (Local `mongod` or MongoDB Atlas URI — required for `/api/auth` & `/api/tasks` MongoDB persistence)
- **Google Gemini API Key** (required for `/api/ai/*` endpoints)
- **Firebase Web App Credentials** (required for Firebase Google Sign-In & Firebase Auth; see [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md))

### 🛠️ Installation & Configuration

1. **Clone the repository:**
   ```bash
   git clone https://github.com/kumaran247/Task-Management.git
   cd Task-Management
   ```

2. **Backend Setup (`http://localhost:5000`):**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   ```
   Configure `backend/.env` (never commit `.env`):
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/taskflow
   JWT_SECRET=replace_with_strong_random_secret
   FIREBASE_PROJECT_ID=task-management-8455c
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   Start the backend server:
   ```bash
   npm run dev   # nodemon server.js
   # or
   npm start     # node server.js
   ```

3. **Frontend Setup (`http://localhost:3000`):**
   Open a new terminal in `frontend/`:
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   ```
   Configure `frontend/.env`:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=task-management-8455c
   VITE_FIREBASE_STORAGE_BUCKET=your_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   # Optional when running Express outside default localhost:5000:
   # VITE_API_URL=http://localhost:5000/api
   ```
   Run the Vite dev server or production build:
   ```bash
   npm run dev       # Vite dev server on http://localhost:3000 (per frontend/vite.config.js)
   npm run build     # Production build -> frontend/dist/
   npm run preview   # Preview compiled frontend/dist bundle
   ```

---

## 📡 API Documentation

Protected endpoints require `Authorization: Bearer <token>` (Firebase ID token or backend JWT).

### 🔑 Auth & Profile (`/api/auth`)
- `POST /api/auth/register` — Register MongoDB user & issue JWT
- `POST /api/auth/login` — Authenticate credentials & issue JWT
- `POST /api/auth/google` — Sync/sign in user record
- `GET /api/auth/profile` *(Auth)* — Retrieve profile & user preferences
- `PUT /api/auth/profile` *(Auth)* — Update `name`/`displayName` & `http(s)` `photoURL`
- `PUT /api/auth/preferences` *(Auth)* — Persist `defaultWorkspaceId`, `dueAlertsEnabled`, `commentAlertsEnabled`

### 📝 Personal MongoDB Tasks (`/api/tasks`)
- `GET /api/tasks` *(Auth)* — Query tasks (`?status=&priority=&project=&tag=&search=`)
- `GET /api/tasks/:id` *(Auth)* — Get single task (with `ObjectId` & user isolation checks)
- `POST /api/tasks` *(Auth)* — Create task
- `PUT /api/tasks/:id` *(Auth)* — Update task & log status/priority activity
- `POST /api/tasks/:id/comments` *(Auth)* — Add embedded comment & activity entry
- `DELETE /api/tasks/:id` *(Auth)* — Delete task

### 👥 Shared Workspaces & Collaboration (`/api/workspaces`)
- `GET /api/workspaces` *(Auth)* — List user workspaces & pending invitations
- `POST /api/workspaces` *(Auth)* — Create Personal or Shared workspace
- `PATCH /api/workspaces/:workspaceId` *(Auth, Admin)* — Rename / update workspace description
- `DELETE /api/workspaces/:workspaceId` *(Auth, Admin)* — Delete workspace
- `POST /api/workspaces/:workspaceId/invitations` *(Auth, Admin)* — Send member invitation (max 10 non-admin members, 1 Admin)
- `POST /api/workspaces/invitations/:invitationId/accept` *(Auth, Invitee)* — Accept pending invitation
- `POST /api/workspaces/invitations/:invitationId/decline` *(Auth, Invitee)* — Decline pending invitation
- `DELETE /api/workspaces/invitations/:invitationId` *(Auth, Admin)* — Cancel pending invitation
- `PATCH /api/workspaces/:workspaceId/members/:memberUid/status` *(Auth, Admin)* — Activate or deactivate member
- `POST /api/workspaces/:workspaceId/transfer-admin` *(Auth, Admin)* — Transfer single Admin ownership
- `DELETE /api/workspaces/:workspaceId/members/:memberUid` *(Auth, Admin or Self)* — Remove member or self-leave
- `GET /api/workspaces/:workspaceId/data` *(Auth, Active Member)* — Fetch workspace tasks & projects
- `POST /api/workspaces/:workspaceId/tasks` *(Auth, Active Member)* — Create shared task (`assignedToUid`/`Name`/`Email`)
- `PUT /api/workspaces/:workspaceId/tasks/:taskId` *(Auth, Active Member)* — Update shared task
- `POST /api/workspaces/:workspaceId/tasks/:taskId/comments` *(Auth, Active Member)* — Post shared task comment
- `DELETE /api/workspaces/:workspaceId/tasks/:taskId` *(Auth, Active Member)* — Delete shared task
- `POST /api/workspaces/:workspaceId/projects` *(Auth, Active Member)* — Add project
- `DELETE /api/workspaces/:workspaceId/projects` *(Auth, Active Member)* — Remove/hide project

### 🤖 Gemini AI (`/api/ai`)
- `POST /api/ai/chat` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/breakdown` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/analyze-priority` *(Auth, 15/min, Workspace Scoped)*
- `POST /api/ai/generate-planner` *(Auth, 15/min, Workspace Scoped)*

---

## 🔒 Security, Deployment & QA Status

- **Secret Protection:** `.env`, `backend/data/`, `node_modules/`, and `frontend/dist/` are excluded via [`.gitignore`](./.gitignore); only placeholder `.env.example` templates are tracked.
- **Deployment Status:**
  - **Frontend:** [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) builds `frontend/dist` with repository secrets (`VITE_FIREBASE_*`) and deploys via GitHub Pages (configure **Settings → Pages → Source: GitHub Actions**).
  - **Backend:** Requires hosting `backend/` on a Node.js host (Render, Railway, Fly.io, or VPS) with `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`, plus setting `VITE_API_URL` in frontend build secrets.
  - **Cloud Firestore:** [`firestore.rules`](./firestore.rules) enforces strict authentication/membership/role rules and must be published once Cloud Firestore API is enabled in Firebase Console (`task-management-8455c`).
- **QA & Testing Summary ([`TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md`](./TASKFLOW_AI_COMPLETE_WEBSITE_QA_REPORT.md)):**
  - **Isolated MongoDB CRUD (`12/12` PASS):** User registration/login, profile & preference persistence, filtered queries, comments, cross-user `404` isolation, invalid `ObjectId`/`enum` `400` validation, and AI grounding.
  - **5-Account Multi-User Flow (`PASS`):** Verified registration, RBAC invitations, max `1 Admin / 10 Members` limits, deactivation/reactivation (`403`/`200`), Admin role transfer, assigned tasks, comments, `NotificationCenter` self-comment exclusion, deterministic analytics, component SSR rendering, and all 4 live Gemini AI endpoints.
  - **AI Security & Build Checks (`9/9` PASS):** Verified `vite build` (`frontend/dist/`), backend `node --check`, rate limiting (`429`), strict token guards (`401`/`403`), and clean bundle hygiene.
  - **Known Limitations:** Automated live Chrome DevTools browser walkthrough (`DevToolsActivePort` inactive on host Chrome) and live Cloud Firestore network rules execution (`403` Cloud Firestore API disabled in `task-management-8455c`) remain environment prerequisites.

---

## 🤝 How to Contribute & Report Issues

### 🤝 Contributing
1. **Fork the repository.**
2. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Commit your changes:**
   ```bash
   git commit -m "feat: add meaningful improvement"
   ```
4. **Push to your branch:**
   ```bash
   git push origin feature/your-feature-name
   ```
5. **Open a Pull Request** describing what changed and how it was verified.

### 🐛 Reporting Issues
If you run into setup issues or bugs, check or open an issue in [GitHub Issues](https://github.com/kumaran247/Task-Management/issues) with:
- Clear title and reproduction steps
- Environment details (OS, Node.js version, browser)
- Relevant console/server error logs

---

## 🔥 Conclusion & Author

Thank you for exploring **TaskFlow AI**! Built to unify clean UI workflows, isolated multi-workspace collaboration, and genuine server-side Gemini AI assistance.

- **Author:** Kumaran R T
- **GitHub:** https://github.com/kumaran247
- **Repository:** https://github.com/kumaran247/Task-Management
- **LinkedIn:** https://www.linkedin.com/in/kumaran24/
- **License:** Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for more information.

<div align="center">
  ⭐ <strong>If you found this project helpful, please consider giving it a star on GitHub!</strong> ⭐
</div>
