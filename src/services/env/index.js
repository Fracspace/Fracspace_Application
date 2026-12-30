// Which server this app talks to. The only place the address is written.
//
// The staging app is its own Android app (com.fracspace.staging, built with
// `./gradlew assembleStaging`), and it is recognised by that app ID while it
// runs. So the store app can never end up on staging, and the staging app can
// never reach the live server. See docs/STAGING-APP.md.
import DeviceInfo from 'react-native-device-info';

export const STAGING_APP_ID = 'com.fracspace.staging';

// apitest is the LIVE server, despite its name.
const LIVE_ORIGIN = 'https://apitest.fracspace.com';
const STAGING_ORIGIN = 'https://staged.fracspace.com';

function appId() {
  try {
    return DeviceInfo.getBundleId();
  } catch (e) {
    return null; // tests
  }
}

export const IS_STAGING = appId() === STAGING_APP_ID;
export const API_ORIGIN = IS_STAGING ? STAGING_ORIGIN : LIVE_ORIGIN;
