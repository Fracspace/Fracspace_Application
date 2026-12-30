// Switch between the legacy UI and the new Variant B UI.
// false: the app is exactly the current one (what ships until the redesign is ready).
// true:  after login, the new tab bar and screens load instead of the old tabs.
// Flip STORE_NEW_UI locally while building; it goes to true in the store release.
// The staging app always has the new UI on.
import {IS_STAGING} from '@services/env';

const STORE_NEW_UI = false;
export const NEW_UI = STORE_NEW_UI || IS_STAGING;
