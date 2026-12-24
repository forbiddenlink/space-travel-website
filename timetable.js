// The timetable engine: where the planets are on a date, how far each world is, and the next
// day a lowest-energy flight can leave. Pure functions, no DOM.
// Method and sources: docs/timetable-method.md.

export const DAY = 86400000
const AU_KM = 149597870.7
const LIGHT_KM_S = 299792.458
const J2000 = Date.UTC(2000, 0, 1, 12)
const RAD = Math.PI / 180

// Mean orbital elements at J2000 and their change per century:
// [a (AU), e, inclination, mean longitude, longitude of perihelion, ascending node].
const PLANETS = {
  earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  saturn: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
}

/** The four worlds. `planet` is the body whose position sets the distance and the window. */
export const WORLDS = {
  moon: { name: 'Moon', planet: null, km: 384400, days: 3 },
  mars: { name: 'Mars', planet: 'mars' },
  europa: { name: 'Europa', planet: 'jupiter' },
  titan: { name: 'Titan', planet: 'saturn' },
}
export const WORLD_IDS = Object.keys(WORLDS)

const mod = (x, n) => ((x % n) + n) % n

/** Heliocentric ecliptic position in AU. `t` is a UTC timestamp in milliseconds. */
export function position(planet, t) {
  const T = (t - J2000) / DAY / 36525
  const [base, rate] = PLANETS[planet]
  const [a, e, inc, L, peri, node] = base.map((v, i) => v + rate[i] * T)
  const M = (mod(L - peri + 180, 360) - 180) * RAD
  let E = M + e * Math.sin(M)
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
  const xo = a * (Math.cos(E) - e)
  const yo = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const w = (peri - node) * RAD
  const N = node * RAD
  const I = inc * RAD
  const u = xo * Math.cos(w) - yo * Math.sin(w)
  const v = xo * Math.sin(w) + yo * Math.cos(w)
  return {
    x: u * Math.cos(N) - v * Math.sin(N) * Math.cos(I),
    y: u * Math.sin(N) + v * Math.cos(N) * Math.cos(I),
    z: v * Math.sin(I),
  }
}

/** Heliocentric longitude in degrees, 0 to 360. */
export const longitude = (planet, t) => {
  const { x, y } = position(planet, t)
  return mod(Math.atan2(y, x) / RAD, 360)
}

export function distanceKm(id, t) {
  const { planet, km } = WORLDS[id]
  if (!planet) return km
  const e = position('earth', t)
  const p = position(planet, t)
  return Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) * AU_KM
}

/** One-way radio delay in seconds. */
export const signalSeconds = (id, t) => distanceKm(id, t) / LIGHT_KM_S

/** Flight time of a half-ellipse transfer between the two mean orbits, in whole days. */
export function transferDays(id) {
  const { planet, days } = WORLDS[id]
  if (!planet) return days
  const a = (PLANETS.earth[0][0] + PLANETS[planet][0][0]) / 2
  return Math.round((365.25 * a ** 1.5) / 2)
}

export const startOfDay = (t) => Math.floor(t / DAY) * DAY

// Degrees between the arrival point (half a turn ahead of Earth now) and where the planet
// will be on arrival. Zero on the ideal departure day.
function miss(planet, days, t) {
  const target = longitude('earth', t) + 180
  return mod(longitude(planet, t + days * DAY) - target + 180, 360) - 180
}

/** First day on or after `t` when a lowest-energy flight can leave. */
export function nextDeparture(id, t) {
  const { planet } = WORLDS[id]
  const start = startOfDay(t)
  if (!planet) return start
  const days = transferDays(id)
  let prev = miss(planet, days, start - DAY)
  for (let d = 0; d < 900; d++) {
    const day = start + d * DAY
    const now = miss(planet, days, day)
    // The gap only ever closes; a jump of about 360 is the wrap, not a crossing.
    if (prev >= 0 && now < 0 && prev - now < 90) {
      const best = prev < -now ? day - DAY : day
      if (best >= start) return best
    }
    prev = now
  }
  return null
}

/** The next `count` departures. */
export function departures(id, t, count = 3) {
  const out = []
  let from = startOfDay(t)
  while (out.length < count) {
    const next = nextDeparture(id, from)
    out.push(next)
    from = next + (WORLDS[id].planet ? 30 : 1) * DAY
  }
  return out
}

/** Everything a board row shows for a date. */
export function trip(id, t) {
  const departs = nextDeparture(id, t)
  const days = transferDays(id)
  return {
    id,
    name: WORLDS[id].name,
    km: distanceKm(id, t),
    signal: signalSeconds(id, t),
    departs,
    waitDays: Math.round((departs - startOfDay(t)) / DAY),
    days,
    arrives: departs + days * DAY,
  }
}

/** Rows for a date, soonest departure first. */
export const board = (t) => WORLD_IDS.map((id) => trip(id, t)).sort((a, b) => a.departs - b.departs)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Dates are whole UTC days, so formatting never moves with the visitor's time zone.
export function formatDate(t) {
  const d = new Date(t)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10)

/** Parse YYYY-MM-DD as a UTC day. Returns null for anything that is not a real date. */
export function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null
  const t = Date.parse(`${value}T00:00:00Z`)
  return Number.isNaN(t) || isoDay(t) !== value ? null : t
}

/** The visitor's own calendar date as a UTC day. */
export const today = (now = new Date()) =>
  Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())

export function formatKm(km) {
  if (km < 1e6) return `${Math.round(km).toLocaleString('en-US')} km`
  if (km < 1e9) return `${Math.round(km / 1e6)} million km`
  return `${(km / 1e9).toFixed(2)} billion km`
}

export function formatDuration(days) {
  if (days < 60) return `${days} days`
  if (days < 700) return `${Math.round(days / 30.44)} months`
  return `${(days / 365.25).toFixed(1)} years`
}

export function formatSignal(seconds) {
  if (seconds < 60) return `${seconds.toFixed(1)} s`
  const m = Math.round(seconds / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

export function formatWait(days) {
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return days < 60 ? `In ${days} days` : `In ${Math.round(days / 30.44)} months`
}
