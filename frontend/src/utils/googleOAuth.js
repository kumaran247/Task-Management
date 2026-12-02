import { signInWithGoogle } from '../services/firebaseAuthService';

/**
 * Initiates Google Sign-In via Firebase Authentication.
 */
export const triggerGoogleOAuth = () => signInWithGoogle();
