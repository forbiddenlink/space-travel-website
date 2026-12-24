# Stellar Voyages

A fictional space travel company with a real timetable. Pick a date and the site calculates where
the planets are, how far each world is, and the next day a flight can leave for the Moon, Mars,
Europa or Titan.

Live: <https://space-travel-website-theta.vercel.app>. This is a portfolio project. The orbits are
calculated; the company, crew, fares and tickets are not real, and nothing is sold or stored.

## Pages

- **Departures** (`index.html`): date control, orbit map, departures board, and a message that
  takes as long as light does
- **Worlds** (`destination.html`) and one page each for the Moon, Mars, Europa and Titan
- **Crew** (`crew.html`): a watch rota that follows the real time in UTC
- **Ship** (`technology.html`): a cutaway of the Meridian, and 3D models you can turn
- **Ticket** (`ticket.html`): draws a boarding pass you can save as a picture
- **Design system** (`design-system.html`)

[How the timetable works](docs/timetable-method.md) covers the method, its limits and the sources.

## Stack

HTML, CSS and JavaScript with no framework, built with Vite 8. Three.js draws the 3D models and
loads only when someone opens one. Vitest runs the tests and Biome does linting and formatting.

## Quickstart

Needs Node 22 and pnpm.

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm check        # lint, tests and build
```

There are no environment variables. The page head includes a PostHog snippet with a public key.

## Project structure

```
*.html            Pages. Vite builds every HTML file in the root.
shell.js          Shared head, header and footer, and the timetable that shows without JavaScript
timetable.js      Orbits, distances and launch windows
sky.js            Earth's phases and Mars seasons
views.js          HTML and SVG used by both the build and the browser
home.js, world.js, worlds.js, crew.js, ticket.js, ship-model.js    One script per page type
site.css          All styles and design tokens
public/           Served as is: pictures, fonts, 3D models, service worker
scripts/art/      Blender scripts for the pictures
__tests__/        Vitest specs
```

Keep one copy of each file. A file in `public/` replaces a root file with the same name, and a
test fails if both exist.

## Accessibility

Works by keyboard and without JavaScript for reading. Text colours pass 4.5:1, and a test checks
them. With reduced motion switched on, nothing animates.

## Credits

Moon, Mars, Earth, Jupiter and Saturn maps by
[Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0. The Europa map is a
public-domain Voyager and Galileo mosaic. Typefaces: Saira, Instrument Sans and Geist Mono.
3D models by [Three.js](https://threejs.org).

## License

MIT. See [LICENSE](LICENSE).
