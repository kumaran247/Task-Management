# Firebase Authentication & Multi-Workspace Setup Guide

## 1. Firebase & Google OAuth Configuration

### Frontend Environment Variables (`frontend/.env`)
Vite reads environment variables prefixed with `VITE_` from `frontend/.env` during local development and production builds.

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Never commit `frontend/.env` (excluded by `.gitignore`) or store OAuth Client Secrets in frontend code.

### Firebase Console Checklist (`task-management-8455c`)
1. **Authentication -> Sign-in method**:
   - Enable **Google** (and optionally **Email/Password** if you want email/password users to also collaborate in Shared Workspaces via Firebase UIDs).
2. **Authentication -> Settings -> Authorized domains**:
   - Ensure `kumaran247.github.io` and `localhost` are listed.
3. **Cloud Firestore**:
   - Open **Firestore Database -> Create database** (choose Production mode and your region).
   - Deploy the rules from `firestore.rules` (either paste into **Firestore Database -> Rules -> Publish**, or run `firebase deploy --only firestore:rules` if using Firebase CLI).

---

## 2. Firestore Collection Architecture

- `users/{uid}`: Basic user directory (`uid`, `email`, `displayName`, `photoURL`, `updatedAt`) for member display.
- `workspaces/{workspaceId}`:
  - Personal workspaces use deterministic ID `personal_{uid}` (`type: 'personal'`, `ownerId: uid`, `memberIds: [uid]`).
  - Shared workspaces use unique auto-generated IDs (`type: 'shared'`, `name`, `description`, `ownerId`, `memberIds`, `createdBy`, `createdAt`, `updatedAt`).
- `workspaces/{workspaceId}/members/{uid}`: Membership and role (`owner`, `admin`, `member`), `email`, `displayName`, `photoURL`, `joinedAt`.
- `workspaces/{workspaceId}/projects/{projectId}`: Workspace-scoped custom projects (`workspaceId`, `name`, `icon`, `color`, `description`, `createdBy`, `createdAt`, `updatedAt`).
- `workspaces/{workspaceId}/tasks/{taskId}`: Workspace-scoped tasks (`workspaceId`, `title`, `description`, `status`, `priority`, `dueDate`, `project`, `tags`, `estimatedTime`, `comments`, `activities`, `createdBy`, `createdAt`, `updatedAt`).
- `invitations/{invitationId}`: Pending/accepted/declined workspace invitations (`workspaceId`, `workspaceName`, `invitedEmail`, `invitedByUid`, `invitedByName`, `invitedByEmail`, `role`, `status`, `acceptedByUid`, `createdAt`, `updatedAt`).

---

## 3. GitHub Pages & GitHub Actions Secrets

Add all 6 `VITE_FIREBASE_*` keys under **GitHub Repository -> Settings -> Secrets and variables -> Actions -> Repository secrets**, and set **Settings -> Pages -> Build and deployment -> Source** to **GitHub Actions** so `.github/workflows/deploy.yml` builds and deploys `frontend/dist`.
