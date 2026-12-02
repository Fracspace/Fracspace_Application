// One API client for the new UI. For now it is the Special Section client
// (same auth, headers and error shape); swap the source here to change it.
export {request, ApiError, errText, serverNow, API_BASE} from '@legacy/index';
