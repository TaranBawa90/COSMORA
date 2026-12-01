import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, signInAnonymously } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-project.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-project',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-project.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456789:web:abcdef',
};

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);
const functions = getFunctions(app);

if (import.meta.env.VITE_FIREBASE_USE_EMULATOR === 'true') {
  connectFirestoreEmulator(db, 'localhost', 8080);
  connectFunctionsEmulator(functions, 'localhost', 5001);
}

let currentUserId: string | null = null;

export async function getOrCreateUserId(): Promise<string> {
  if (currentUserId) return currentUserId;

  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      currentUserId = currentUser.uid;
      return currentUserId;
    }

    const response = await signInAnonymously(auth);
    currentUserId = response.user.uid;
    return currentUserId;
  } catch (error) {
    console.error('Failed to get/create user ID:', error);
    const fallbackId = `anon-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    currentUserId = fallbackId;
    return fallbackId;
  }
}

export { db, auth, functions };
export { GoogleAuthProvider };