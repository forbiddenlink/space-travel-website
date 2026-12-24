import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderShell } from '../shell.js'

const root = join(import.meta.dirname, '..')
const pages = readdirSync(root).filter((f) => f.endsWith('.html'))

describe('one source per file', () => {
  // Vite serves public/ over the root, so a second copy there silently wins.
  it('has no file in both the root and public/', () => {
    const inPublic = new Set(readdirSync(join(root, 'public')))
    const twice = readdirSync(root, { withFileTypes: true }).filter(
      (f) => f.isFile() && !f.name.startsWith('.') && inPublic.has(f.name)
    )
    expect(twice.map((f) => f.name)).toEqual([])
  })
})

describe('links and pictures', () => {
  const html = Object.fromEntries(
    pages.map((p) => [p, renderShell(readFileSync(join(root, p), 'utf8'))])
  )
  const idsOf = (p) => new Set([...html[p].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))

  it.each(pages)('%s points only at things that exist', (page) => {
    const broken = []
    for (const [, raw] of html[page].matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
      for (const part of raw.split(', ')) {
        const url = part.split(' ')[0]
        if (/^(https?:|mailto:)/.test(url)) continue
        const [path, id] = url.replace(/\?[^#]*/, '').split('#')
        const target = path === '' ? page : path === '/' ? 'index.html' : `${path.slice(1)}.html`
        if (html[target]) {
          if (id && !idsOf(target).has(id)) broken.push(url)
        } else if (!['', 'public'].some((dir) => existsSync(join(root, dir, path)))) {
          broken.push(url)
        }
      }
    }
    expect(broken).toEqual([])
  })
})
