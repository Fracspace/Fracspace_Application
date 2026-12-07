# New UI: brief for each working session

Read this before starting any piece of the redesign. Each session gets this file and a short task. It does not get the history of earlier sessions, so everything it needs to know is written here.

## What we're building

- **The redesign:** a whole new UI for the Fracspace React Native app (bare RN 0.81, new arch, Hermes, Android edge-to-edge). It ships through the Play Store and App Store, **not OTA**.
- **Design source:** the "Variant B" boards (titled `B · …`) of the design canvas **Fracspace Co-own Flow**, https://claude.ai/artifact/19LDo8V7tAH2Lz918HoM6X. Read the artifact with the Artifact tool (`action: "read"`). Each screen's markup is in `project/<Name>V2B.dc.html` (Home: `HomeV3B`). Ignore the Dark, v2 and District rows.
- **Backend build tracker:** https://claude.ai/artifact/K47W2mhLGRaaMdHYiYET9B (a Claude Doc; read it with the docs `read` tool). It's the backend team's status for each spec item (built, deployed or not) and the decisions they took. Re-read it before wiring an endpoint. If it disagrees with the spec, the spec wins.
- **Backend spec:** "App Layout & Announcements API", https://claude.ai/artifact/RJpErsf92wivURYDT4mvma. Sections are **backend-controlled** through `GET /app/layout?screen=<name>`. If a screen needs a field the backend doesn't have, add it to that spec's "missing fields" part. Don't invent data in the app.
- **Branch:** work happens on `feature/new-ui-v2`, or on a branch cut from it.

### Done so far

| Commit | What it covers |
|---|---|
| Phase 0 | `src/` structure, design system, layout engine (`src/sdui`), tab bar |
| Phase 1 | Policies, About, Privacy & data, Notifications, Saved, Postcard |
| Phase 2 | Wallet, Co-own, Investment, Exit & transfer, Exit, Purchase history |
| Fix passes | Wallet, Portfolio, Phase 1 screens |
| Phase 3A | Home (HomeV3B), backend-driven announcements |
| Phase 3B | Property listing, property detail, photo viewer |
| Phase 3C | Book frac, booking result, Altaira |
| Phase 4A–4C | Profile, Site visits, Comp stays, KYC, Passport |

### Still to do: wiring the screens to the live backend

All the screens are built. The backend deployed the new endpoints and fields on 3 Dec 2026 (API main 43b6d42 and 514e035). The wiring runs as three sessions, one after another:

1. **Session 1:** Portfolio, Investment, Passport %, Wallet, Purchase history, Exit
2. **Session 2:** Home, Property, Book, Altaira
3. **Session 3:** Privacy & data, Profile, KYC, Site visits, Comp stays

All three are merged (b8fd2b0).

### Now: the release-readiness pass

It runs as sessions, one after another:

1. **Release 1, login token + slide memory:**
   - **Login token:** move the old calls that identify the user by `email` in the request body onto the login token. Use the new `/api/v1` equivalents through `request` when the backend has them; check tracker row 14 and the API repo contract for each one.
     - Known callers: `features/wallet/api.js`, `features/home/api.js` (saved / liked), `features/visits/api.js` (legacy list fallback), `features/property/api.js`. Grep `src/` for the rest.
     - Leave the payment payload (`features/book/api.js`) and the Altaira enquiry form alone: there the email is data the user typed or the gateway needs, not identification.
     - If an old call has no token-based replacement yet, keep it and list it in your report. Don't invent an endpoint.
     - Report the list of calls that still send email, so the backend can decide which app version stops sending it.
   - **Slide memory:** Home slide graphics still swing between 130 and 230 MB on Android (release build). Find what allocates (full-screen static SVGs re-rasterising, image sizes, off-screen slides still mounted) and bring it down without changing the look. Measure before and after with `adb shell dumpsys meminfo com.fracspace`.
2. **Release 2, full check and store builds:** release builds on Android and iOS, a full pass through every screen (the user checks the flows), Play bundle and App Store archive. Uploading is the user's job.
   - **Version: 2.4.0** (from 2.3.1): `versionName` and `versionCode` in `android/app/build.gradle`, `MARKETING_VERSION` and the build number in the iOS project. It ships through the Play Store and App Store, not OTA.
   - No Stallion OTA bundle may target 2.4.0, or the store build runs that bundle instead of its own code (seen in Release 1).

## Code rules

1. **Folder rules:** read `src/README.md` first (folder layout, ESLint layer rules, aliases, feature folder shape, server-driven sections).
2. **Building a screen:**
   - Reuse `@ui` (theme, motion, primitives, patterns) before writing anything new.
   - New shared visuals go in `src/ui`; feature-only ones go in `features/<name>/components`.
3. **Taking over a legacy route:** add it to `OVERRIDES` in `src/app/screens.js`. A route that exists only in the new UI goes in `NEW_ROUTES`. Legacy code is reached only through `@legacy/index`.
4. **Logic and API calls:**
   - Pure logic goes in `features/<name>/logic.js`, with Jest tests in `__tests__/`.
   - API calls go in `api.js` and reuse the legacy axios helpers through `@legacy/index`.
   - Wrap slow calls with a timeout. The legacy helpers have none.
5. **The `NEW_UI` switch:** it lives in `src/app/config.js`. It is `true` locally while testing and **must be `false` in every commit**. Flip it, commit, then flip it back.
6. **Checks before every commit:** `npm run lint` and `npm test` must both pass.

## API wiring rules

- **Where the contract is:** the backend build tracker has the status of each item and the decisions behind it. The backend's own field-by-field contract lives in their API repo (`docs/app-layout-announcements-api.md` and `docs/app-screens-fields-api.md`), and the tracker summarises it.
  - Use the field names exactly as written there. Never guess a name.
  - If a field is unclear, add a question to the backend spec. Don't invent the field.
- **Which client to use:**
  - **New endpoints** (`/api/v1/...`) go through `request` from `@services/http/client`. It already sends the login token, `x-api-key`, `x-platform` and `x-app-version`.
  - **Old endpoints** that only gained new fields keep their existing legacy helper.
- **What responses look like:**
  - Responses come wrapped as `{success, message, code, data}`.
  - A `404` with `code: not_published` means "use the bundled default". It is not an error.
  - On a timeout or failure, the screen keeps its current fallback.
- **Missing and incomplete data:**
  - Hide any field that is `null` or missing, and never fill it in from another value.
  - When the backend marks data as incomplete (for example `earningsComplete: false` or `totals.unattributedPaid`), the screen must say the total is incomplete. It must not show a sum that looks final.
  - **Exception (owner, 7 Dec 2026):** Portfolio shows no "₹X of your payouts isn't matched to a property" note. Don't add it back.
- **Money:** fee, price and `booking` fields are for display only. Payment amounts and the payment flow stay exactly as they are.
- **Old app versions:** the backend changes are additive, so old app versions keep working. Don't depend on removing a field.
- **Tests:** map each response through a small function in the feature's `logic.js`, and test it with sample payloads, including null and missing fields.
- **Checking against apitest:**
  - Check against live apitest data.
  - Never call actions that move money or change real records (withdraw, book, cancel, submit) without the user's OK.

## Android pitfalls we already hit (don't repeat them)

- **Shrink-to-fit text:** no `adjustsFontSizeToFit`. It clips the bottom of glyphs, so commas look like dots. Use a fixed `lineHeight` with `includeFontPadding: false`.
- **Indian number grouping:** Hermes `toLocaleString('en-IN')` is unreliable. Use `groupIN` / `inr` / `inrShort` from `src/utils/money.js`.
- **Blur:** don't use `BlurView` on Android. It veils the whole window grey. Use a translucent tint instead (see `IconButton`).
- **Reanimated worklets:** they can't call JS functions such as `colors.whiteA()`. Compute those values outside the worklet.
- **Draw order:** on Android, `elevation` changes draw order as well as shadow. Set `zIndex` and `elevation` together.
- **Sheets:**
  - Use `Sheet` from `@ui` (the global host in `src/app/UIProviders.js`), never a sheet mounted inside a screen. Otherwise it goes under the tab bar.
  - Focus inputs in `onOpen` or after a delay, never with `autoFocus`.
  - The keyboard mode stays `adjustPan`.
- **Animating SVGs:** never animate SVG properties on a large or full-screen SVG, i.e. no `useAnimatedProps` on paths or rects inside one. On Android, react-native-svg redraws the whole SVG into a new bitmap on every frame. That pushed the app to about 1 GB and got it killed (fixed in 4c5e63a).
  - Keep the art static.
  - Move separate views over it with transform or opacity (see `features/home/components/scenes`).
  - Small one-off SVG animations are fine.
- **3D transforms on iOS:** `perspective` + `rotateX/rotateY` mis-project on iOS (large dark slabs, half-clipped views). Use a flat stand-in there, e.g. `scaleX = |cos(angle)|` (see the Wallet coin in `BalanceHero.js`). Check every animation on the iOS simulator too, not just Android.
- **Long lists:** use `FlatList`, never `ScrollView` + `map`. A real account had 436 bookings.

## Product decisions (from the product owner)

- **Missing money figures:** if a per-property money figure has no backend field, hide it. Don't fill it in from another total.
- **Missing money figures, now:** the backend sends per-property figures (ownership %, yield, value, earnings, payouts), so show them when present. Hide them only when they are `null`.
- **Transfer:** means property → property, not person → person.
  - The app only **submits the request**. A Fracspace team member then calls the user and settles everything offline, including any value difference.
  - Show no rule or calculation for the difference.
- **Site visits:** add only the **Cancel** action (`POST /users/me/site-visits/:id/cancel`). Don't add reschedule or rating.
- **Exit:** keep the legacy warning text. Don't show the "Refunds within 90 days" line.
- **Purchase history:** keeps Cancel booking and its countdown.
- **Home variant:** `HomeV3B` (decided 2026-12-03).
- **Anything else:** when the board and the current app disagree on something about money, legal or flow, ask the user. Don't guess.

## Testing on the phone

The user's Android phone is connected over wireless adb, and Metro runs on port 8081.

| Task | How |
|---|---|
| Check the phone is connected | `adb devices` |
| Reload the app | `curl -X POST localhost:8081/reload` |
| Take a screenshot | `adb exec-out screencap -p > s.png && sips -Z 1000 s.png` (into the scratchpad) |
| Tap | `adb shell input tap X Y`. Screen coordinates = screenshot pixel × (2412 / screenshot height), e.g. ×2.412 for a 1000-px-tall image |
| Swipe | `adb shell input swipe x1 y1 x2 y2 150` |
| Go back | `adb shell input keyevent 4` |

- Only one session can use the phone and Metro at a time.
- **Which build is on the phone:**
  - For live reload, the phone needs the debug build, installed with `npx react-native run-android --active-arch-only`.
  - If a release build is installed, run `adb uninstall com.fracspace` first. That logs the user out, so ask them first.
  - Check memory with `adb shell dumpsys meminfo com.fracspace`. A debug build idles at about 450 MB of overhead; the release build sat at 420–540 MB on Home.
- **Screenshots cost a lot of tokens.** Take one only when it really matters. If checking a flow would need several, ask the user to check it on their phone and tell you what they see.
- Home currently shows a "DEV · NEW SCREENS" list of shortcuts. Keep it until Phase 3 replaces Home, then move the shortcuts behind `__DEV__`.

## When you finish

- **Commit** (with NEW_UI false) and list what was checked on the phone and what wasn't.
- **Report** anything you added to the backend spec.
- **Don't merge or push.** The coordinating session reviews the work and merges it.
