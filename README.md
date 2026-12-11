# birthday_wish

A romantic, interactive birthday experience for **Rishika** — built with **Angular 22** and deployed free on **GitHub Pages**.

🌐 **Live:** https://afterdlifex.github.io/birthday_wish/

## Features

### Tabs
- **Story** — hero section, live "time since her star arrived" timer (since 23 Aug 2002), animated love meter, ignite-the-sky burst
- **Our Connection** — chapters, timeline, and a love letter
- **Poems** — 5 switchable poems in different typographic styles
- **Games** — 12 mini-games:
  - Memory of Us (flip cards)
  - Catch a Falling Star
  - Words of the Stars (word search)
  - Trace the Constellation
  - Echo the Stars (Simon)
  - Bubble Pop
  - Puzzle of Hearts (sliding puzzle)
  - How Well Do You Know? (quiz)
  - Love Calculator
  - Name a Star
  - Heart Rush
  - Wish Wheel
- **Wishes** — flip-to-reveal wish cards, draw-on-canvas stardust (save as PNG), persistent Wish Jar (localStorage)
- **Sky** — sky readings generator
- **Special** — live countdown to Aug 23, "Send a Hug" button, "Open When…" flip letters, rotating love notes
- **Vow** — the five promises

### Delight & UX
- Gift-box intro overlay with ambient music (WebAudio, no audio files)
- 4 color themes (Starlight, Rose Quartz, Sea Glass, Amber Dusk) — persisted
- Particle engine: starfield, bursts, shooting stars, cursor heart-bead trail
- Ambient floating hearts/roses drifting up the screen
- Double-click anywhere for a burst; type `love` for a secret celebration
- Share button (Web Share API / clipboard), scroll progress bar, back-to-top
- Custom SVG favicon, fully responsive, `prefers-reduced-motion` respected

## Tech stack

- **Angular 22** — standalone components, signals, `@for`/`@if`, no NgModules
- **TypeScript** (strict-ish config), **SCSS** global theme with CSS custom properties
- Plain DOM/canvas game engines inside injectable services
- **GitHub Actions** → GitHub Pages deployment

## Project structure

```
src/app/
├── app.ts / app.html          shell: tabs, fx canvas, toast, intro wiring
├── core/
│   ├── helpers.ts             qs/qsa/rnd/randInt
│   └── services/              audio, fx (particles+shooting stars),
│                              toast, theme, heart-trail, ambient-hearts,
│                              secret (konami-style "love")
├── shared/floating-actions/   music / theme / celebrate / share / top bar
└── features/
    ├── intro/                 gift overlay
    ├── story/                 life timer + love meter
    ├── connection/            chapters + timeline + letter
    ├── poems/                 poem switcher
    ├── games/                 container + services/ (12 game engines)
    ├── wishes/                wish cards, draw canvas, wish jar
    ├── sky/                   sky readings
    ├── special/               countdown, hug, open-when, notes
    └── vow/                   five promises
```

## Local development

```bash
npm install
npm start          # ng serve → http://localhost:4200
```

Production build (same as CI):

```bash
npx ng build --configuration production --base-href /birthday_wish/
# output: dist/birthday-wish/browser
```

## Deployment

`.github/workflows/deploy.yml` runs on every push/merge to `main`:

1. `npm ci`
2. `ng build --configuration production --base-href /birthday_wish/`
3. Uploads `dist/birthday-wish/browser` as a Pages artifact
4. Deploys via `actions/deploy-pages`

Repo setting: **Settings → Pages → Source: GitHub Actions** (already configured).

## Notes

- All game state that matters (best scores, theme, wish jar) uses `localStorage` keys prefixed `rishika_`
- No backend, no tracking, no external assets besides Google Fonts
- The original single-file `index.html` is preserved in git history
