// Profile tab endpoints, token calls (release pass 2, no email sent):
//   GET  /users/me/profile        (old users/profile, same record minus the password hash)
//   POST /users/me/profile/photo  (old uploadProfilePic, multipart field `profile`)
// Logout / Delete Account are not here: they stay the shared legacy hook
// (useAccountActions) so they behave exactly as before.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {request} from '@services/http/client';
import {photoFile, photoUploadOf, profileOf} from './logic';

/** The signed-in user's record. → {user, email, token} for applyProfile. */
export async function fetchProfile() {
  const user = profileOf(await request('GET', '/users/me/profile', {timeout: 10000}));
  if (!user) {
    throw new Error('Could not load your profile');
  }
  const [token, stored] = await Promise.all([AsyncStorage.getItem('mytoken'), AsyncStorage.getItem('Email')]);
  return {user, email: user.email || stored, token};
}

/** The old Profile's globalState update after fetchProfile. */
export const applyProfile = ({user, email, token}) => prev => ({
  ...prev,
  userName: user?.userName,
  userEmail: email,
  userPhone: user?.phoneNumber,
  token,
  userDetails: user,
  userProfile: user?.profilePicture,
});

/**
 * New profile photo, filed under the login token's account (no email).
 * Checks type and size first (throws Error with the server's wording).
 * Resolves {message, url}: `url` is the new photo (a fresh URL each upload).
 */
export async function uploadProfilePhoto(asset) {
  const {file, error} = photoFile(asset);
  if (error) {
    throw new Error(error);
  }
  const form = new FormData();
  form.append('profile', file);
  const res = await request('POST', '/users/me/profile/photo', {body: form, timeout: 30000, headers: {'Content-Type': 'multipart/form-data'}});
  return photoUploadOf(res);
}

/** The globalState update after an upload: every screen reads the new photo. */
export const applyPhoto = url => prev => ({
  ...prev,
  userProfile: url,
  userDetails: prev?.userDetails ? {...prev.userDetails, profilePicture: url} : prev?.userDetails,
});

/** ApiError / axios error → the message the old screen alerted. */
export function errorText(error) {
  if (error?.status === 0) {
    return 'Please check your internet connection';
  }
  return error?.response?.data?.message || (error?.request ? 'Please check your internet connection' : error?.message) || 'Something went wrong';
}
