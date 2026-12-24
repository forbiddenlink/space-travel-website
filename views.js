// Markup for the timetable, used by the build (static HTML) and by the browser (live updates).
import { isDusty, marsSeason } from './sky.js'
import {
  board,
  DAY,
  departures,
  formatDate,
  formatDuration,
  formatKm,
  formatSignal,
  formatWait,
  longitude,
  position,
  transferDays,
  WORLDS,
} from './timetable.js'

const HREF = {
  moon: '/destination-moon',
  mars: '/destination-mars',
  europa: '/destination-europa',
  titan: '/destination-titan',
}
export const worldHref = (id) => HREF[id]

/** The soonest world that needs a launch window (the Moon can be reached any day). */
export const nextWindow = (t) => board(t).find((row) => WORLDS[row.id].planet)

/** The changing text of one board row, keyed by column. */
export function rowCells(row) {
  return {
    leaves: formatDate(row.departs),
    wait: formatWait(row.waitDays),
    flight: formatDuration(row.days),
    arrives: formatDate(row.arrives),
    distance: formatKm(row.km),
    signal: formatSignal(row.signal),
  }
}

const LABELS = {
  leaves: 'Leaves',
  wait: 'Wait',
  flight: 'Flight',
  arrives: 'Arrives',
  distance: 'Distance',
  signal: 'Signal',
}

export function boardRows(t) {
  return board(t)
    .map((row) => {
      const cells = Object.entries(rowCells(row))
        .map(
          ([key, text]) =>
            `<td data-cell="${key}" data-label="${LABELS[key]}"><span>${text}</span></td>`
        )
        .join('')
      return `<tr data-world="${row.id}"><th scope="row"><a href="${HREF[row.id]}"><img src="/worlds/globe-${row.id}-144.webp" alt="" width="56" height="56">${row.name}</a></th>${cells}</tr>`
    })
    .join('\n')
}

export function departureRows(id, t) {
  const days = transferDays(id)
  return departures(id, t)
    .map(
      (d) =>
        `<li><a href="/ticket?to=${id}&amp;leave=${new Date(d).toISOString().slice(0, 10)}"><strong>${formatDate(d)}</strong><span>${formatWait(Math.round((d - t) / DAY))}</span><span>Arrives ${formatDate(d + days * DAY)}</span></a></li>`
    )
    .join('\n')
}

// Orbit map. Distances from the Sun are drawn on a square-root scale so that Earth and Mars
// stay readable beside Saturn.
const SCALE = 122
const PERIOD = { earth: 365.256, mars: 686.98, jupiter: 4332.6, saturn: 10759.2 }
const n = (v) => v.toFixed(1)

export function project({ x, y }) {
  const r = Math.hypot(x, y)
  const k = (Math.sqrt(r) * SCALE) / r
  return [x * k, -y * k]
}

function orbit(planet, t) {
  const pts = []
  for (let i = 0; i < 72; i++) {
    pts.push(
      project(position(planet, t + (i / 72) * PERIOD[planet] * DAY))
        .map(n)
        .join(' ')
    )
  }
  return `M${pts.join('L')}Z`
}

/** Half an ellipse from Earth at departure to the planet at arrival. */
export function transferPath(id, departs) {
  const { planet } = WORLDS[id]
  if (!planet) return ''
  const start = longitude('earth', departs)
  const e = position('earth', departs)
  const p = position(planet, departs + transferDays(id) * DAY)
  const r1 = Math.hypot(e.x, e.y)
  const r2 = Math.hypot(p.x, p.y)
  const ecc = (r2 - r1) / (r2 + r1)
  const semi = r1 * (1 + ecc)
  const pts = []
  for (let deg = 0; deg <= 180; deg += 4) {
    const r = semi / (1 + ecc * Math.cos((deg * Math.PI) / 180))
    const a = ((start + deg) * Math.PI) / 180
    pts.push(
      project({ x: r * Math.cos(a), y: r * Math.sin(a) })
        .map(n)
        .join(' ')
    )
  }
  return `M${pts.join('L')}`
}

const BODIES = [
  ['earth', 'Earth and Moon', 8],
  ['mars', 'Mars', 7],
  ['jupiter', 'Europa<tspan>, at Jupiter</tspan>', 15],
  ['saturn', 'Titan<tspan>, at Saturn</tspan>', 13],
]

/** Every moving part of the map for a date and a chosen world. */
export function mapState(t, id) {
  const bodies = Object.fromEntries(BODIES.map(([p]) => [p, project(position(p, t)).map(n)]))
  const { planet } = WORLDS[id]
  if (!planet) return { bodies, path: '', arrive: null }
  const departs = departures(id, t, 1)[0]
  return {
    bodies,
    path: transferPath(id, departs),
    arrive: project(position(planet, departs + transferDays(id) * DAY)).map(n),
  }
}

export function mapSvg(t, id) {
  const { bodies, path, arrive } = mapState(t, id)
  const orbits = BODIES.map(([p]) => `<path class="orbit" d="${orbit(p, t)}"/>`).join('')
  const marks = BODIES.map(
    ([p, label, r]) =>
      `<g class="body body-${p}" data-body="${p}" transform="translate(${bodies[p].join(' ')})"><circle r="${r}"/><text y="${p === 'mars' ? -r - 9 : r + 20}" text-anchor="middle">${label}</text></g>`
  ).join('')
  return `<svg class="map" viewBox="-440 -400 880 800" role="img" aria-labelledby="map-title">
  <title id="map-title">Where the planets are on the chosen date, seen from above the Sun</title>
  <circle class="sun" r="11"/>${orbits}
  <path class="flight" d="${path}"/>
  <g class="arrive" data-arrive${arrive ? ` transform="translate(${arrive.join(' ')})"` : ' hidden'}><circle r="17"/></g>
  ${marks}
</svg>`
}

/** Mars year as a ring, dust season shaded, with the next arrivals marked. */
export function dustRing(t) {
  const at = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180
    return `${n(r * Math.cos(a))} ${n(r * Math.sin(a))}`
  }
  const marks = departures('mars', t)
    .map((d, i) => {
      const [x, y] = at(marsSeason(d + transferDays('mars') * DAY), 150).split(' ')
      return `<g transform="translate(${x} ${y})"><circle r="17" fill="var(--bone)"/><text y="6" text-anchor="middle" style="fill:var(--void);font-weight:700">${i + 1}</text></g>`
    })
    .join('')
  return `<svg viewBox="-230 -200 460 400" role="img" aria-label="The Mars year as a ring. One half is dust season. The next three arrivals are marked.">
  <circle r="150" fill="none" stroke="var(--line)" stroke-width="44"/>
  <path d="M${at(180, 150)}A150 150 0 0 1 ${at(0, 150)}" fill="none" stroke="var(--mars)" stroke-width="44"/>
  <text x="-22" y="0" text-anchor="end">Dust season</text><text x="22" y="0">Clear air</text>${marks}
</svg>`
}

export function dustList(t) {
  return departures('mars', t)
    .map((d) => {
      const arrive = d + transferDays('mars') * DAY
      return `<li><strong>Arrive ${formatDate(arrive)}</strong><br>${isDusty(arrive) ? 'Dust season. Expect dim days and long indoor stretches.' : 'Clear air. The best months for the surface.'}</li>`
    })
    .join('\n')
}
