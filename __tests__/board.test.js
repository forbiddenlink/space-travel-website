import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { earthPhase, isDusty, shadowPath } from '../sky.js'
import {
  board,
  DAY,
  departures,
  distanceKm,
  formatDate,
  formatKm,
  formatSignal,
  parseDay,
  signalSeconds,
  today,
  transferDays,
  trip,
} from '../timetable.js'
import { worldHref } from '../views.js'

const days = (a, b) => Math.abs(a - b) / DAY

describe('departure board data', () => {
  // Published close approaches, which this repo did not calculate.
  it('puts Mars at its known closest distances', () => {
    expect(distanceKm('mars', parseDay('2003-08-27')) / 55.76e6).toBeCloseTo(1, 1)
    expect(distanceKm('mars', parseDay('2022-12-01')) / 81.45e6).toBeCloseTo(1, 1)
  })

  it('formats one-way light time', () => {
    expect(signalSeconds('moon', 0)).toBeCloseTo(1.28, 2)
    expect(formatSignal(signalSeconds('moon', 0))).toBe('1.3 s')
    expect(formatSignal(750)).toBe('13 min')
    expect(formatSignal(5400)).toBe('1 h 30 min')
  })

  it('writes distances in words', () => {
    expect(formatKm(384400)).toBe('384,400 km')
    expect(formatKm(225e6)).toBe('225 million km')
    expect(formatKm(1.6e9)).toBe('1.60 billion km')
  })

  it('builds one row per world, soonest first, each with its own page', () => {
    const rows = board(parseDay('2026-12-24'))
    expect(rows.map((r) => r.name)).toEqual(['Moon', 'Titan', 'Europa', 'Mars'])
    expect(rows.map((r) => worldHref(r.id))).toEqual([
      '/destination-moon',
      '/destination-titan',
      '/destination-europa',
      '/destination-mars',
    ])
  })
})

describe('launch windows', () => {
  it('fall near windows that real Mars missions used', () => {
    for (const real of ['2011-11-26', '2013-11-18', '2020-07-30']) {
      const [next] = departures('mars', parseDay(real) - 90 * DAY, 1)
      expect(days(next, parseDay(real))).toBeLessThan(60)
    }
  })

  it('repeat at the synodic period of each planet', () => {
    const gaps = { mars: 780, europa: 399, titan: 378 }
    for (const [id, gap] of Object.entries(gaps)) {
      const d = departures(id, parseDay('2026-12-24'), 6)
      expect(days(d[5], d[0]) / 5 / gap).toBeCloseTo(1, 1)
    }
  })

  it('hold still from one visit to the next until the ship leaves', () => {
    const [next] = departures('mars', parseDay('2026-12-24'))
    expect(departures('mars', parseDay('2027-08-01'))[0]).toBe(next)
    expect(departures('mars', next)[0]).toBe(next)
    expect(departures('mars', next + DAY)[0]).toBeGreaterThan(next + 700 * DAY)
  })

  it('exist from any day in the range, never before the day asked for', () => {
    const start = parseDay('2026-12-24')
    for (let d = 0; d < 5113; d += 37) {
      for (const row of board(start + d * DAY)) {
        expect(row.departs).toBeGreaterThanOrEqual(start + d * DAY)
        expect(row.arrives).toBeGreaterThan(row.departs)
      }
    }
  })

  it('take the textbook transfer times', () => {
    expect(transferDays('mars')).toBe(259)
    expect(transferDays('europa') / 365.25).toBeCloseTo(2.73, 1)
    expect(transferDays('titan') / 365.25).toBeCloseTo(6.05, 1)
    expect(trip('moon', parseDay('2027-01-01')).waitDays).toBe(0)
  })
})

describe('dates', () => {
  it('rejects anything that is not a real day', () => {
    for (const bad of ['', null, '2027-02-30', '2027-1-1', '<b>', '2027-13-01'])
      expect(parseDay(bad)).toBeNull()
  })

  it('uses the calendar date the visitor sees, late in the evening too', () => {
    expect(formatDate(today(new Date(2027, 0, 5, 23, 59)))).toBe('5 Jan 2027')
    expect(formatDate(parseDay('2027-01-05'))).toBe('5 Jan 2027')
  })
})

describe('skies', () => {
  it('shows a full Earth at new Moon and a dark Earth at full Moon', () => {
    expect(earthPhase(Date.UTC(2024, 3, 8, 18)).lit).toBeGreaterThan(0.98)
    expect(earthPhase(Date.UTC(2025, 2, 14, 7)).lit).toBeLessThan(0.02)
    expect(shadowPath(0.25)).toContain('A0.00 50')
  })

  it('knows the Mars dust season', () => {
    // Northern spring began on 26 Dec 2022; a planet-wide storm was under way in late June 2018.
    expect(isDusty(parseDay('2023-02-01'))).toBe(false)
    expect(isDusty(parseDay('2018-06-30'))).toBe(true)
  })
})

describe('departure board contrast', () => {
  const lum = (h) => {
    const c = [1, 3, 5]
      .map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const css = readFileSync('./site.css', 'utf8')
  const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))[1]

  it('keeps every text pair at 4.5:1 or better', () => {
    const grounds = [token('void'), token('panel'), token('panel-hi')]
    const inks = ['bone', 'muted', 'orange', 'moon', 'mars', 'europa', 'titan'].map(token)
    for (const g of grounds) for (const i of inks) expect(ratio(i, g)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(token('void'), token('orange'))).toBeGreaterThanOrEqual(4.5)
  })
})
