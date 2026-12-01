// Pure helpers for the departure board. Everything here is derived from data.json:
// no invented seat counts or launch windows.

const LIGHT_KM_PER_S = 299792.458
const AXIS_MIN_EXP = 5 // 100,000 km
const AXIS_MAX_EXP = 10 // 10 billion km

const PAGES = {
  Moon: 'destination.html',
  Mars: 'destination.html#mars',
  Europa: 'destination.html#europa',
  Titan: 'destination.html#titan',
}

export function parseKm(text) {
  const n = Number.parseFloat(text.replace(/,/g, ''))
  if (/bil\./.test(text)) return n * 1e9
  if (/mil\./.test(text)) return n * 1e6
  return n
}

export function logPosition(km) {
  return (Math.log10(km) - AXIS_MIN_EXP) / (AXIS_MAX_EXP - AXIS_MIN_EXP)
}

export function signalDelay(km) {
  const s = km / LIGHT_KM_PER_S
  if (s < 60) return `${s.toFixed(1)} s`
  if (s < 3600) return `${(s / 60).toFixed(1)} min`
  return `${(s / 3600).toFixed(1)} h`
}

export function boardRows(data) {
  return data.destinations.map((d) => {
    const km = parseKm(d.distance)
    return {
      name: d.name,
      key: d.name.toLowerCase(),
      href: PAGES[d.name] || 'destination.html',
      distance: d.distance,
      travel: d.travel,
      delay: signalDelay(km),
      pos: logPosition(km),
    }
  })
}
