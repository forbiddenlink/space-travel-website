// Build-time page shell: shared head, header and footer, plus the static timetable that shows
// before (or without) JavaScript. Pages mark the spots with <!--#name arg--> comments.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { FARES, formatFare } from './fares.js'
import { CONTACT_EMAIL, SITE_URL } from './site.config.js'
import { startOfDay, WORLDS } from './timetable.js'
import { boardRows, departureRows, dustList, dustRing, mapSvg, nextWindow } from './views.js'

const analytics = readFileSync(join(import.meta.dirname, 'partials/analytics.html'), 'utf8')

const NAV = [
  ['/', 'Departures'],
  ['/destination', 'Worlds'],
  ['/crew', 'Crew'],
  ['/technology', 'Ship'],
  ['/ticket', 'Ticket'],
]

const attr = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

function head(html) {
  const title = html.match(/<title>(.*?)<\/title>/)[1]
  const description = html.match(/<meta name="description" content="(.*?)">/)[1]
  const canonical = html.match(/<link rel="canonical" href="(.*?)">/)?.[1]
  return `<meta name="theme-color" content="#0a0f1c">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Stellar Voyages">
  <meta property="og:title" content="${attr(title)}">
  <meta property="og:description" content="${attr(description)}">
  ${canonical ? `<meta property="og:url" content="${canonical}">` : ''}
  <meta property="og:image" content="%SITE_URL%/assets/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="/assets/logo.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.json">
  <link rel="preload" href="/fonts/saira-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/instrumentsans-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/fonts.css">
  <link rel="stylesheet" href="/site.css">
  <script type="module" src="/sentry.js"></script>
  <script type="module" src="/offline.js"></script>
${analytics}`
}

function header(current) {
  const links = NAV.map(
    ([href, label]) =>
      `<li><a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a></li>`
  ).join('')
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <a class="brand" href="/"><img src="/assets/logo.svg" alt="" width="28" height="28">Stellar Voyages</a>
    <nav aria-label="Main"><ul>${links}</ul></nav>
  </header>`
}

const footer = () => `<footer class="site-footer">
    <p>Stellar Voyages is a fictional company and this is a portfolio project. The orbits, distances and dates are calculated; the tickets are not real.</p>
    <p>Moon, Mars, Earth, Jupiter and Saturn maps by <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> (CC BY 4.0), rendered for this site. The Europa map is public domain.</p>
    <ul>
      <li><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></li>
      <li><a href="/design-system">Design system</a></li>
      <li><a href="https://github.com/forbiddenlink/space-travel-website">Source code</a></li>
    </ul>
  </footer>`

export function renderShell(html, now = Date.now()) {
  const t = startOfDay(now)
  const parts = {
    head: () => head(html),
    header,
    footer,
    board: () => boardRows(t),
    map: () => mapSvg(t, nextWindow(t).id),
    departures: (id) => departureRows(id, t),
    'dust-ring': () => dustRing(t),
    'dust-list': () => dustList(t),
    fare: (id) => formatFare(FARES[id]),
    'next-name': () => WORLDS[nextWindow(t).id].name,
    'next-id': () => nextWindow(t).id,
  }
  return html
    .replace(/<!--#([\w-]+)(?: ([^>]*?))?-->/g, (_, name, arg) => {
      if (!parts[name]) throw new Error(`Unknown page part: ${name}`)
      return parts[name](arg?.trim())
    })
    .replaceAll('%SITE_URL%', SITE_URL)
}
