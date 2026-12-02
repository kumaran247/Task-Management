# Firebase Google Authentication & User-Specific Task Storage Guide

## 1. Where Firebase & Google OAuth Configuration Goes

### Frontend Environment Variables (`frontend/.env`)
Vite reads environment variables prefixed with `VITE_` from `frontend/.env` during local development and production builds.

1. Copy `frontend/.env.example` to `frontend/.env`:
   ```bash
   cp frontend/.env.example frontend/.env
   ```
2. Fill in the 6 values from **Firebase Console -> Project Settings -> General -> Your apps -> Web app**:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
3. Never commit `frontend/.env` (excluded by `.gitignore`).

### Google OAuth Client (`Task Management Web`)
- **Do NOT put the Google OAuth Client Secret in frontend code or `VITE_*` variables.** Everything inside `frontend/` is bundled into public client-side JavaScript.
- If using **Firebase Authentication's built-in Google Provider**:
  1. Open **Firebase Console -> Authentication -> Sign-in method -> Google -> Enable**.
  2. Under **Web SDK configuration**, Firebase normally auto-creates/links a Web Client ID, or you can expand **Web SDK configuration** and enter the **Web client ID** and **Web client secret** from your existing Google Cloud OAuth Client (`Task Management Web`) directly inside the **Firebase Console** (server-side inside Firebase, never in frontend code).
  3. In **Google Cloud Console -> APIs & Services -> Credentials -> Task Management Web**:
     - **Authorized JavaScript origins**:
       - `https://kumaran247.github.io`
       - `https://<your-firebase-project-id>.firebaseapp.com`
       - `http://localhost:3000` (and `http://localhost:5173` if using default Vite port)
     - **Authorized redirect URIs**:
       - `https://<your-firebase-project-id>.firebaseapp.com/__/auth/handler`
       - (If using a custom `authDomain`, use `https://<custom-auth-domain>/__/auth/handler`)
  4. In **Firebase Console -> Authentication -> Settings -> Authorized domains**, ensure both are listed:
     - `kumaran247.github.io`
     - `localhost`

---

## 2. GitHub Pages & GitHub Actions Secrets Setup

This repository includes `.github/workflows/deploy.yml`, which builds `frontend/` and deploys `frontend/dist` to GitHub Pages.

1. Go to **GitHub Repository -> Settings -> Secrets and variables -> Actions -> Repository secrets**.
2. Add these 6 secrets:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. Go to **Settings -> Pages -> Build and deployment -> Source** and select **GitHub Actions**.
4. Push to `main` (or trigger the workflow manually from **Actions**).

---

## 3. User-Specific Task Storage Integration Plan

### Current Behavior (Preserved)
- Tasks are currently stored in `localStorage` under `taskflow_tasks_<userIdentifier>` (and synced with the Express/MongoDB backend when `VITE_API_URL` or `localhost:5000` is running).
- For Firebase Google users, `userIdentifier` resolves to `user.uid` (`taskflow_tasks_<uid>`), isolating tasks per Firebase user on the browser without migrating or deleting any existing `localStorage` tasks.

### Optional Cloud Storage Upgrade (Firestore)
- `frontend/src/services/firestoreTaskService.js` provides a separate, opt-in Firestore task service using the per-user subcollection path:
  - `users/{uid}/tasks/{taskId}`
- `firestore.rules` enforces strict per-user isolation so authenticated users can only read, create, update, and delete tasks inside their own `users/{uid}/tasks` path (`request.auth != null && request.auth.uid == userId`).
- To enable Firestore later:
  1. Create a Firestore database in Firebase Console.
  2. Deploy `firestore.rules` (`firebase deploy --only firestore:rules` or paste into Firebase Console -> Firestore Database -> Rules).
  3. Wire `Dashboard.jsx` and `TaskDetails.jsx` to call `firestoreTaskService` when `user?.provider === 'google'` (with an explicit user-triggered import option if you later want to import existing `localStorage` tasks).
