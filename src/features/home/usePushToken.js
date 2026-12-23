// Sends this device's FCM token to the backend for the signed-in account, the
// job the old Home page (Screen/Version2_O/HomePage.js, getDeviceToken) did.
// With NEW_UI on that page never opens, so without this no token reached
// /users/updateFCMToken and pushes didn't arrive. Same call and payload
// ({email, fcmToken}); App.js still asks for the notification permission.
//
// Sent once per app run for each account and token, and again whenever
// Firebase refreshes the token. A failed send is retried the next time Home
// opens. Not stored on the phone: a re-login always sends again, whatever the
// backend did with the old token at logout. The backend keeps one token per
// account, so the device that sent last is the one that gets pushes.
import {useEffect} from 'react';
import {updateFCMToken} from '@legacy/index';

const sent = new Set(); // `${email}|${token}` sent in this app run

function messagingOrNull() {
  try {
    return require('@react-native-firebase/messaging').default();
  } catch {
    return null; // tests, or a build without Firebase
  }
}

export async function sendPushToken(email, token) {
  const key = `${email}|${token}`;
  if (!email || !token || sent.has(key)) {
    return false;
  }
  try {
    const res = await updateFCMToken(JSON.stringify({email, fcmToken: token}));
    if (res?.data?.success === false) {
      throw new Error(res?.data?.message || 'not saved');
    }
    sent.add(key);
    if (__DEV__) {
      console.log('[push] token sent');
    }
    return true;
  } catch (e) {
    if (__DEV__) {
      console.log('[push] token not sent:', e?.response?.status || '', e?.response?.data?.message || e?.message);
    }
    return false;
  }
}

export function usePushToken(email) {
  useEffect(() => {
    const m = email ? messagingOrNull() : null;
    if (!m) {
      return undefined;
    }
    let alive = true;
    m.getToken()
      .then(t => alive && sendPushToken(email, t))
      .catch(e => __DEV__ && console.log('[push] no token:', e?.message));
    const off = m.onTokenRefresh(t => sendPushToken(email, t));
    return () => {
      alive = false;
      off?.();
    };
  }, [email]);
}

export function __resetPushToken() {
  sent.clear();
}
