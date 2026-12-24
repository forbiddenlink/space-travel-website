import { FARES, formatFare } from './fares.js'
import { clampDay, readDate } from './page-date.js'
import {
  DAY,
  departures,
  formatDate,
  formatDuration,
  isoDay,
  parseDay,
  transferDays,
  WORLD_IDS,
  WORLDS,
} from './timetable.js'

const $ = (id) => document.getElementById(id)
const form = $('ticket')
const canvas = $('pass')
const g = canvas.getContext('2d')
const css = getComputedStyle(document.documentElement)
const colour = (name) => css.getPropertyValue(`--${name}`).trim()

const query = new URLSearchParams(location.search)
if (WORLD_IDS.includes(query.get('to'))) form.to.value = query.get('to')
const asked = parseDay(query.get('leave'))
const from = asked === null ? readDate() : clampDay(asked)

const globes = {}
function globe(id) {
  globes[id] ??= new Promise((done) => {
    const img = new Image()
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = `/worlds/globe-${id}.webp`
  })
  return globes[id]
}

function listWindows() {
  const id = form.to.value
  $('windows').innerHTML = departures(id, from, 4)
    .map(
      (d, i) =>
        `<label class="pick"><input type="radio" name="leave" value="${isoDay(d)}"${i ? '' : ' checked'}><span>${formatDate(d)}</span></label>`
    )
    .join('')
}

function text(value, x, y, font, fill, stretch = 'normal') {
  g.font = font
  g.fontStretch = stretch
  g.fillStyle = fill
  g.fillText(value, x, y)
}

let turn = 0
async function draw() {
  const mine = ++turn
  const id = form.to.value
  const leave = parseDay(form.leave.value)
  const seats = Number(form.seats.value)
  const days = transferDays(id)
  const { name } = WORLDS[id]
  const passenger = form.name.value.trim()
  const fare = formatFare(FARES[id] * seats)
  const people = seats === 1 ? '1 passenger' : `${seats} passengers`

  $('summary').textContent =
    `${name}, leaving ${formatDate(leave)}, arriving ${formatDate(leave + days * DAY)}. ${people}, ${fare}.`
  canvas.setAttribute(
    'aria-label',
    `Boarding pass${passenger ? ` for ${passenger}` : ''}. ${$('summary').textContent}`
  )

  const [img] = await Promise.all([globe(id), document.fonts.ready])
  if (mine !== turn) return // a newer choice is already being drawn

  const { width: w, height: h } = canvas
  const bone = colour('bone')
  const muted = colour('muted')
  g.fillStyle = colour('panel')
  g.fillRect(0, 0, w, h)
  if (img) g.drawImage(img, w - 520, -190, 640, 640)
  g.fillStyle = colour(id)
  g.fillRect(0, 0, 16, h)

  text('Stellar Voyages', 72, 92, '650 34px Saira', bone)
  text(name, 64, 280, '650 190px Saira', bone, 'expanded')
  text(passenger || 'Open seat', 72, 370, '500 44px "Instrument Sans"', bone)

  g.strokeStyle = colour('line')
  g.lineWidth = 3
  g.setLineDash([4, 12])
  g.beginPath()
  g.moveTo(72, 460)
  g.lineTo(w - 72, 460)
  g.stroke()
  g.setLineDash([])

  const cells = [
    ['Leaves', formatDate(leave)],
    ['Arrives', formatDate(leave + days * DAY)],
    ['Flight', formatDuration(days)],
    [people, fare],
  ]
  cells.forEach(([label, value], i) => {
    const x = 72 + i * 325
    text(label, x, 540, '500 28px "Instrument Sans"', muted)
    text(value, x, 600, '650 48px Saira', i ? bone : colour('orange'), 'semi-condensed')
  })
  text(
    'Ship: Meridian. Fictional ticket, real launch window.',
    72,
    696,
    '400 26px "Instrument Sans"',
    muted
  )
}

form.addEventListener('submit', (e) => e.preventDefault())
form.addEventListener('input', (e) => {
  if (e.target.name === 'to') listWindows()
  draw()
})
$('save').addEventListener('click', async () => {
  await draw()
  canvas.toBlob((blob) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `stellar-voyages-${form.to.value}-${form.leave.value}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  })
})

listWindows()
draw()
