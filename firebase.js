import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey:            'AIzaSyCW8fv2sc_uZnocGZ4yK_2ElSd_bb2o-oo',
  authDomain:        'epharm-1e882.firebaseapp.com',
  projectId:         'epharm-1e882',
  storageBucket:     'epharm-1e882.firebasestorage.app',
  messagingSenderId: '570142378932',
  appId:             '1:570142378932:web:63858015c553afc653c0e1',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth;
try {
  auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
} catch { auth = getAuth(app); }

export { auth };
export const db = getFirestore(app);
export default app;
