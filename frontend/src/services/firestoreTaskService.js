/**
 * Opt-in Firestore Task Service (Prepared for future cloud task persistence)
 *
 * NOTE: Firestore is NOT currently initialized or active in TaskFlow.
 * TaskFlow currently stores tasks in localStorage keyed by `taskflow_tasks_<uid>`
 * (or the Express/MongoDB backend API when running locally) and does NOT
 * automatically migrate localStorage data.
 *
 * Path schema: `users/{uid}/tasks/{taskId}`
 * Every task document is strictly isolated beneath the authenticated user's UID and
 * protected by `firestore.rules`.
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { app, isFirebaseConfigured } from '../config/firebase';

const getDbInstance = () => {
  if (!isFirebaseConfigured || !app) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return getFirestore(app);
};

const getUserTasksCollection = (uid) => {
  const db = getDbInstance();
  if (!uid) {
    throw new Error('Authenticated user UID is required to access private tasks.');
  }
  return collection(db, 'users', uid, 'tasks');
};

export const firestoreTaskService = {
  async listUserTasks(uid) {
    const tasksRef = getUserTasksCollection(uid);
    const q = query(tasksRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({
      _id: docSnap.id,
      ...docSnap.data(),
    }));
  },

  async createUserTask(uid, taskData) {
    const tasksRef = getUserTasksCollection(uid);
    const payload = {
      ...taskData,
      userId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(tasksRef, payload);
    return {
      _id: docRef.id,
      ...taskData,
      userId: uid,
      createdAt: new Date().toISOString(),
    };
  },

  async updateUserTask(uid, taskId, updates) {
    const db = getDbInstance();
    if (!uid || !taskId) {
      throw new Error('Both user UID and task ID are required.');
    }
    const taskDocRef = doc(db, 'users', uid, 'tasks', taskId);
    await updateDoc(taskDocRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    return { _id: taskId, ...updates };
  },

  async deleteUserTask(uid, taskId) {
    const db = getDbInstance();
    if (!uid || !taskId) {
      throw new Error('Both user UID and task ID are required.');
    }
    const taskDocRef = doc(db, 'users', uid, 'tasks', taskId);
    await deleteDoc(taskDocRef);
  },
};
