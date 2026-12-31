// Switch between the legacy UI and the new Variant B UI.
// false: the app is exactly the current one (what 2.3.1 has).
// true:  after login, the new tab bar and screens load instead of the old tabs.
// STORE_NEW_UI is on from 2.4.0. The 2.3.1 app is built from feature/special-section.
// The staging app always has the new UI on.
import {IS_STAGING} from '@services/env';

const STORE_NEW_UI = true;
export const NEW_UI = STORE_NEW_UI || IS_STAGING;
