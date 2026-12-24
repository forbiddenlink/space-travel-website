import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { renderShell } from './shell.js'

// Fills in the shared head, header, footer and static timetable (see shell.js).
const shell = () => ({
  name: 'page-shell',
  transformIndexHtml: { order: 'pre', handler: (html) => renderShell(html) },
})

// Serve /crew as crew.html in dev and preview, the way cleanUrls does in production.
const cleanUrls = () => {
  const use = (server) => {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = req.url.split('?')
      if (pages.includes(`${path.slice(1)}.html`))
        req.url = `${path}.html${query ? `?${query}` : ''}`
      next()
    })
  }
  return { name: 'clean-urls', configureServer: use, configurePreviewServer: use }
}

// Every root HTML file is a page.
const pages = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.html'))

export default defineConfig({
  build: {
    modulePreload: {
      // The 3D viewer on the ship page waits for a visitor interaction, so preloading its
      // chunks only competes with the main image.
      resolveDependencies: (_url, deps, { hostId, hostType }) =>
        hostType === 'html' && hostId.endsWith('technology.html') ? [] : deps,
    },
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((f) => [f.replace('.html', ''), resolve(import.meta.dirname, f)])
      ),
    },
  },
  plugins: [shell(), cleanUrls()],
})
