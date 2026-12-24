import { clampDay, RANGE_DAYS, readDate, withDate, writeDate } from './page-date.js'
import {
  board,
  DAY,
  formatDate,
  formatSignal,
  isoDay,
  parseDay,
  signalSeconds,
  today,
  WORLDS,
} from './timetable.js'
import { mapState, nextWindow, rowCells, worldHref } from './views.js'

const $ = (id) => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const body = $('rows')
const input = $('on')
const scrub = $('scrub')

let date = readDate()
let focus = null // world picked on the board, or null to follow the next window

// Board -----------------------------------------------------------------------------------
function updateBoard(animate) {
  const rows = [...body.children]
  const before = new Map(rows.map((tr) => [tr, tr.offsetTop]))
  for (const trip of board(date)) {
    const tr = rows.find((r) => r.dataset.world === trip.id)
    tr.querySelector('a').href = withDate(worldHref(trip.id), date)
    for (const [key, text] of Object.entries(rowCells(trip))) {
      const span = tr.querySelector(`[data-cell="${key}"] span`)
      if (span.textContent === text) continue
      span.textContent = text
      if (animate) {
        span.classList.remove('flap')
        void span.offsetWidth
        span.classList.add('flap')
      }
    }
  }
  const order = board(date).map((trip) => rows.find((r) => r.dataset.world === trip.id))
  if (order.some((tr, i) => body.children[i] !== tr)) {
    const active = document.activeElement
    body.append(...order)
    if (body.contains(active)) active.focus()
    if (!calm.matches) {
      for (const tr of order) {
        const shift = before.get(tr) - tr.offsetTop
        if (shift)
          tr.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], {
            duration: 420,
            easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
          })
      }
    }
  }
}

// Map -------------------------------------------------------------------------------------
const map = document.querySelector('.map')
function updateMap() {
  const id = focus ?? nextWindow(date).id
  const { bodies, path, arrive } = mapState(date, id)
  for (const [name, at] of Object.entries(bodies)) {
    map
      .querySelector(`[data-body="${name}"]`)
      .setAttribute('transform', `translate(${at.join(' ')})`)
  }
  map.querySelector('.flight').setAttribute('d', path)
  const ring = map.querySelector('[data-arrive]')
  ring.toggleAttribute('hidden', !arrive)
  if (arrive) ring.setAttribute('transform', `translate(${arrive.join(' ')})`)
}

// The full-screen world -------------------------------------------------------------------
function updateNext() {
  const trip = nextWindow(date)
  const scene = $('next')
  $('next-line').textContent =
    `Leave on ${formatDate(trip.departs)} and arrive on ${formatDate(trip.arrives)}.`
  $('next-ticket').href = `/ticket?to=${trip.id}&leave=${isoDay(trip.departs)}`
  $('next-link').href = withDate(worldHref(trip.id), date)
  if (scene.dataset.world === trip.id) return
  const old = scene.dataset.world
  scene.dataset.world = trip.id
  $('next-name').textContent = trip.name
  for (const el of scene.querySelectorAll('source, img')) {
    for (const name of ['srcset', 'src']) {
      const value = el.getAttribute(name)
      if (value) el.setAttribute(name, value.replaceAll(`-${old}-`, `-${trip.id}-`))
    }
  }
}

function setDate(t, { animate = false, commit = true } = {}) {
  date = clampDay(t)
  input.value = isoDay(date)
  scrub.value = String((date - today()) / DAY)
  scrub.setAttribute('aria-valuetext', formatDate(date))
  $('reset').disabled = date === today()
  updateBoard(animate && !calm.matches)
  updateMap()
  if (!commit) return
  updateNext()
  writeDate(date)
}

input.min = isoDay(today())
input.max = isoDay(today() + RANGE_DAYS * DAY)
$('from').textContent = new Date(today()).getUTCFullYear()
$('to').textContent = new Date(today() + RANGE_DAYS * DAY).getUTCFullYear()

const announce = () => {
  const first = nextWindow(date)
  $('board-status').textContent =
    `${formatDate(date)}. Next window: ${first.name}, ${formatDate(first.departs)}.`
}
scrub.addEventListener('input', () =>
  setDate(today() + Number(scrub.value) * DAY, { animate: true, commit: false })
)
scrub.addEventListener('change', () => {
  setDate(today() + Number(scrub.value) * DAY)
  announce()
})
input.addEventListener('change', () => {
  const t = parseDay(input.value)
  setDate(t ?? date, { animate: true })
  announce()
})
$('reset').addEventListener('click', () => {
  setDate(today(), { animate: true })
  announce()
})
$('date-control').addEventListener('submit', (e) => e.preventDefault())

for (const tr of body.children) {
  const on = () => {
    focus = tr.dataset.world
    updateMap()
  }
  const off = () => {
    focus = null
    updateMap()
  }
  tr.addEventListener('pointerenter', on)
  tr.addEventListener('pointerleave', off)
  tr.addEventListener('focusin', on)
  tr.addEventListener('focusout', off)
}
setDate(date)

// Say hello -------------------------------------------------------------------------------
const form = $('hello')
const line = $('hello-line')
const dot = document.querySelector('.wire i')
let timer = 0
const clock = (t) =>
  new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })

function stop() {
  clearInterval(timer)
  dot.style.setProperty('--at', 0)
}
form.addEventListener('change', () => {
  stop()
  $('wire-end').src = `/worlds/globe-${form.to.value}-144.webp`
  line.textContent = `One way takes ${formatSignal(signalSeconds(form.to.value, Date.now()))} right now.`
})
form.addEventListener('submit', (e) => {
  e.preventDefault()
  stop()
  const { name } = WORLDS[form.to.value]
  const oneWay = signalSeconds(form.to.value, Date.now()) * 1000
  const sent = Date.now()
  line.textContent = `Sent. It reaches ${name} at ${clock(sent + oneWay)}. Keep this page open and the reply is here at ${clock(sent + 2 * oneWay)}.`
  let arrived = false
  timer = setInterval(() => {
    const legs = (Date.now() - sent) / oneWay
    dot.style.setProperty('--at', legs < 1 ? legs : Math.max(0, 2 - legs))
    if (legs >= 1 && !arrived) {
      arrived = true
      line.textContent = `${name} has your hello. The reply is on its way, due at ${clock(sent + 2 * oneWay)}.`
    }
    if (legs >= 2) {
      stop()
      line.textContent = `"Hello, Earth." That took ${formatSignal((2 * oneWay) / 1000)} there and back.`
    }
  }, 40)
})
