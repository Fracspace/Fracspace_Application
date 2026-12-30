# Staging app (Android)

"Fracspace Staging" (`com.fracspace.staging`) installs next to the live app and is
for testing against `https://staged.fracspace.com`. It never goes to Play.

| | Live app | Staging app |
|---|---|---|
| Server | `apitest.fracspace.com` (this is live) | `staged.fracspace.com` |
| New UI | `STORE_NEW_UI` in `src/app/config.js` | always on |
| OTA (Stallion) | on | off |
| Live tracking, Crashlytics, Analytics, AppsFlyer, Facebook events | on | off |
| `owners` push topic, update popup | on | off |
| Version sent to the server | the store version | 2.4.0 (`androidComponents` in `android/app/build.gradle`) |

The app decides by its own app ID while it runs: `src/services/env/index.js`. Never
write a server address anywhere else (`__tests__/env.test.js` checks).

## Build

```bash
cd android && ./gradlew assembleStaging -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

The APK is `android/app/build/outputs/apk/staging/app-staging.apk`. It is signed with
`debug.keystore`, so a new build installs over the old one on every tester's phone.

## Push notifications

`android/app/src/staging/google-services.json` is a placeholder, so pushes don't
arrive. Add an Android app `com.fracspace.staging` in Firebase and put its
`google-services.json` there.
