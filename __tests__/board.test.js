import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { boardRows, logPosition, parseKm, signalDelay } from '../board-data.js'

const data = JSON.parse(readFileSync('./data.json', 'utf8'))

describe('departure board data', () => {
  it('parses the distance strings used in data.json', () => {
    expect(parseKm('384,400 km')).toBe(384400)
    expect(parseKm('225 mil. km')).toBe(225e6)
    expect(parseKm('1.6 bil. km')).toBe(1.6e9)
  })

  it('places distances on a log axis from 100,000 km to 10 billion km', () => {
    expect(logPosition(1e5)).toBe(0)
    expect(logPosition(1e10)).toBe(1)
    expect(logPosition(1e7)).toBeCloseTo(0.4, 5)
  })

  it('formats one-way light time', () => {
    expect(signalDelay(384400)).toBe('1.3 s')
    expect(signalDelay(225e6)).toBe('12.5 min')
    expect(signalDelay(1.6e9)).toBe('1.5 h')
  })

  it('builds one row per destination, in data.json order, with its own page', () => {
    const rows = boardRows(data)
    expect(rows.map((r) => r.name)).toEqual(['Moon', 'Mars', 'Europa', 'Titan'])
    expect(rows.map((r) => r.href)).toEqual([
      'destination.html',
      'destination.html#mars',
      'destination.html#europa',
      'destination.html#titan',
    ])
    expect(rows[1]).toMatchObject({
      distance: '225 mil. km',
      travel: '9 months',
      delay: '12.5 min',
    })
    for (const r of rows) {
      expect(r.pos).toBeGreaterThan(0)
      expect(r.pos).toBeLessThan(1)
    }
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
  const css = readFileSync('./board.css', 'utf8')
  const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))[1]

  it('keeps every text pair at 4.5:1 or better', () => {
    const grounds = [token('void'), token('panel'), token('panel-hi')]
    const inks = ['bone', 'muted', 'orange', 'moon', 'mars', 'europa', 'titan'].map(token)
    for (const g of grounds) for (const i of inks) expect(ratio(i, g)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(token('void'), token('orange'))).toBeGreaterThanOrEqual(4.5)
  })
})
