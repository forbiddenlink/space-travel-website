// Two small models for the world pages: Earth's phase seen from the Moon, and the dust season on Mars.
import { DAY, longitude } from './timetable.js'

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)
const SYNODIC = 29.530588853

/** Earth's phase from the near side of the Moon. Earth is full when the Moon is new. */
export function earthPhase(t) {
  const age = ((t - NEW_MOON) / DAY / SYNODIC + 0.5) % 1
  return { age, lit: (1 - Math.cos(2 * Math.PI * age)) / 2 }
}

/** The dark part of a disc of radius 50 centred on 50,50. */
export function shadowPath(age) {
  const rx = Math.abs(Math.cos(2 * Math.PI * age)) * 50
  const waxing = age < 0.5
  const crescent = age < 0.25 || age > 0.75
  // Outer edge down the dark side, then back up along the day-night line.
  const outer = waxing ? 0 : 1
  const inner = crescent === waxing ? 0 : 1
  return `M50 0A50 50 0 0 ${outer} 50 100A${rx.toFixed(2)} 50 0 0 ${inner} 50 0Z`
}

export function phaseName({ age }) {
  if (age < 0.03 || age > 0.97) return 'new'
  if (age < 0.22 || age > 0.78) return 'a crescent'
  if (age < 0.28 || age > 0.72) return 'half lit'
  if (age < 0.4 || age > 0.6) return 'more than half lit'
  if (age < 0.47 || age > 0.53) return 'nearly full'
  return 'full'
}

/** Season angle on Mars: 0 is the start of northern spring. Dust storms gather after 180. */
export const marsSeason = (t) => (longitude('mars', t) - 85.06 + 360) % 360
export const isDusty = (t) => marsSeason(t) >= 180
