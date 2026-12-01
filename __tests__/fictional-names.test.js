import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The site is fictional: no real companies, people or likenesses.
const BANNED =
  /spacex|nasa|endeavou?r|crew dragon|falcon|starship|blue origin|ansari|hurley|shuttleworth|glover|ubuntu|prodea|cape canaveral/i
const SKIP = new Set(['node_modules', '.git', 'dist', '.hq', 'docs'])
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    if (SKIP.has(f) || f === 'pnpm-lock.yaml') return []
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

describe('fictional names', () => {
  it('has no real company, person or photo filename', () => {
    const hits = walk('.')
      .filter((p) => /\.(html|js|json|css|md|svg)$|\.(png|webp)$/.test(p))
      .filter((p) => !p.endsWith('fictional-names.test.js'))
      .filter(
        (p) => BANNED.test(p) || (!/\.(png|webp)$/.test(p) && BANNED.test(readFileSync(p, 'utf8')))
      )
    expect(hits).toEqual([])
  })
})
