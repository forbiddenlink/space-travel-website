// The chosen date travels between pages as ?on=YYYY-MM-DD.
import { DAY, isoDay, parseDay, today } from './timetable.js'

/** Days the date control covers: 14 years, enough for several windows to every world. */
export const RANGE_DAYS = 5113

export const clampDay = (t) => Math.min(Math.max(t, today()), today() + RANGE_DAYS * DAY)

export function readDate() {
  const t = parseDay(new URLSearchParams(location.search).get('on'))
  return t === null ? today() : clampDay(t)
}

export function writeDate(t) {
  const url = new URL(location.href)
  if (t === today()) url.searchParams.delete('on')
  else url.searchParams.set('on', isoDay(t))
  history.replaceState(null, '', url)
}

/** Keep the date when moving from the timetable to a world page. */
export const withDate = (href, t) => (t === today() ? href : `${href}?on=${isoDay(t)}`)
