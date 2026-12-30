import { GetCarousel } from './UserApi';
import { IS_STAGING } from '../../src/services/env';

export const getAppVersionConfig = async () => {
  // The staging app isn't on Play: "Update" would send testers to the live app.
  if (IS_STAGING) return null;
  try {
    const response = await GetCarousel();
    const res = response?.data;
    if (res?.success && res?.data?.appVersion) {
      return res.data.appVersion;
    }
    return null;
  } catch (error) {
    console.log('Error fetching app version config:', error);
    return null;
  }
};
