import {useContext, useEffect} from 'react';
import {AppState, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import auth from '@react-native-firebase/auth';
import {firebase} from '@react-native-firebase/database';
import api from './config/api';
import {AppContext} from '../Context/AppContext';
import {IS_STAGING} from '../../src/services/env';
import {
  actionName,
  canRetry,
  deviceBlock,
  fullRecord,
  offlineRecord,
  screenName,
  stateFor,
  uidOf,
} from './presenceRecord';

/**
 * Live status for the admin dashboard (fracspace-admin): while a user is
 * logged in, the app keeps /status/{userId} in Firebase Realtime Database up
 * to date (online, foreground/background, current screen, last key action).
 * The app never reads it. See the "Live Status — Data Shape for the App" doc.
 *
 * Built like analytics.js: every call is fire-and-forget and never blocks or
 * breaks a screen. If the backend's token endpoint isn't there yet (404/503),
 * nothing is written and the start is tried again later.
 */

// The database is in Singapore, so its URL must be given.
const DB_URL = 'https://fracspace-a1097-default-rtdb.asia-southeast1.firebasedatabase.app';
const TS = () => firebase.database.ServerValue.TIMESTAMP;
const db = () => firebase.app().database(DB_URL);

let uid = null; // the user presence runs (or is starting) for
let gen = 0; // bumps on every start/stop, so a slow start can't outlive a logout
let starting = false;
let statusRef = null;
let connectedRef = null;
let onConnected = null;
let lastScreen = null;
let lastAction = null;
let failedAt = 0;

// Debug builds only: one line per step, to check presence on a test phone.
const log = (...a) => {
  if (__DEV__) {
    console.log('[presence]', ...a);
  }
};
const quiet = p => {
  if (p && typeof p.catch === 'function') {
    p.catch(() => {});
  }
};
const write = values => {
  try {
    quiet(statusRef?.update({...values, lastSeen: TS()}));
  } catch (e) {
    // ignore
  }
};

function device() {
  try {
    return deviceBlock(Platform.OS, DeviceInfo.getModel(), DeviceInfo.getVersion());
  } catch (e) {
    return null;
  }
}

async function firebaseToken() {
  const raw = await AsyncStorage.getItem('mytoken');
  const jwt = raw?.replace(/^['"]+|['"]+$/g, '');
  if (!jwt) {
    throw new Error('not signed in');
  }
  const res = await api.get('users/firebase-token', {
    headers: {Authorization: `Bearer ${jwt}`, 'x-api-key': 'Fracspace@2024'},
    timeout: 15000,
  });
  const token = res?.data?.firebaseToken;
  if (!res?.data?.success || !token) {
    throw new Error('no firebase token');
  }
  return token;
}

/** Called once the profile is loaded. Safe to call again with the same user. */
export async function startPresence(userId) {
  // DB_URL is the live dashboard's database: testers must not show up in it.
  if (IS_STAGING) {
    return;
  }
  if (!userId || (userId === uid && (statusRef || starting))) {
    return;
  }
  if (uid && uid !== userId) {
    await stopPresence();
  }
  const mine = ++gen;
  uid = userId;
  starting = true;
  try {
    // Firebase keeps the sign-in between launches: only ask the backend when needed.
    if (auth().currentUser?.uid !== userId) {
      if (auth().currentUser) {
        await auth().signOut();
      }
      const token = await firebaseToken();
      if (mine !== gen) {
        return;
      }
      await auth().signInWithCustomToken(token);
    }
    if (mine !== gen) {
      return;
    }
    const d = db();
    statusRef = d.ref(`status/${userId}`);
    connectedRef = d.ref('.info/connected');
    // Every time the connection comes up: onDisconnect first, then the full record,
    // so a drop between the two can't leave the user stuck online.
    onConnected = connectedRef.on('value', async snap => {
      if (snap.val() !== true || mine !== gen || !statusRef) {
        return;
      }
      try {
        log('connected: writing the record');
        await statusRef.onDisconnect().update(offlineRecord(TS()));
        await statusRef.update(
          fullRecord({appState: AppState.currentState, screen: lastScreen, action: lastAction, device: device()}, TS()),
        );
      } catch (e) {
        log('write failed:', e?.code || e?.message); // written again on the next connect
      }
    });
    failedAt = 0;
    log('started for', userId);
  } catch (e) {
    if (mine === gen) {
      failedAt = Date.now(); // tried again on a later foreground
      log('not started:', e?.response?.status || '', e?.response?.data?.message || e?.code || e?.message);
    }
  } finally {
    if (mine === gen) {
      starting = false;
    }
  }
}

/** Logout / delete account: cancel onDisconnect, remove the record, sign out. */
export async function stopPresence() {
  gen++;
  starting = false;
  const ref = statusRef;
  try {
    if (connectedRef && onConnected) {
      connectedRef.off('value', onConnected);
    }
  } catch (e) {}
  statusRef = connectedRef = onConnected = null;
  uid = null;
  lastAction = null;
  failedAt = 0;
  try {
    if (ref) {
      // Order matters: without the cancel, the closing connection writes the
      // offline record back and re-creates the logged-out user.
      await ref.onDisconnect().cancel();
      await ref.remove();
    }
  } catch (e) {}
  try {
    if (auth().currentUser) {
      await auth().signOut();
    }
  } catch (e) {}
}

/** Next to trackScreen: the route the user is on. */
export function presenceScreen(name) {
  const s = screenName(name);
  if (!s || s === lastScreen) {
    return;
  }
  lastScreen = s;
  if (statusRef) {
    write({currentScreen: s});
  }
}

/** From the analytics helpers: the last key action. */
export function presenceAction(action) {
  const a = actionName(action);
  if (!a) {
    return;
  }
  lastAction = a;
  if (statusRef) {
    write({currentAction: a});
  }
}

function onAppState(next) {
  if (statusRef) {
    write({state: stateFor(next)});
  } else if (next === 'active' && uid && !starting && canRetry(failedAt, Date.now())) {
    quiet(startPresence(uid));
  }
}

/**
 * Mounted once inside AppProvider. Starts presence when the logged-in user's
 * profile is known; logout stops it (useAccountActions → clearAnalyticsUser).
 */
export function PresenceGate() {
  const {globalState} = useContext(AppContext);
  const userId = uidOf(globalState?.userDetails);
  useEffect(() => {
    if (userId) {
      quiet(startPresence(userId));
    }
  }, [userId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', onAppState);
    return () => sub.remove();
  }, []);
  return null;
}
