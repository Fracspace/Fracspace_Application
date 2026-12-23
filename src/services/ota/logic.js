// OTA on the first open (pure; tested in __tests__/otaLaunch.test.js).
//
// Stallion checks for a new JS bundle on every launch and downloads it in the
// background. Before, the download was only applied on the next cold start,
// so people saw an update on their second open. Now, when the download starts
// right after launch, the app holds on an "Updating" screen and restarts into
// the new bundle as soon as it is in.
//
// It never restarts once the person could be doing something:
//   - only a download that starts within START_WINDOW_MS of launch counts;
//   - a download that takes longer than MAX_DOWNLOAD_MS lets them in (the
//     bundle still finishes and is applied on the next cold start, as before);
//   - a launch opened by a deep link or a push (a PayU return, a booking
//     link) never restarts.

export const START_WINDOW_MS = 5000;
export const MAX_DOWNLOAD_MS = 25000;

export const OTA_EVENTS = {
  started: 'DOWNLOAD_STARTED_PROD',
  progress: 'DOWNLOAD_PROGRESS_PROD',
  complete: 'DOWNLOAD_COMPLETE_PROD',
  downloadError: 'DOWNLOAD_ERROR_PROD',
  syncError: 'SYNC_ERROR_PROD',
};

export const INITIAL = {phase: 'waiting', progress: 0};

const DONE = {phase: 'done', progress: 0};

const fraction = v => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n > 1 ? n / 100 : n)) : null;
};

/**
 * phase: waiting (launched, no download yet) → downloading → restarting, or
 * done (carry on; any update applies on the next cold start).
 * Actions: {type: 'stallion', data} (a Stallion event), {type: 'startTimeout'},
 * {type: 'downloadTimeout'}, {type: 'linked'} (a deep link or push opened the app).
 */
export function otaReducer(state = INITIAL, action = {}) {
  if (state.phase === 'done' || state.phase === 'restarting') {
    return state;
  }
  switch (action.type) {
    case 'linked':
      return DONE;
    case 'startTimeout':
      return state.phase === 'waiting' ? DONE : state;
    case 'downloadTimeout':
      return state.phase === 'downloading' ? DONE : state;
    case 'stallion': {
      const type = action.data?.type;
      if (type === OTA_EVENTS.started) {
        return {phase: 'downloading', progress: state.progress};
      }
      if (type === OTA_EVENTS.progress) {
        const p = fraction(action.data?.payload?.progress ?? action.data?.progress);
        // A resumed download reports progress without a "started" event.
        return {phase: 'downloading', progress: p == null ? state.progress : Math.max(state.progress, p)};
      }
      if (type === OTA_EVENTS.complete) {
        return {phase: 'restarting', progress: 1};
      }
      if (type === OTA_EVENTS.downloadError || type === OTA_EVENTS.syncError) {
        return DONE;
      }
      return state;
    }
    default:
      return state;
  }
}

/** The "Updating" screen shows while a download is under way or the restart is due. */
export const isUpdating = state => state.phase === 'downloading' || state.phase === 'restarting';
