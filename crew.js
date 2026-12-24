// Marks the current hour on the watch rota. Ship time is UTC.
const rota = document.getElementById('rota')

function update() {
  const now = new Date()
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60
  rota.style.setProperty('--now', hour / 24)
  document.getElementById('now').hidden = false
  for (const bar of rota.querySelectorAll('.watch')) {
    const on = hour >= Number(bar.dataset.from) && hour < Number(bar.dataset.to)
    bar.classList.toggle('on', on)
    if (on) {
      const text = `${bar.closest('.line').dataset.who.split(' ')[0]} is on watch`
      const title = document.getElementById('on-watch')
      if (title.textContent !== text) title.textContent = text
    }
  }
}
update()
setInterval(update, 30000)
