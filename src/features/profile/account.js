// Profile tab endpoints: the same legacy helpers Screen/Profile.js calls, with
// a timeout (they have none). Logout / Delete Account are not here: they stay
// the shared legacy hook (useAccountActions) so they behave exactly as before.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ProfileDetails, ProfilePic} from '@legacy/index';
import {withTimeout} from '@features/home';

/** POST users/profile with the stored token and email, as the old Profile did on open. */
export async function fetchProfile() {
  const token = await AsyncStorage.getItem('mytoken');
  const email = await AsyncStorage.getItem('Email');
  const {data: res} = await withTimeout(ProfileDetails(JSON.stringify({email}), token));
  if (!res?.success) {
    throw new Error(res?.message || 'Could not load your profile');
  }
  return {user: res.data, email, token};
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

/** POST uploadProfilePic (multipart), same fields as the old Profile. Resolves the server message. */
export async function uploadProfilePhoto(email, asset) {
  const form = new FormData();
  form.append('email', email);
  form.append('profile', {uri: asset.uri, type: asset.type, name: asset.fileName});
  const {data: res} = await withTimeout(ProfilePic(form), 30000);
  if (!res?.success) {
    throw new Error(res?.message || 'Could not update your photo');
  }
  return res.message || 'Profile photo updated';
}

/** Axios error → the message the old screen alerted. */
export function errorText(error) {
  return error?.response?.data?.message || (error?.request ? 'Please check your internet connection' : error?.message) || 'Something went wrong';
}
