import { boardRows } from './board-data.js'
import { destinations } from './data.json'

const W = 320
const PAD = 14
const DECADES = [5, 6, 7, 8, 9, 10]
const DECADE_LABEL = { 5: '100k', 6: '1M', 7: '10M', 8: '100M', 9: '1B', 10: '10B' }

// Real text stays in the DOM; the per-character spans are decoration for the flip.
function flaps(text, start = 0) {
  const chars = [...text]
    .map(
      (c, i) =>
        `<span class="flap" style="--i:${start + i}" aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`
    )
    .join('')
  return `<span class="sr-only">${text}</span><span class="flaps">${chars}</span>`
}

function renderBoard(rows) {
  const body = rows
    .map(
      (r, n) => `<tr class="row" data-dest="${r.key}">
        <td class="dest"><a class="row-link" href="${r.href}">${flaps(r.name, n * 2)}</a></td>
        <td>${flaps(r.distance, n * 2 + 4)}</td>
        <td>${flaps(r.travel, n * 2 + 6)}</td>
        <td class="col-delay">${flaps(r.delay, n * 2 + 8)}</td>
        <td class="row-go"><span class="sr-only">Open ${r.name}</span></td>
      </tr>`
    )
    .join('')
  return `<thead><tr><th scope="col">Destination</th><th scope="col">Distance</th>
    <th scope="col">Travel</th><th scope="col" class="col-delay">Signal delay</th>
    <th scope="col"><span class="sr-only">Open</span></th></tr></thead><tbody>${body}</tbody>`
}

function renderTrajectory(rows) {
  const x = (p) => PAD + p * (W - PAD * 2)
  const ticks = DECADES.map((e) => {
    const tx = x((e - 5) / 5)
    return `<g class="tj-tick"><line class="tj-axis" x1="${tx}" x2="${tx}" y1="150" y2="156"/>
      <text x="${tx}" y="170" text-anchor="middle">${DECADE_LABEL[e]}</text></g>`
  }).join('')
  // Each label sits at its own height so close distances (Mars, Europa) do not collide.
  const dots = rows
    .map((r, i) => {
      const cx = x(r.pos)
      const ly = 30 + i * 28
      const anchor = cx > W * 0.6 ? 'end' : 'start'
      const tx = anchor === 'end' ? cx - 8 : cx + 8
      return `<g class="tj-g tj-${r.key}">
        <line class="tj-leader" x1="${cx}" x2="${cx}" y1="${ly + 4}" y2="150"/>
        <circle class="tj-dot" cx="${cx}" cy="150" r="5"/>
        <text class="tj-name" x="${tx}" y="${ly}" text-anchor="${anchor}">${r.name}</text></g>`
    })
    .join('')
  return `<svg viewBox="0 0 ${W} 180" role="img" aria-label="Destinations on a log scale of distance from Earth, 100,000 km to 10 billion km">
    <line class="tj-axis" x1="${PAD}" x2="${W - PAD}" y1="150" y2="150"/>${ticks}${dots}
    <text class="tj-earth" x="${PAD}" y="136">EARTH</text></svg>`
}

function init() {
  const wrap = document.querySelector('.board-wrap')
  if (!wrap) return
  const rows = boardRows({ destinations })
  const board = wrap.querySelector('.board')
  board.innerHTML = renderBoard(rows)
  wrap.querySelector('.trajectory-svg').innerHTML = renderTrajectory(rows)
  board.classList.add('is-live')

  const set = (e) => {
    const row = e.target.closest('.row')
    if (row) wrap.dataset.active = row.dataset.dest
  }
  board.addEventListener('mouseover', set)
  board.addEventListener('focusin', set)
  board.addEventListener('mouseleave', () => delete wrap.dataset.active)
}

init()
