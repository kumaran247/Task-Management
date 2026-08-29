<div align="center">

  <h1>⚡ TaskFlow — Full-Stack Task Management Platform</h1>

  <p>
    <strong>A high-performance, responsive full-stack task management platform built on the MERN stack with modern dashboard analytics, AI assistance, Kanban boards, and collaborative task tracking.</strong>
  </p>

  <p>
    <a href="https://github.com/kumaran247/Task-Management/stargazers"><img src="https://img.shields.io/github/stars/kumaran247/Task-Management?style=for-the-badge&color=E44332" alt="Stars Badge"/></a>
    <a href="https://github.com/kumaran247/Task-Management/network/members"><img src="https://img.shields.io/github/forks/kumaran247/Task-Management?style=for-the-badge&color=orange" alt="Forks Badge"/></a>
    <a href="https://github.com/kumaran247/Task-Management/issues"><img src="https://img.shields.io/github/issues/kumaran247/Task-Management?style=for-the-badge&color=blue" alt="Issues Badge"/></a>
    <a href="https://github.com/kumaran247/Task-Management/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge" alt="License Badge"/></a>
  </p>

  <p>
    <a href="https://kumaran247.github.io/Task-Management/"><strong>🔗 Live Demo »</strong></a> ·
    <a href="https://github.com/kumaran247/Task-Management/issues/new">Report Bug</a> ·
    <a href="https://github.com/kumaran247/Task-Management/issues/new">Request Feature</a>
  </p>

</div>

---

## 📑 Table of Contents

- [📖 Project Overview](#-project-overview)
- [📸 Screenshots & UI Tour](#-screenshots--ui-tour)
- [✨ Key Features](#-key-features)
- [🛠️ Tech Stack & Tools](#️-tech-stack--tools)
- [📁 Project Structure](#-project-structure)
- [🚀 Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Clone Repository](#1-clone-the-repository)
  - [2. Backend Setup](#2-backend-setup)
  - [3. Frontend Setup](#3-frontend-setup)
- [📡 API Documentation](#-api-documentation)
- [🤝 How to Contribute](#-how-to-contribute)
- [📄 License](#-license)
- [👨‍💻 Author & Acknowledgements](#-author--acknowledgements)

---

## 📖 Project Overview

**TaskFlow** is designed to streamline day-to-day productivity and project coordination. It bridges task planning, execution tracking, deadline monitoring, and workload distribution into a single cohesive workspace.

Built with modern MERN architecture, TaskFlow delivers lightning-fast UI responsiveness, interactive analytics, drag-and-drop Kanban organization, AI-powered bulk task creation, and secure JWT authentication.

### Why TaskFlow?
- 🎯 **Effortless Organization**: Group tasks by project, priority, tag, or deadline.
- 📊 **Productivity Insights**: Real-time status breakdown charts and workload velocity analytics.
- ⚡ **Interactive Kanban & Calendar**: Visualize milestones across stages and calendar schedules.
- 🤖 **AI Assistant Integration**: Break complex goals down into actionable task milestones automatically.
- 🔒 **Enterprise-Grade Security**: Secure password hashing with bcrypt, JWT token validation, and protected API routes.

---

## 📸 Screenshots & UI Tour

<div align="center">

### 📊 Modern Dashboard & Productivity Metrics
<img width="100%" alt="TaskFlow Dashboard" src="https://github.com/user-attachments/assets/a5785e3a-428f-4292-ad3c-7df6ab986b18" />

---

### 👤 Secure Login & Authentication
<img width="100%" alt="TaskFlow Login" src="https://github.com/user-attachments/assets/e3f857ed-5348-4eb9-bdae-5cb81568be37" />

---

### 📝 User Registration
<img width="100%" alt="TaskFlow Register" src="https://github.com/user-attachments/assets/1ba5872f-6760-41a2-9416-9e8bb5ff7f97" />

---

### 📋 Detailed Task Inspector & Activity Timeline
<img width="100%" alt="Task Details Page" src="https://github.com/user-attachments/assets/79fae946-535d-43a2-b041-327e84e01819" />

---

### ➕ Task Creation & Milestone Builder Modal
<img width="100%" alt="Task Creation Modal" src="https://github.com/user-attachments/assets/11779278-eccf-44da-8e5f-a13632fb3866" />

</div>

---

## ✨ Key Features

- **🔐 User Authentication & Authorization**:
  - Secure registration and login with JSON Web Tokens (JWT).
  - Password encryption via `bcrypt.js`.
  - Google OAuth 2.0 integration support.
  - Persistent login state and automatic token renewal.

- **🗂️ Task Management (CRUD)**:
  - Create, read, edit, and delete tasks with instant optimistic updates.
  - Categorize tasks by Project (*Website Redesign, Mobile App, API Platform, General*).
  - Assign Priorities (*Low, Medium, High*) and Statuses (*Pending, In Progress, Completed*).
  - Add Tags and Due Dates with Overdue alerts.

- **📌 Interactive Kanban Board**:
  - Drag-and-drop or one-click status transitions across Pending, In Progress, and Completed columns.

- **📅 Calendar View**:
  - Month/Day matrix displaying tasks scheduled by due dates with quick-action creation.

- **📈 Analytics & Velocity Distribution**:
  - Interactive SVG Pie and Donut charts showing completion rates and capacity breakdown.

- **💬 Discussion & Audit Trail**:
  - Threaded comments and real-time activity history logging on task detail pages.

- **🌗 Dark / Light Mode Support**:
  - System-wide theme switcher tailored with custom Tailwind CSS palettes.

---

## 🛠️ Tech Stack & Tools

### Frontend
- **Framework**: [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Routing**: [React Router DOM v6](https://reactrouter.com/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **HTTP Client**: [Axios](https://axios-http.com/)
- **Icons**: Unicode & SVG Vector Icons

### Backend
- **Runtime Environment**: [Node.js](https://nodejs.org/)
- **Web Framework**: [Express.js](https://expressjs.com/)
- **Database**: [MongoDB](https://www.mongodb.com/) via [Mongoose ODM](https://mongoosejs.com/)
- **Security**: [JSON Web Token (jsonwebtoken)](https://jwt.io/), [bcryptjs](https://www.npmjs.com/package/bcryptjs)
- **Middleware**: [CORS](https://www.npmjs.com/package/cors), [dotenv](https://www.npmjs.com/package/dotenv)

---

## 📁 Project Structure

```bash
Task-Management/
├── backend/
│   ├── config/
│   │   └── db.js                 # MongoDB connection setup
│   ├── controllers/
│   │   ├── authController.js     # User registration, login & Google Auth
│   │   └── taskController.js     # Task CRUD, comments & activities
│   ├── middleware/
│   │   └── authMiddleware.js     # JWT verification middleware
│   ├── models/
│   │   ├── Task.js               # Task schema (title, status, priority, comments)
│   │   └── User.js               # User schema
│   ├── routes/
│   │   ├── authRoutes.js         # Authentication endpoints
│   │   └── taskRoutes.js         # Task endpoints
│   ├── package.json
│   └── server.js                 # Server entry point
│
├── frontend/
│   ├── public/                   # Static public assets
│   ├── src/
│   │   ├── components/           # Reusable UI components
│   │   │   ├── AIAssistant.jsx
│   │   │   ├── AnalyticsView.jsx
│   │   │   ├── AuthBackground.jsx
│   │   │   ├── CalendarView.jsx
│   │   │   ├── KanbanBoard.jsx
│   │   │   ├── Logo.jsx
│   │   │   ├── NotificationCenter.jsx
│   │   │   ├── PieChart.jsx
│   │   │   ├── ProjectsView.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── TaskCard.jsx
│   │   │   ├── TaskForm.jsx
│   │   │   └── TopNavbar.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx   # Global user auth state
│   │   │   └── ThemeContext.jsx  # Dark/Light theme state
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx     # Central workspace
│   │   │   ├── LandingPage.jsx   # Public landing page
│   │   │   ├── Login.jsx         # Sign in page
│   │   │   ├── Register.jsx      # Sign up page
│   │   │   └── TaskDetails.jsx   # Single task overview
│   │   ├── services/
│   │   │   └── api.js            # Axios client & endpoints
│   │   ├── utils/
│   │   │   └── googleOAuth.js    # Google OAuth helper
│   │   ├── App.jsx               # Route definitions
│   │   └── main.jsx              # React DOM mounting
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── docs/                         # GitHub Pages deployment distribution
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

Follow these step-by-step instructions to get a local copy up and running.

### Prerequisites

Make sure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (`v16.0.0` or higher)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [MongoDB](https://www.mongodb.com/) (Local installation or [MongoDB Atlas](https://www.mongodb.com/atlas) connection URI)
- [Git](https://git-scm.com/)

---

### 1. Clone the Repository

```bash
git clone https://github.com/kumaran247/Task-Management.git
cd Task-Management
```

---

### 2. Backend Setup

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the `backend/` folder:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/taskmanagement
   JWT_SECRET=your_super_secret_jwt_key_here
   ```

4. Start the backend server:
   ```bash
   npm start
   # or with nodemon for development:
   npm run dev
   ```
   *The server will start on `http://localhost:5000`.*

---

### 3. Frontend Setup

1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. (Optional) Create a `.env` file in `frontend/`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The application will be live at `http://localhost:3000`.*

---

## 📡 API Documentation

### 🔑 Authentication Routes (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user account | No |
| `POST` | `/api/auth/login` | Authenticate user & return JWT token | No |
| `POST` | `/api/auth/google` | Google OAuth registration / sign in | No |

---

### 📝 Task Routes (`/api/tasks`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Fetch all tasks for logged-in user | Yes (JWT) |
| `GET` | `/api/tasks/:id` | Get details of a single task | Yes (JWT) |
| `POST` | `/api/tasks` | Create a new task milestone | Yes (JWT) |
| `PUT` | `/api/tasks/:id` | Update an existing task | Yes (JWT) |
| `POST` | `/api/tasks/:id/comments` | Add a comment/update to task | Yes (JWT) |
| `DELETE` | `/api/tasks/:id` | Delete a task | Yes (JWT) |

---

## 🤝 How to Contribute

Contributions make the open-source community an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

1. **Fork the Project**
2. **Create your Feature Branch**:
   ```bash
   git checkout -b feature/AmazingFeature
   ```
3. **Commit your Changes**:
   ```bash
   git commit -m "feat: Add AmazingFeature"
   ```
4. **Push to the Branch**:
   ```bash
   git push origin feature/AmazingFeature
   ```
5. **Open a Pull Request**

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for more information.

---

## 👨‍💻 Author & Acknowledgements

**Kumaran**
- GitHub: [@kumaran247](https://github.com/kumaran247)
- Repository: [Task-Management](https://github.com/kumaran247/Task-Management)

⭐️ *If you found this project helpful, please give it a star on GitHub!*
