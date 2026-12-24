# space-travel-website

Stellar Voyages: a fictional space travel company with a real timetable. A date control drives an
orbit map, distances, signal delays and launch windows for the Moon, Mars, Europa and Titan.
Vanilla HTML/CSS/JS (no UI framework) plus Vite and Three.js.

## Stack

- Vite 8, Vitest 4 (jsdom), Biome 2 (lint + format), Three.js 0.186
- No framework, no TypeScript. Multi-page app: every root `*.html` file is a page, and
  `vite.config.js` finds them itself.
- Node >=18. Package manager: pnpm (pnpm-lock.yaml present).

## Commands

```bash
pnpm dev          # vite dev server (localhost:5173)
pnpm build        # vite build -> dist/
pnpm preview      # preview production build
pnpm test         # vitest (watch)
pnpm test:run     # vitest run (single pass)
pnpm biome:check  # lint + format check
pnpm biome:fix    # lint + format, write
pnpm check        # biome:check && test:run && build (full local gate)
pnpm audit        # pnpm audit --audit-level high (alias: pnpm security)
```

## Layout

- `shell.js` - fills `<!--#name arg-->` marks at build time: shared head, header, footer, and the
  static board, so pages read without JavaScript.
- `timetable.js` (orbits, windows), `sky.js` (phases, seasons), `views.js` (markup shared by build
  and browser), `page-date.js` (the `?on=` date). No DOM access in the first three.
- `home.js`, `world.js`, `worlds.js`, `crew.js`, `ticket.js`, `ship-model.js` - one per page type.
- `site.css` - all styles and tokens. `public/worlds/` - rendered art from `scripts/art/`.
- `docs/timetable-method.md` - the method and a source for each factual claim.
- `.specter/` - local Specter tool state (graph/metadata cache), not project source.

## Conventions

- Every number in the copy traces to a formula or a source in `docs/timetable-method.md`. Add the
  source when you add a fact.
- No env vars used anywhere in this repo.
- Biome enforces single quotes, no semicolons (ASI), trailing commas (ES5), 100-char lines.
- Accessibility is a first-class concern: ARIA attributes, skip-to-content link, keyboard nav
  (Tab/Escape/Arrow keys), focus-visible states - preserve these when touching markup/JS.

## Testing

Vitest with jsdom environment. Run a single pass with `pnpm test:run` before considering a
change done; `pnpm check` also runs the full build.

## Gotchas

- A file in `public/` silently replaces a root file with the same name. Keep one copy;
  `__tests__/single-source.test.js` fails otherwise, and also checks links and image paths.
- Retired URLs redirect in `vercel.json`. Bump `CACHE` in `public/sw.js` only to drop old caches.
- `dist/` is committed-looking but is a build artifact; do not hand-edit it.
