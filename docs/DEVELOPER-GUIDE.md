# Fracspace app — developer guide

One React Native codebase for **iOS and Android** (since release 2.3.0). Before that, iOS lived in this
repo and Android in a separate repo (`Fracspace_Android`). This guide covers how the project is set up
now, the conventions to follow, and what changed in the merge and the React Native 0.81 upgrade.

- Merge details, per-file decisions and the production bugs found: [`docs/merge-2.3.0/MERGE-NOTES.md`](merge-2.3.0/MERGE-NOTES.md)
- Unused-file cleanup (what was removed and why): [`docs/UNUSED-FILES.md`](UNUSED-FILES.md)
- Last updated: 2026-10-12 (RN 0.81 upgrade, memory, cleanup, audio, app size, OTP autofill, pre-release review
  fixes, UX polish, Profile logout/delete, analytics by user ID, iOS gradient layouts, push deep links, Book price
  breakdown, live ₹1 payment tests, store uploads of 2.3.0)

---

## 1. Repos, branches and tags

| What | Where | Status |
|---|---|---|
| **The merged app (2.3.0)** | this repo, branch **`release/2.3.0`** | Uploaded to both stores on 2026-10-12 (Play internal testing, App Store Connect). Not live yet. |
| Last fully tested point | tag `v2.3.0-rn081-tested` | RN 0.81 + memory, cleanup, audio and splash work, tested on Android and iPad. |
| iOS before the merge | this repo, `main`, tag `pre-merge-ios` | Matches the iOS app before the merge. |
| Before the RN upgrade | tag `pre-rn-0.81` | `release/2.3.0` on RN 0.73.6, before Phase 3. |
| Android 2.2.3 | `Fracspace_Android`, `release/2.2.3`, tag `pre-merge-android` | On Play internal testing only. **Don't merge into `master` until it is live.** |
| Android before the merge | `Fracspace_Android`, `master` | Matches the live Play Store app (2.2.2). |

**Develop in this repo only.** `Fracspace_Android` is just for an emergency fix to the current live
Android app, and will be archived once 2.3.0 ships on both stores.

**How changes land:** one short branch per change off `release/2.3.0` (`fix/…`, `feature/…`, `docs/…`).
Test it on an Android phone and an iPad, then fast-forward merge it into `release/2.3.0` and **delete the branch**
(locally and on GitHub) once it is merged. Normally only `main` and `release/2.3.0` exist.

App identifiers stay different per platform: Android `com.fracspace`, iOS `com.fracspace.fracspace`.
Version **2.3.0**: Android versionCode **77** (75 and 76 are already on Play internal testing; every Play upload
needs a new code), iOS build **46** (uploaded to App Store Connect on 2026-10-12). The next upload of either needs a
higher number: versionCode 78+, build 47+.

---

## 2. Setting up and building

### Install
```bash
npm install
cd ios && LANG=en_US.UTF-8 pod install && cd ..
```
- `.npmrc` sets `legacy-peer-deps=true`.
- `postinstall` runs **patch-package**. The patches in `patches/` are part of the app (section 3). If a library
  update makes one fail to apply, `npm install` warns; fix the patch before shipping.
- `pod install` fails on Ruby 4 unless the shell locale is UTF-8 (`LANG=en_US.UTF-8`).

### Android signing
- Release keystore: `android/app/fracspace.keystore` (git-ignored; keep a backup).
- **Keystore passwords are not in the repo.** Put them in `~/.gradle/gradle.properties`:
  ```
  MYAPP_UPLOAD_STORE_PASSWORD=...
  MYAPP_UPLOAD_KEY_PASSWORD=...
  ```
  The store file name and key alias are still in `android/gradle.properties`.
  Without the passwords (a fresh clone, CI), debug builds work and release builds come out unsigned.
- Upload key SHA-1 must match Play Console: `A0:F8:96:E1:96:5A:73:5B:85:47:AF:53:95:5A:E8:22:EE:62:FA:76`.

### Builds
```bash
# Android release (signed, R8)
cd android && ./gradlew assembleRelease      # APK
cd android && ./gradlew bundleRelease        # AAB for Play
```
- If Gradle can't find the SDK: `export ANDROID_HOME=$HOME/Library/Android/sdk`.
- iOS: open `ios/Fracspace.xcworkspace` in Xcode. From the command line the simulator needs `ARCHS=arm64`,
  because the Podfile excludes x86_64 simulator builds.
- After pulling native changes (Podfile, fonts, Xcode project, patches, `firebase.json`), do **Product → Clean Build
  Folder** in Xcode.
- **Gradle memory:** `android/gradle.properties` gives Gradle 4 GB (`-Xmx4096m`) and has **Jetifier off**. 2 GB ran
  out of heap ("Java heap space" in `JetifyTransform`), and no dependency uses the old `android.support` libraries.
  Only turn Jetifier back on if a new library needs it.
- **Faster local Android builds:** a release build compiles native code for 4 CPU types. For your own phone only:
  `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`. Store builds must keep all of them.
- **Installing over a Play build:** an APK signed with the upload key can't replace a build installed from Play
  (Play re-signs apps; "signatures do not match"). Uninstall the Play build first. The same applies between a
  **debug** build (debug keystore) and a release build: switching either way needs an uninstall, which logs the
  user out.
- **`./gradlew clean bundleRelease` can fail with "Usage: prefab [<options>] <package_path>..."** (New Architecture
  native modules after a clean). Run `./gradlew bundleRelease` again without `clean`; it builds normally.
- **Build one platform at a time.** The build Mac has 8 GB of RAM. An Android release build and an Xcode archive at
  the same time pushed it 16 GB into swap and took over 40 minutes; alone, an Android release build takes 10–15.

### Checking a release build before uploading
Run these on the AAB (`android/app/build/outputs/bundle/release/app-release.aab`) before a Play upload:
```bash
# Signed with the upload key (CN=fracspace)
keytool -printcert -jarfile app-release.aab | grep -E "Owner|SHA1"
# versionCode / versionName and the final permission list (parse the XML: a plain grep also matches comments,
# e.g. the commented-out ACCESS_BACKGROUND_LOCATION)
android/app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml
# 16 KB: every 64-bit .so must have LOAD alignment 0x4000 (unzip base/lib/* and run llvm-readelf -lW from the NDK)
# JS: base/assets/index.android.bundle starts with Hermes bytecode (c6 1f bc 03) and contains no test code
```
For iOS, check the archive in `~/Library/Developer/Xcode/Archives/<date>/`: `Info.plist` (version, build, team),
`Products/Applications/Fracspace.app` (size, `PrivacyInfo.xcprivacy`, Hermes `main.jsbundle`). The archive folder
name has a narrow no-break space before "AM/PM", so use a glob (`ls -d *11.11*.xcarchive`) rather than typing it.

The 2.3.0 builds passed all of these on 2026-10-12: Android 77, upload key, 52/52 libraries 16 KB-aligned, no
background location, storage permissions capped, R8 mapping and native symbols included; iOS 2.3.0 (46), 44 MB.

### Reading logs and JS errors
**Release builds contain no `console.*` from app code.** `babel.config.js` strips them when `BABEL_ENV=production`
(Gradle/Xcode release builds and Stallion bundles), because the app logs tokens and personal data. Debug builds
keep them. Don't rely on `console` for anything you need from production; use Crashlytics.

React Native 0.77+ no longer prints the app's `console.*` in the Metro terminal.
- **Android:** `adb logcat` (`ReactNativeJS` for JS, `AndroidRuntime` for crashes).
- **iOS:** press `j` in Metro to open React Native DevTools (console, errors). Native logs: Xcode's console, or
  `xcrun devicectl device process launch --console`.
- **Without the Metro terminal** (Metro started in the background, where its keyboard shortcuts don't work):
  - Reload every connected app: send `{"version":2,"method":"reload"}` to `ws://localhost:8081/message`.
  - Read JS logs from both devices at once: list targets at `http://localhost:8081/json/list` and connect a CDP
    client to each device's **"React Native Bridgeless"** target (not "Reanimated UI runtime", which has no app
    logs), then send `Runtime.enable` and read `Runtime.consoleAPICalled`. Only one debugger per target: a second
    connection, or DevTools, disconnects the first.

### Testing on the iPad
The test iPad runs Fracspace as an **iPhone app in a resizable window**. Layout bugs that appear only there are often
caused by `Dimensions.get('window')` read once at launch (the window size changes afterwards); confirm on a real
iPhone (TestFlight) before treating them as iOS bugs, and prefer flex / `'100%'` over that launch-time width.

### Line endings
Many JS files are **CRLF**. Keep each file's existing line endings, or the diff marks every line as changed.

---

## 3. Dependencies

**React Native 0.81.6, React 19.1, New Architecture on, Hermes on both platforms.** One `package.json` for both
platforms; versions were aligned with `@rnx-kit/align-deps` for RN 0.81.

| Package | Version | Note |
|---|---|---|
| @react-native-firebase/* | `20.3.0` (all the same) | Must all match `@react-native-firebase/app`. 20.3 works on RN 0.81. |
| react-native-screens | `>=4.19.0 <4.25.0` | Range RN 0.81 supports |
| react-native-pdf | `^7.0.5` | Fixes the "Already closed" crash and is 16 KB-aligned (no pdfium pin or patch any more) |
| @react-native-documents/picker | `^12.0.2` | Replaces `react-native-document-picker`; use `Screen/utils/documentPicker.js` (same API as before) |
| react-native-stallion | `^2.4.2` | OTA updates (section 6) |
| react-native-video | `^6.19.3` | **Patched** (below). Plan: move to `expo-video` in 2.4.0 (section 9) |

**Patches** (`patches/`, applied on every install):

| Patch | Why |
|---|---|
| `react-native-video+6.19.3` | Background audio, see section 5 "Video and audio". Android: a muted video never takes audio focus, focus is transient, and it's released on mute/pause/end. iOS: the audio session is deactivated when nothing is audible, so other apps' music resumes. |
| `react-native-calendars+1.1308.1` | React 19 ignores `defaultProps` on function components; sets the header's `monthFormat` default inline. |
| `react-native-date-picker+5.0.13` | Removes a `codegenConfig.ios.modulesProvider` entry that crashed iOS on launch ("RNDatePickerManager does not conform to RCTModuleProvider"). |

**Removed:**
- In the merge: `openai`, `payu-non-seam-less-react` (payments use a PayU WebView), `react-native-capture-protection`,
  `react-native-screenshot-prevent`, `react-native-code-push` (replaced by Stallion).
- In the RN upgrade: `react-native-document-picker`, `react-native-svg-charts`.
- In the 2026-10-06 cleanup (no code used them): `react-native-chart-kit`, `react-native-share`,
  `react-native-virtualized-view`, `react-native-modal-datetime-picker`, `@react-native-community/datetimepicker`.

---

## 4. Writing code that works on both platforms

Most screens came from the iOS app. Android-specific behaviour is behind `Platform.OS === 'android'`.

- **`SafeAreaView`: import it from `react-native-safe-area-context`.** The one in `react-native` does nothing on
  Android, and the app is edge-to-edge there (targetSdk 36).
- **Fonts:**
  - Use the **real file name** as `fontFamily` (`'WorkSans-SemiBold'`, `'Montserrat-Medium'`), not
    `'Work Sans'` plus `fontWeight`. A misspelt name silently falls back to the system font.
  - The app ships **only the 17 fonts it uses**: WorkSans Regular/Medium/SemiBold/Bold/Italic, Montserrat
    Regular/Medium/SemiBold/Bold, Poppins Regular/Medium/SemiBold/Bold, OpenSans SemiBold/Bold/ExtraBold, Barlow-Medium.
  - **To add a font**, put it in **all four places**: `Screen/assets/fonts`, `android/app/src/main/assets/fonts`,
    `UIAppFonts` in `ios/Fracspace/Info.plist`, and the Xcode project's resources (`npx react-native-asset` does all of them).
  - Icon fonts (`react-native-vector-icons`) come in through the library's pod. Don't add the package folder or
    its `Fonts` folder to the Xcode project (that's how 21 MB of duplicates got into the iOS app).
- **Images:**
  - Compress bundled images before committing (`pngquant --quality=70-92` for PNGs). Every bundled image ships
    in both apps.
  - Remote images: add `resizeMethod="resize"` on Android, so they're decoded at the size shown instead of full
    resolution (big memory saving on image-heavy screens).
- **Status bar:** on iOS and Android 15+ the status bar has no background; the screen's top shows through.
  `Screen/utils/statusBar.js` picks dark or white icons per route (from `App.js` on every navigation). **A new
  screen with a dark top (navy/black) must be added to `LIGHT_CONTENT_ROUTES`**, or its icons will be dark.
  Don't put `barStyle` on a `<StatusBar>` element; use `EDGE_TO_EDGE ? undefined : '…'` if old Android needs it.
  Android 14 and older keep the navy bar with white icons (HomePage's `<StatusBar>`).
- **Gradients:** never put content inside `<LinearGradient>`; use `Screen/components/GradientView` (same props).
  The native gradient view doesn't lay out its children reliably on iOS with the New Architecture (content
  shifted or clipped). A self-closing `<LinearGradient style={StyleSheet.absoluteFill} />` as a pure
  background is fine. Avoid `width: Dimensions.get('window').width` for full-width blocks (use `'100%'`): on
  iPad the app runs in a resizable window and that launch-time width can be wrong.
- **Timers and autoplay:** stack screens stay mounted when another screen opens on top. Gate every
  `setInterval`, carousel autoplay and animation loop on `useIsFocused()`, or it keeps running (CPU, battery)
  for the whole session.
- **Text colour:** the Android theme is forced to **Light** and its default text colour is **black**
  (`android/app/src/main/res/values/styles.xml`), to match iOS. Still give important text an explicit colour.
- **TextInputs and OTP boxes:** Android adds its own padding and sizes inputs from their content, so iOS-designed
  inputs come out too tall and OTP boxes uneven. Existing screens give them a fixed size on Android:
  `ANDROID_OTP_BOX` in Dashboard, Transfer and MonthlyInsight, and inline styles in Login, Signup and Wallet.
  Do the same for new inputs (`includeFontPadding: false`, fixed `width`/`height`, `padding: 0`).
- **Shadows:** iOS `shadow*` styles don't render on Android; add `elevation`. Inside a `ScrollView`, put padding in
  `contentContainerStyle`, not `style`, or Android clips the shadow.
- **Modals:** add `onRequestClose`, or the Android back button won't close them.
- **KeyboardAvoidingView inside a Modal:** use `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`.
- **Store links and update checks** differ per platform. Use the Play Store URL or `androidCurrentVersion` on Android.
- **Hardware back:** `BackHandler.removeEventListener` no longer exists (RN 0.77+). Keep the subscription and call
  `subscription.remove()`.
- **React 19:** `defaultProps` are ignored on function and `forwardRef` components. Use default parameter values.
- **New Architecture:** a native `<Video>` swallows taps meant for a parent `Touchable`. Wrap it in
  `<View pointerEvents="none">` when it sits inside something tappable.
- **Don't trust a fix that's only tested on iOS.** Before merging, test on both platforms.

---

## 5. App behaviour you should know about

### App shell (`App.js`, `Screen/Navigation/NavigationStack.js`)
- **Splash:** a full-screen video (`videos/fracspace_splash.mp4` on CloudFront: 720p, about 1 MB, no audio needed,
  "fast start"). `resizeMode="cover"` fills the screen without stretching; the status bar is hidden. It ends when
  the video ends (6 s fallback, or straight away on error). Keep any replacement video small (720p/1080p,
  about 1–2 MB, web-optimised), because it streams on every launch.
- **OTA updates:** Stallion on both platforms (section 6).
- **Offline:** `Screen/components/NoInternet.js` shows as an overlay over the app. Navigation state is kept.
- **Push notifications:** Android 13+ asks for the `POST_NOTIFICATIONS` permission. Taps, deep links and the
  in-app banner: see "Push notifications and deep links" below.
- **Login:**
  - The full profile (`globalState.userDetails`) is fetched whenever the user is logged in without one, including
    straight after login. The check is `!userDetails?._id`: `AppContext` starts `userDetails` as `[]`, which is
    truthy, so a plain `!userDetails` never loaded it after the first login on a fresh install (Book then showed
    empty name, email and phone). Don't change the initial value or the check without keeping that in mind.
  - **Logout and Delete Account** live in the Home side menu **and** the Profile tab, sharing
    `Screen/utils/useAccountActions.js` (+ `Screen/components/DeleteAccountModal.js`). Both clear the whole
    session (AsyncStorage, `globalState`, the redux `profile` and `home` state) and the analytics identity.
    Delete shows a spinner, ignores double taps and reports network errors. Both reset the whole navigation
    history (Android back can't return to logged-in screens) and remove the saved `fcmToken`, so the next
    account to log in on the phone gets its push token registered.
- **Deep links (AppsFlyer OneLink):**
  - Property id = `af_sub2 || deep_link_sub1 || af_sub1`.
  - The install-conversion link is used only on first launch.
  - Links that need a login go through the `redirectAfterLogin` route param and AsyncStorage `pendingDeepLink`.
- **Analytics:** see "Analytics (Firebase)" below.

### OTP autofill (login and signup)
Shared logic in `Screen/utils/useOtpAutofill.js`, used by `NewLogin.js` and `NewSigin.js`.
- **Android:** `SmsConsentModule.kt` uses Google's **SMS User Consent API**. When the OTP SMS arrives, Google shows
  a one-tap "Allow" sheet; the code fills all six boxes. No SMS permission is needed and the SMS text doesn't need
  an app hash. "Deny" falls back to typing.
- **iOS:** the boxes use `textContentType="oneTimeCode"`, so the code shows above the keyboard and one tap fills
  it. Apple doesn't let apps read SMS, so that tap can't be removed. iPads only get SMS codes with Text Message
  Forwarding from an iPhone.
- **Both:** a complete code (autofill, paste or the sixth typed digit) **submits automatically**, once per code.
  "Send me a new OTP" clears the boxes and listens for the new SMS.
- Each box needs `maxLength={OTP_LENGTH}`. With `maxLength={1}` the autofill is cut to its first digit.
- The Continue button must call the hook's `submitOtp` (and use `submitting` to disable itself), not the API
  function directly; `submitOtp` sends one request at a time. `onComplete` must return the request's promise.
- Going back to change the number calls `resetOtp()`, so an old code can't be submitted.
- To use it on another OTP screen (Wallet, Transfer…): call the hook and use what it returns, as in `NewLogin.js`.

### Push notifications and deep links
- **Opening a screen from a push:** add **custom data** to the push (Firebase console → Messaging → campaign →
  *Additional options → Custom data*, or the backend). Keys are the same as the AppsFlyer links and are routed by
  `tryNavigate` in `App.js`:

  | `deep_link_value` | Opens | Also send |
  |---|---|---|
  | `property` | Property page | `deep_link_sub1` = property id |
  | `payment_link` | Book | `deep_link_sub1` = property id |
  | `concert_section` | Concert details | `deep_link_sub1` = concert id |
  | `wallet_section` | Wallet | – |
  | `escape_section` | Escape membership | – |
  | `portfolio_section` | Portfolio tab | – |
  | `profile_section` | Profile tab | – |
  | `dreamscape_section` | Dreamscape (inside the Home tab) | – |
  | `my_purchase` | My purchase (customer journey, new UI only) | `deep_link_sub1` = case id (`cases[].id` from `/onboarding/me`), optional |

  Optional `campaign` (any text) is logged with the Firebase `push_open` event (`notification_open` is reserved by Firebase). A push without
  `deep_link_value` still shows and just opens the app. Unknown values are ignored. All values must be strings.
- **During a payment** (Book, PaymentPage, PaymentSummary, concert checkout/review/payment, Escape payment) a
  tapped push or link is **held** and opens once the user leaves those screens (`PAYMENT_FLOW_ROUTES` in
  `App.js`), so the PayU page is never torn down before the payment is verified.
- **App states:** closed → `getInitialNotification()` (the target opens after the splash, via the navigation
  "ready" listener); background → `onNotificationOpenedApp()`; open → `onMessage()` shows a banner at the top
  (`Toast` type `push`, 5 s) and tapping it opens the target. Logged out → Login first, then the target.
- **Android heads-up pop-up:** pushes use the `fracspace_alerts` channel (HIGH importance), created in
  `MainApplication.kt` and set as Firebase's default in `firebase.json`
  (`messaging_android_notification_channel_id`). A channel's importance can't be raised once it exists on a
  phone; use a new id to change it. Some OPPO/ColorOS phones also need Banners enabled per app.
- **Testing:** in a **development build** (Xcode Run / `run-android` with Metro), long-press the version
  ("V 2.3.0") at the bottom of Profile to share the device's FCM token, then Firebase console → "Send test
  message". The long-press is disabled in release builds (`__DEV__`), so live users don't have it. Xcode builds receive pushes through APNs sandbox (works with an APNs
  auth key in Firebase).
- **Adding a target:** add a branch in `tryNavigate`; open tab screens through `BottomNavigations` (as the
  portfolio/profile/dreamscape entries do) so the tab bar stays visible.

### Video and audio
- **Background music:** a **muted** video never stops the user's music. Unmuting (or playing a video with sound)
  takes audio over; muting, pausing, the video ending or leaving the screen gives it back, and the music resumes.
  This comes from the `react-native-video` patch (section 3). iOS also starts in a mixable audio mode
  (`AVAudioSessionCategoryAmbient` in `AppDelegate.mm`) to cover the moment before a video has applied `muted`.
- **Memory:** players are only mounted while their screen is visible (`useIsFocused`, plus `AppState` on the Home
  concert card); react-native-screens keeps old screens mounted, and paused players still hold a hardware decoder.
  Home's testimonials mount one player, for the one being played.
- **Sources:** pass video sources through `videoSource(url)` (`Screen/utils/videoSource.js`). It caches the
  source object, so the player doesn't reload on re-render, and gives Android smaller buffers.
- **HLS:** use the stream's master playlist (`…/master.m3u8`), not a fixed rendition like `…/1080p/index.m3u8`,
  so the player can drop quality on a slow network. The Discover Altaira intro froze for 28 s on mobile data
  before this. It now also shows a spinner, a Skip button, and skips itself on error or a 6 s stall.

### Analytics (Firebase)
All tracking goes through `Screen/utils/analytics.js`.
- **Never send email, phone, name or other personal data** to Firebase/Google Analytics (it breaks Google's
  terms). Users are identified by their account `_id`: `identifyUser()` runs whenever the profile loads
  (`profileReducer.js`) and sets the Firebase user ID, Crashlytics user ID and the `user_type` / `verified`
  user properties. Logout/delete call `clearAnalyticsUser()`. To know who an ID is, look it up in the user database.
- **Screens:** `App.js` logs every React Navigation route name (including the first screen). Firebase's
  automatic native screen names are switched off in `firebase.json`
  (`google_analytics_automatic_screen_reporting_enabled: false`; React Native Firebase applies it to both platforms).
- **Events:** `login` / `sign_up` (`method`: `phone_otp` | `email_otp`); booking funnel `begin_checkout` →
  `purchase` / `payment_failed` with `flow` = `property` | `concert` | `membership`; `generate_lead` with
  `lead_type` for every enquiry form (logged inside the enquiry API functions via `withLead`); plus
  `view_property`, `share_property`, `amount_withdraw`, `app_open`.
- **Console:** register custom parameters (`flow`, `lead_type`, `method`, `property_id`, `reason`) as custom
  dimensions, set data retention to 14 months, and use Explore → User explorer to follow one user.
- **Testing:** reports lag 24–48 h. To see events live, enable DebugView on a test device
  (`adb shell setprop debug.firebase.analytics.app com.fracspace`; iOS: `-FIRDebugEnabled` launch argument).

### Navigation
- **Aliases**, so old Android or backend screen names keep working:

  | Old name | Opens |
  |---|---|
  | `SelectRoomFS` | `SelectRoom` |
  | `LabelsDescription` | `LablePropertyDis` |
  | `IntroAnim` | `LableProperty` |
  | `PdfViewerScreen` | `PdfViewer` (`PdfScreen` accepts `{pdf}` or `{url}`) |
  | `PropertyImages` | `Label` |
  | `EdgeFab`, `trails` | the Altaira floating button screen (`FloatingButton.js`) |

- **Backend-driven screen names:** the Home carousel, popup and category tiles (`getCarouselUi`) and push
  notifications (`item.screen`) navigate by name. Don't remove or rename a route without checking the backend.
  Always guard these calls: `navigate(undefined)` throws and closes the app, while an unknown name is ignored.
  On 2026-10-06 the carousel used `Home`, `Packages`, `InteriorForm`, `DreamscapeHome`, `LiveStream`, `IntroAnim`
  and `LableProperty`.

### Payments (`Screen/PaymentPage.js`)
- **PayU is live (`secure.payu.in`). Never complete a payment while testing; cancel on the PayU page**, except
  for a deliberate ₹1 test (below).
- **Booking flow:** Book → `initiatePayment` → PayU WebView → **verify with PayU (up to 3 tries, 2 s apart)** → `bookFraction` → `PaymentSummary`.
- `bookFraction` records:
  - the selected frac count;
  - `totalBookingAmount` = **the amount actually paid, fees included** (from the PayU verification);
  - the real `mihpayid`;
  - `bookingStatus` from the verification.
- Verified failures and user cancels are recorded as `Failed`. If PayU can't be reached, nothing is recorded.
- PayU's cancel is handled in the app. If the page fails to load, it shows a "Couldn't load the payment page" screen.
- **UPI:** any non-web URL scheme is handed to the matching app with `Linking.openURL`. On Android, `intent://`
  links are unwrapped to the plain scheme first (`Screen/utils/upiLink.js`, used by the property, concert and
  Escape payment pages). `AndroidManifest.xml` `<queries>` lists `upi` plus GPay, PhonePe, Paytm and BHIM.
- **PayU's per-app UPI tiles (Google Pay, PhonePe, CRED…) do nothing inside the app's WebView.** Checked with the
  WebView inspector (2026-10-08): a tile tap only calls PayU's `validateOffer` and logs `isInLiveMode: false`; PayU
  never sends a link. Only **"Pay using any UPI App"** launches UPI (a `upi://pay?…` link → Android's app chooser).
  This is PayU-side: ask PayU to enable app-specific UPI intent for in-app checkout, or use the native SDK.
- **Known PhonePe problem (live and 2.3.0):** PhonePe opens and closes straight away, and the app then shows
  "Confirming your payment". UPI apps expect to be launched "for a result"; `Linking.openURL` can't do that and
  PhonePe rejects it. Google Pay / Paytm usually work. Planned fix after 2.3.0: native checkout (section 9).
- The same flow (PayU WebView, UPI handoff, verify on return) is used by the concert (`ConcertPaymentPage.js`) and
  Escape membership (`EscapePaymentPage.js`) payments.
- The amount sent to PayU is rounded to 2 decimals. The fee and GST formulas are unchanged.
- **Book price breakdown:** the sheet shows the booking amount (frac count × price), platform fee (2.2%) and GST (18%
  on the fee), then "Total payable". With an offer, the normal fee is struck through and the offer amount (or "FREE")
  is shown beside it, with a savings note. It only displays the amounts; what is sent to PayU is unchanged.

#### Testing a real payment (₹1)
PayU and the backend are live in **debug builds too**: the PayU key and hash come from the backend, not the build.
A test payment is real money and creates a real booking.
- **Property booking:** in `Screen/Book.js` the PayU payload has a commented `// amount: 1,` line. Swap it with
  `amount: payableAmount` for the test, and **never commit it**; check `git diff` before any commit or build.
- **Concert:** the amount is set by the backend (`/concerts/:id/book` and `/pay`), so the app can't make it ₹1. Ask
  the backend for a ₹1 test ticket, or test only up to PayU and cancel.
- **Escape membership** (`MembershipHome.js`, `amount:`) isn't live; it wasn't tested.
- After the test, ask the backend to cancel the bookings and refund them.
- On return, the log shows "Encountered an error loading page … `test.bunknbeyond.com/paymentsuccess`" (iOS reports
  it under PayU's `/response` URL). That's expected: the return domain doesn't exist and the app takes over when it
  sees the URL.

**Results on 2026-10-12 (debug builds, OPPO Android 16 and iPad):**
- Property booking ₹1 paid on both: PayU verified, booking saved, "Payment Successful" with booking ID.
- Concert, cancelled on both (one booking shared by the same account on both devices): verify returned
  `payment_failed`, nothing charged; the booking could be resumed from My bookings on the other device.

### Other screens
- **Notifications:** only the last **45 days**. The list, the empty state, the header unread counter and the
  Home bell dot all use the same window.
- **Profile verification (non-Indian users):** bank account and branch fields; PDF or image for PAN and cheque.
- **Photo uploads on iOS:** iPhone/iPad camera photos are HEIC. With the picker's default
  `assetRepresentationMode: 'auto'` the HEIC bytes came back named `.jpg` / `image/jpeg` and verification uploads
  failed (screenshots and downloaded images worked). Every upload picker now uses `UPLOAD_PHOTO_OPTIONS`
  (`Screen/utils/photoPicker.js`: `'compatible'` → real JPEG, max 2000 px, quality 0.8); Profile also asks for
  `'compatible'`. Use those options for any new photo upload.
- **Book / Review:** the user's address is `userDetails.postalAddress` (there is no `address` field), shown on one
  line with an ellipsis.
- **Enquire from Dashboard (complimentary stay):** the route param is `{property}`, the payload has `bookingFor: 'me'`,
  and the user returns to `Dashboard` with `ownedProDetails`.
- **Altaira "I'm interested":** the enquiry is sent first; the thank-you modal shows only on success.
- **Property → Location highlights:** an endless horizontal list. It re-centres in `onMomentumScrollEnd`, not
  `onScroll`; re-centring on every scroll event made it fight itself and blocked all taps on iOS.

### API and state additions
- **`Screen/Services/UserApi.js`:** `ConstructionForm`, `PropertyMetaDataApi`, `ChangePropertySoldOutStatus`
  and `AltairaExp` were added; `GetLabelsProp` now uses `v1/altaira/getAllProperties`.
- **`AppContext`:** `prior`, `AllProperty`, `altairaPromo`, `pendingDeepLinkType`, `pendingDeepLinkId` and `location` were added.

---

## 6. OTA updates (Stallion)

- **Native setup:**
  - Android: `MainApplication.kt` returns `Stallion.getJSBundleFile(...)`; `strings.xml` has `StallionProjectId` and `StallionAppToken`.
  - iOS: `AppDelegate.mm` `bundleURL` returns `StallionModule getBundleURL` in release (Metro in debug); `Info.plist` has the same two keys.
- **Updates apply on the next cold start.** The app downloads in the background and never restarts itself
  (an immediate restart used to kill payments, OTPs and UPI handoffs in progress).
- **Never release a 2.3.0+ bundle to 2.2.x app versions.** Old iOS apps run JavaScriptCore and old native
  modules; a Hermes bundle crashes them on launch. Stallion matches the exact app version, so always release to
  `2.3.0` (or later) only. Nothing else in the app guards against this.
- **Publish a bundle.** The CLI must be logged in to the **Fracspace** Stallion account; another account fails with "org access denied".
  ```bash
  npx stallion login
  npx stallion publish-bundle --upload-path=fracspace/fracspace/fracspace1 --platform=android --entry-file=index.js
  npx stallion publish-bundle --upload-path=fracspace/fracspace/fracspace1 --platform=ios --entry-file=index.js
  ```
  - iOS is on Hermes since 2.3.0, so **don't** pass `--hermes-disabled` any more. Old iOS releases (2.2.x, JavaScriptCore)
    used `--hermes-disabled true`; a Hermes bundle must never be released to them.
  - Publishing only uploads to the bucket. **Releasing to an app version is a separate step** (`release-bundle` or the Stallion Console).
  - Target bundles at the right app version. Before the bump to 2.3.0, Stallion offered the live 2.2.0 bundle to the new build.
- **Test an OTA bundle on a device:**
  - Open Stallion's in-app menu by calling `useStallionModal().showModal()`; add a temporary trigger.
  - Log in with the project's SDK PIN (Stallion Console → Project Settings → Access Tokens).
  - Testing → bucket → download → the app restarts.
  - Switch back with **Production**, then fully restart the app.
- **Never ship native changes over OTA** (new native libraries or modules, patches to native code, Gradle, Podfile,
  manifest, Info.plist, fonts). Those need a store build. The OTP module and the video patch are native.
- **Keep the old RevoPush/CodePush deployment live** until Android users on 2.2.2/2.2.3 have updated to 2.3.0 from the Play Store.

---

## 7. Native project notes

### Android
- **minSdk 24** (Android 7.0), targetSdk/compileSdk 36, NDK 27.1, Kotlin 2.1.20, Gradle 8.14.3.
- **R8 is on.** Keep rules are in `android/app/proguard-rules.pro`: React Native `devsupport` and `jni` (release
  crashes without them on RN 0.81), Stallion, pdfium and the PDF viewer, AppsFlyer, and readable Crashlytics stack
  traces. If a crash happens in release but not debug, suspect a missing keep rule.
- The AAB includes native symbol tables, and Crashlytics uploads native symbols.
- **Play 16 KB page size: supported** since 2.3.0 (all 52 64-bit native libraries aligned, 26 each for arm64-v8a and
  x86_64). Play blocks updates without it
  after 1 Feb 2027, so check the App bundle explorer still says "Supports 16 KB" after adding a native library.
- Custom native module: `SmsConsentModule.kt` / `SmsConsentPackage.kt` (OTP autofill), registered in `MainApplication.kt`.
- The vector-icons fonts Gradle script needs the lint tasks to depend on `copyReactNativeVectorIconFonts`
  (already in `app/build.gradle`); Gradle 8.14 fails the build otherwise.

### iOS
- Deployment target **15.1**, Hermes, New Architecture. `AppDelegate.mm` sets `RCTAppDependencyProvider`
  (required for third-party native components on RN 0.77+).
- **Podfile:** don't use a global `use_modular_headers!`; it breaks RN 0.81 ("redefinition of module react_runtime").
  The Firebase/Google pods that need modular headers are listed one by one.
- **Keep the Xcode project's Copy Bundle Resources lean.** On 2026-10-06 it shipped the whole
  `react-native-vector-icons` npm package, a second copy of the icon fonts, and an old `test.jsbundle`. Removing
  them, plus compressing images, took the app from **88 MB to 57 MB**. What's left: app binary about 25 MB, frameworks
  13 MB (Hermes 4.6 MB; Facebook SDK pieces about 8 MB, some unused), JS bundle 8 MB, images 5 MB, fonts about 4 MB.
  The 2.3.0 (46) archive is 44 MB.

### Uploading to the App Store
- Signing is **automatic with a cloud-managed distribution certificate**. The build Mac's keychain has only
  "Apple Development" certificates; Xcode signs for distribution through Apple when you click Distribute App.
- **"Unable to process request - PLA Update available" + "No signing certificate 'iOS Distribution' found"**
  (2026-10-12): Apple had a new Program License Agreement. The second error follows from the first, because the
  cloud certificate request is blocked too. The **Account Holder** accepts it at developer.apple.com/account; then
  in Xcode use Settings → Accounts → Download Manual Profiles and distribute the same archive again (no re-archive).
  If the certificate error stays, create one in Settings → Accounts → Manage Certificates → + → Apple Distribution.
- App Store Connect → Business: only the **Free Apps Agreement** is needed (Active). Leave the Paid Apps Agreement
  alone: PayU payments for bookings and tickets are real-world purchases, not in-app purchases.
- 2.3.0 (46) uploaded with two warnings to fix in the next update (section 8): ITMS-90683 (Always-location purpose
  string) and "Upload Symbols Failed" for `hermes.framework`.
- The `aps-environment` entitlement is `development` in the project; Xcode switches it to `production` on App Store
  export (same as the 2.2.x builds).

---

## 8. Known open issues

- **Security**
  - A Google Gemini API key was hard-coded in the (now deleted) chatbot and shipped in the live iOS app. It's still
    in git history: **rotate it in Google Cloud**, and call Gemini through the backend if it's used again.
  - Restrict the Google Maps API key (in `AndroidManifest.xml`) to the app in Google Cloud.
- **Backend**
  - Confirm `totalBookingAmount` should be the amount paid including fees.
  - Confirm `/users/reviewData` isn't needed before payment.
  - `GetBuySellProp` and `PropertyMetaData` are imported by screens but exist in neither app's API file.
  - Both apps use the test host `apitest.fracspace.com`.
  - Live apps (2.2.x) still load the old 5.4 MB 4K splash `videos/fracspace_.mp4`. Replace it with the compressed
    file and invalidate it in CloudFront.
- **Performance**
  - Memory on the OPPO test phone after the 2026-10-06 fixes: Home 289 MB (was 479), Property 490 (572), after
    browsing 5 properties 488 (608). The remaining growth is the bounded image cache. Smaller images from the
    backend/CDN would cut it further. Play's memory vitals only update from real users after release.
  - Several views log "shadow but no background colour" advice warnings.
- **Store privacy:** `ios/PrivacyInfo.xcprivacy` declares 12 collected data types (name, email, phone, contact info,
  precise location, photos/documents, bank details, purchase history, user ID, device ID, in-app activity, crash
  data) and **no tracking** (the app shows no ATT prompt). The App Store privacy labels and Play Data safety form
  must match. If ad campaigns need the IDFA, add the ATT prompt and set tracking to true. Keep this file updated
  when the app starts sending new data.
- **Payments**
  - PhonePe opens and immediately closes from the PayU page (section 5, Payments). Native checkout is planned.
  - PayU's per-app UPI tiles don't launch apps inside the WebView (section 5, Payments); only "Pay using any
    UPI App" works. Ask PayU to enable app-specific UPI intent for in-app checkout.
  - PayU success/failure URLs point to `test.bunknbeyond.com`; confirm with the backend that this is intended.
- **Android app size (analysed 2026-10-08, left as is):** the universal APK is ~107 MB but a phone downloads
  roughly 25–30 MB (one CPU type). Possible later savings: drop x86/x86_64 (upload/build size only), replace
  react-native-pdf's pdfium (~5 MB per phone), Facebook SDK core only (~1–1.5 MB; needs marketing to confirm),
  English-only resources (~1 MB), `shrinkResources` (~0.5–1.5 MB).
- **Android deep links:** only `https://fracspace.onelink.me` opens the app. `fracspace://`, `fsapp://` and
  `https://fracspace.com` need intent filters if they are used.
- **App Store upload warnings on 2.3.0 (46). Fix in the next update.**
  - **ITMS-90683, missing `NSLocationAlwaysAndWhenInUseUsageDescription`.** It was removed in `0d30600` because
    the app only asks for "while using" location. But `@react-native-community/geolocation` (`RNCGeolocation.mm`)
    contains `requestAlwaysAuthorization`, and Apple requires the purpose string whenever that code is in the
    binary. 2.3.0 was accepted with the warning; App Review may still flag it. Fix: add the key back to
    `ios/Fracspace/Info.plist` with an honest string, e.g. "Fracspace uses your location only while you're using
    the app, to show properties and places near you. It is never tracked in the background." This adds no new
    prompt (the app requests only `LOCATION_WHEN_IN_USE`).
  - **"Upload Symbols Failed" for `hermes.framework`.** The prebuilt Hermes has no dSYM in the archive, so
    crashes inside the Hermes engine itself aren't symbolicated by Apple (app code and JS are unaffected). Fix:
    download `react-native-artifacts-<RN version>-hermes-framework-dSYM-release.tar.gz` from Maven Central and
    add it to the archive's `dSYMs` folder before uploading (or upload it to Crashlytics).
- **From the 2026-10-12 live payment tests** (fraction booking ₹1 paid on both platforms; concert cancelled on both)
  - Concert `/bookings/:id/pay` re-uses the same PayU `txnid` on every retry (`FS2026000094`). PayU may reject a
    retry as a duplicate once an attempt has really reached it. Ask the backend to issue a new txnid per attempt.
  - Ask the backend to cancel/refund the two ₹1 test bookings: `fracspace1791778964184822` (booking
    `6acc60c02b059f47eae8af76`) and `fracspace1791779201838179`.

---

## 9. Roadmap

**2.3.0**

| Phase | Status |
|---|---|
| 0 Prep (tags, branch) | ✅ |
| 1 Merge on RN 0.73.6 | ✅ device-tested on Android (OPPO) and iPad |
| 2 Android OTA: CodePush → Stallion | ✅ OTA verified on device |
| 3 Upgrade to React Native 0.81 (16 KB, New Architecture, iOS on Hermes) | ✅ tested on both; Play shows "Supports 16 KB" |
| 3+ Memory, cleanup, audio, splash, iOS size, OTP autofill | ✅ tested on both |
| 3++ Pre-release review fixes (OTA restart, release logging, OTP double submit, iOS location, backend-name guards), UX polish (testimonials, concert card, Altaira, status bar, timers), Facebook SDK pin, storage permissions, privacy manifest, Profile logout/delete, analytics by user ID, first-login profile, Book/Review address, iOS gradient layouts, push deep links, final-review fixes, Book price breakdown | ✅ tested on both |
| 3+++ Live ₹1 payment tests (property paid, concert cancelled) and release-build checks | ✅ 2026-10-12, both platforms |
| 4 Store uploads: Play internal testing (versionCode 77), App Store Connect 2.3.0 (46) | ✅ uploaded 2026-10-12; review and test tracks next |
| 5 Release 2.3.0, merge to `main`, archive `Fracspace_Android` | |

**Release day (after both stores approve):**
- Merge `release/2.3.0` into `main`.
- Stallion: release OTA bundles **only to 2.3.0**.
- Keep the RevoPush/CodePush deployment live for Android users still on 2.2.x.
- Backend `appVersion`: set the new current versions with `forceUpdate = false`.
- Play Data safety and App Store privacy labels must match `ios/PrivacyInfo.xcprivacy`.

**Store "What's New" text used for 2.3.0:**
```
What's New
• Faster login: your OTP fills in automatically
• Notifications now open the right screen
• Smoother videos that no longer stop your music
• Clearer price breakdown when booking
• Log out or delete your account right from Profile
• Bug fixes and an improved overall experience
```

**After 2.3.0**
- **Next update (2.3.1), first:** the two App Store upload warnings and the concert txnid retry (section 8).
- **Native payment checkout** instead of the PayU WebView: PayU's Checkout Pro React Native SDK
  (`payu-non-seam-less-react`, the package removed as unused in the merge) opens UPI apps properly (fixes PhonePe)
  and shows a native payment sheet. Needs a backend endpoint that signs each payment ("hash"; the PayU salt must
  stay on the server) and a check that the SDK works on the New Architecture. Start with a 1–2 day spike in PayU
  test mode. Alternatives if it doesn't fit: PayU Core/UPI SDKs (fully custom UI), Razorpay or Cashfree.
- **Analytics with email/phone for the team:** Firebase stays ID-only. Either join Firebase's BigQuery export with
  the user table in Looker Studio, or add a customer-analytics tool (CleverTap, MoEngage, WebEngage, Mixpanel)
  that may hold contact details.
- **Move from `react-native-video` to `expo-video`.** Its `audioMixingMode: 'auto'` gives the background-music
  behaviour natively on both platforms, so the patch can go. It needs Expo's core modules (Expo SDK 54 matches
  RN 0.81) and a rewrite of the ~11 video usages. Note: its cache doesn't work with HLS on iOS.
- Optional: `-repackageclasses` in R8 for a "High" DEX obfuscation rating; trim unused Facebook SDK pieces from iOS.
