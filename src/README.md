# src/: the new Fracspace UI (Variant B)

The redesigned app lives here, alongside the legacy `Screen/` folder. Each legacy screen is deleted once its new version replaces it.

```
src/
├── app/          entry, tab bar, navigators, route names, NEW_UI switch (config.js)
├── ui/           design system: theme, motion, primitives, patterns  →  import from '@ui'
├── sdui/         server-driven layout engine (GET /app/layout)       →  import from '@sdui'
├── features/     one folder per area: home, wallet, portfolio, profile, property, kyc …
├── services/     http client, flags, analytics, storage
├── legacy/       the ONLY place that imports from Screen/
├── store/  hooks/  utils/  assets/
```

## Rules (ESLint enforces them, see .eslintrc.js)

1. `src/ui` imports nothing from features, services, sdui, app or legacy code.
2. A feature imports another feature only through its `index.js` (`@features/home`).
3. `src/` imports legacy code only through `@legacy/index`.
4. `Screen/` never imports from `src/`, except from `src/app/`:
   - `config.js` and `AppRoot.js`, for the `NEW_UI` switch in `NavigationStack.js`;
   - `screens.js`, where a legacy route is registered as `component={uiScreen('Privacy', Privacy)}` so the new screen answers the old route name. Add new takeovers to `OVERRIDES` there.
   `src/legacy/stacks.js` (the legacy tab stacks) is imported only by the tab navigator. Features must never import it, or the imports form a cycle.
5. Use the aliases (`@ui`, `@sdui`, `@features/*`, `@services/*`, `@legacy/*`, `@assets/*` …), never `../../../`.
6. Keep screens small: they compose sections and components, logic goes in hooks, and API calls go in the feature's `api.js`.

## Feature folder shape

```
features/<name>/
├── screens/      one file per screen
├── components/   used only inside this feature
├── sections/     server-driven sections (registered with registerSections)
├── api.js        endpoints
├── hooks.js
└── index.js      what other folders may import
```

## Server-driven sections

- The layout for a screen comes from `GET /app/layout?screen=<name>`. It is cached, and there is a bundled fallback in `sdui/defaults/`.
- Register each section type in `features/<screen>/sections/index.js`.
- Unknown types are skipped. A section that crashes is dropped on its own; the rest of the screen keeps working.
- Spacing between sections belongs to `SectionContainer`, never to the section itself.

## Trying the new UI

Set `NEW_UI = true` in `src/app/config.js`. After login, the new tab bar and Home load, and every route listed in `src/app/screens.js` opens its new screen. Everything else is still the legacy UI.

## Android text gotcha

Don't use `adjustsFontSizeToFit` on Android: it shrinks the text box and clips the bottom of the glyphs (commas end up looking like dots). Give big numbers a fixed `lineHeight` with `includeFontPadding: false`, and use `numberOfLines={1}` if needed.
