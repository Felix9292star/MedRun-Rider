import {
  doc, getDoc, setDoc, updateDoc, collection,
  query, where, onSnapshot, serverTimestamp,
} from 'firebase/firestore';
import { signInWithPhoneNumber, signOut } from 'firebase/auth';
import { db, auth } from '../firebase';

const C_RIDERS = 'riders';
const C_ORDERS = 'orders';

// ─── Auth ─────────────────────────────────────────────────────────────────────

const fakeVerifier = {
  type: 'recaptcha',
  verify: () => Promise.resolve('fake-token'),
  _reset: () => {},
};
let _confirmation = null;

export const sendOTP = async (phoneNumber) => {
  _confirmation = await signInWithPhoneNumber(auth, phoneNumber, fakeVerifier);
  return _confirmation.verificationId;
};

export const verifyOTP = async (code) => {
  if (!_confirmation) throw new Error('Session expired. Please resend.');
  const result = await _confirmation.confirm(code);
  _confirmation = null;
  return result.user;
};

export const riderSignOut = () => signOut(auth);

// ─── Rider profile ────────────────────────────────────────────────────────────

export const getRiderByPhone = async (phone) => {
  const normalized = phone.replace(/\s/g, '');
  const snap = await getDoc(doc(db, C_RIDERS, normalized));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

/** Creates or updates rider record on login. */
export const upsertRider = async (uid, phone, pushToken) => {
  const normalized = phone.replace(/\s/g, '');
  const existing   = await getRiderByPhone(phone);
  await setDoc(doc(db, C_RIDERS, normalized), {
    uid,
    phone:       normalized,
    firstName:   existing?.firstName ?? '',
    lastName:    existing?.lastName  ?? '',
    pushToken:   pushToken ?? existing?.pushToken ?? '',
    isActive:    true,
    updatedAt:   serverTimestamp(),
    createdAt:   existing?.createdAt ?? serverTimestamp(),
  }, { merge: true });
};

export const updatePushToken = async (phone, token) => {
  const normalized = phone.replace(/\s/g, '');
  await setDoc(doc(db, C_RIDERS, normalized), { pushToken: token, updatedAt: serverTimestamp() }, { merge: true });
};

// ─── Deliveries ───────────────────────────────────────────────────────────────

const toISO = (ts) => {
  if (!ts) return new Date().toISOString();
  if (ts?.toDate) return ts.toDate().toISOString();
  return ts;
};

/** Real-time listener for deliveries assigned to this rider (by phone). */
export const subscribeToMyDeliveries = (riderPhone, callback) => {
  const normalized = riderPhone.replace(/\s/g, '');
  const q = query(
    collection(db, C_ORDERS),
    where('rider.phone', '==', normalized),
  );
  return onSnapshot(q, (snap) => {
    callback(
      snap.docs
        .map(d => ({ id: d.id, ...d.data(), createdAt: toISO(d.data().createdAt) }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );
  });
};

/** Subscribe to a single order — for real-time customer location. */
export const subscribeToOrder = (orderId, callback) =>
  onSnapshot(doc(db, C_ORDERS, orderId), snap => {
    if (snap.exists()) callback({ id: snap.id, ...snap.data() });
  });

/** Rider updates their live location on the order. */
export const updateRiderLocation = async (orderId, coords) => {
  await updateDoc(doc(db, C_ORDERS, orderId), {
    riderLocation: {
      lat:       coords.latitude,
      lng:       coords.longitude,
      heading:   coords.heading ?? 0,
      updatedAt: serverTimestamp(),
    },
  });
};

/** Rider marks delivery complete. */
export const markDelivered = async (orderId) => {
  const timeStr = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  // Read + rewrite full array to avoid dot-notation map conversion bug
  const snap = await getDoc(doc(db, C_ORDERS, orderId));
  const raw  = snap.data()?.timeline ?? [];
  const tl   = Array.isArray(raw)
    ? raw
    : Object.keys(raw).sort((a,b) => Number(a)-Number(b)).map(k => raw[k]);
  if (tl[5]) tl[5] = { ...tl[5], done: true, time: timeStr };
  await updateDoc(doc(db, C_ORDERS, orderId), {
    status: 'delivered', timeline: tl, updatedAt: serverTimestamp(),
  });
};
