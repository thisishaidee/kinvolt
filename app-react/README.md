# kinvolt

the original single-file html prototype (`Kinvolt_demo_0_o2wq.html`)
converted to react + typescript with vite. this is a faithful
conversion: no design changes, no copy changes, nothing dropped.

## run it

```bash
npm install
npm run dev
```

then open the url vite prints (usually http://localhost:5173).

## build it

```bash
npm run build
npm run preview
```

`npm run build` type-checks with `tsc` and builds to `dist/`.

## how the conversion maps

- `index.html` — the original head: title, meta and the inter font
  link, plus `class="bold"` on the body, exactly as the original.
- `src/index.css` — the original `<style>` block, byte for byte,
  with one selector adjusted for react's root element:
  `body.app>:not(#app)` became `body.app #root>:not(#app)`, because
  react renders inside `#root` instead of directly under `<body>`.
  without this the demo routes would hide the whole page.
- `src/assets/house.jpg` — the embedded base64 jpeg from the
  original, extracted to a real file and imported.
- `src/components/Landing.tsx` — the landing page markup converted
  to jsx: same elements, ids, classes, text and links. only jsx
  requirements changed (`className`, style objects, self-closing
  tags), and the day-scene `<image>` now takes the imported photo
  directly instead of being set from script.
- `src/components/DemoApp.tsx` — the demo app the original rendered
  from a script into `#app` (fund, verify, spend, states, proof at
  `#app-fund` and friends), converted to react state with the same
  structure, classes, copy and behaviour.
- `src/data/proofLinks.ts` — the proof-link data object and the 12
  contributions, unchanged.
- `src/hooks/useLandingEffects.ts` — the remaining original scripts
  in typescript: window lighting, sticky top bar and scroll
  progress, entrance animations, the how-it-works day scene, the
  wire progress line, the webgl breeze with drifting leaves and
  its pause button, and the demo app's card tilt and count-up
  numbers. listeners, intervals and animation frames are cleaned
  up on unmount, and reduced-motion handling is preserved.
- `src/App.tsx` / `src/main.tsx` — entry points wiring it together.
