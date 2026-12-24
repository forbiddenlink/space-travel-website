// Shared by the four world pages: departures for the chosen date, the scale, and the page's own model.
import { readDate, withDate } from './page-date.js'
import { earthPhase, phaseName, shadowPath } from './sky.js'
import { DAY, formatDate } from './timetable.js'
import { departureRows, dustList, dustRing } from './views.js'

const $ = (id) => document.getElementById(id)
const { world } = document.body.dataset
const date = readDate()

$('windows').innerHTML = departureRows(world, date)
for (const a of document.querySelectorAll('a[data-keep-date]')) {
  a.href = withDate(a.getAttribute('href'), date)
}

const GRAVITY = { moon: 1.62, mars: 3.71, europa: 1.31, titan: 1.35 }
const scale = $('weight')
const weigh = () => {
  const kg = Math.max(0, Number(scale.value) || 0)
  $('weight-there').textContent = `${Math.round((kg * GRAVITY[world]) / 9.81)} kg`
}
scale.addEventListener('input', weigh)
weigh()

if (world === 'moon') {
  const slider = $('stay')
  const show = () => {
    const t = date + Number(slider.value) * DAY
    const phase = earthPhase(t)
    $('shadow').setAttribute('d', shadowPath(phase.age))
    const text = `${formatDate(t)}: Earth is ${phaseName(phase)}, with ${Math.round(phase.lit * 100)}% of its face in daylight.`
    $('phase-line').textContent = text
    slider.setAttribute('aria-valuetext', text)
  }
  slider.addEventListener('input', show)
  show()
}

if (world === 'mars') {
  $('dust-ring').innerHTML = dustRing(date)
  $('dust-list').innerHTML = dustList(date)
}
