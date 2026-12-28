/**
 * The live-status record the app writes to /status/{userId} (pure rules, no
 * Firebase). The format and its limits come from the dashboard repo
 * (fracspace-admin: src/data/schema.js and database.rules.json); a write that
 * breaks them is rejected whole, so everything here is trimmed to fit.
 */

/** The only actions the dashboard knows (currentAction). */
export const ACTIONS = [
  'login',
  'checkout_started',
  'purchase',
  'payment_failed',
  'lead',
  'kyc_started',
  'kyc_completed',
];

/** Route name → currentScreen (max 80), or null when there is none. */
export const screenName = name =>
  typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null;

/** Only known actions are written; anything else is ignored. */
export const actionName = action => (ACTIONS.includes(action) ? action : null);

/** React Native AppState → the record's state while online. */
export const stateFor = appState => (appState === 'active' ? 'active' : 'away');

/** The device block, or null on a platform the rules don't allow. */
export function deviceBlock(os, model, version) {
  if (os !== 'ios' && os !== 'android') {
    return null;
  }
  const block = {platform: os};
  if (typeof model === 'string' && model) {
    block.model = model.slice(0, 40);
  }
  if (typeof version === 'string' && version) {
    block.appVersion = version.slice(0, 20);
  }
  return block;
}

/**
 * The full record written each time the connection comes up. Never holds
 * undefined (the SDK throws on it) and leaves out what is unknown.
 */
export function fullRecord({appState, screen, action, device}, timestamp) {
  const rec = {online: true, state: stateFor(appState), lastSeen: timestamp};
  const s = screenName(screen);
  if (s) {
    rec.currentScreen = s;
  }
  const a = actionName(action);
  if (a) {
    rec.currentAction = a;
  }
  if (device) {
    rec.device = device;
  }
  return rec;
}

/** What onDisconnect writes when the connection drops. */
export const offlineRecord = timestamp => ({online: false, state: 'offline', lastSeen: timestamp});

/** The account id as the uid / path segment, or null. */
export const uidOf = user => {
  const id = user?._id;
  return id != null && String(id).trim() ? String(id).trim() : null;
};

/** A failed start is tried again after this long (on the next foreground). */
export const RETRY_AFTER_MS = 10 * 60 * 1000;
export const canRetry = (failedAt, now) => !failedAt || now - failedAt >= RETRY_AFTER_MS;
