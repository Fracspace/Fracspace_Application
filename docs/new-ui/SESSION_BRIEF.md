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

### Still to do

- **Phase 3C:** BookFrac + Altaira.
- **Phase 4:** Profile, Site visits, Comp stays, KYC, Passport.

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
- **Long lists:** use `FlatList`, never `ScrollView` + `map`. A real account had 436 bookings.

## Product decisions (from the product owner)

- **Missing money figures:** if a per-property money figure has no backend field, hide it. Don't fill it in from another total.
- **Transfer:** means property → property, not person → person.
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
- **Screenshots cost a lot of tokens.** Take one only when it really matters. If checking a flow would need several, ask the user to check it on their phone and tell you what they see.
- Home currently shows a "DEV · NEW SCREENS" list of shortcuts. Keep it until Phase 3 replaces Home, then move the shortcuts behind `__DEV__`.

## When you finish

- **Commit** (with NEW_UI false) and list what was checked on the phone and what wasn't.
- **Report** anything you added to the backend spec.
- **Don't merge or push.** The coordinating session reviews the work and merges it.
