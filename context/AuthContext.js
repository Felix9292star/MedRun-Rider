import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { auth } from '../firebase';
import { upsertRider, getRiderByPhone, updatePushToken } from '../services/riderService';

const AuthContext = createContext(null);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
});

/** Registers push token in the background — never blocks the UI. */
const registerPushTokenAsync = async (phone) => {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    if (!projectId) return; // Expo Go — skip silently
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await updatePushToken(phone, token);
  } catch { /* non-fatal */ }
};

export function AuthProvider({ children }) {
  const [rider,   setRider]   = useState(null);
  const [fbUser,  setFbUser]  = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);

      if (user) {
        try {
          const phone = user.phoneNumber;

          // 1. Load profile immediately — this is the fast path that unblocks the UI
          let profile = await getRiderByPhone(phone);
          if (!profile) {
            await upsertRider(user.uid, phone, null);
            profile = await getRiderByPhone(phone);
          }

          setRider(profile);
          setLoading(false); // ← show dashboard NOW, don't wait for push token

          // 2. Register push token in the background after UI is already visible
          registerPushTokenAsync(phone);
        } catch (e) {
          console.error('Rider auth error:', e);
          setLoading(false);
        }
      } else {
        setRider(null);
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  return (
    <AuthContext.Provider value={{ rider, setRider, fbUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useRider = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useRider must be inside AuthProvider');
  return ctx;
};
