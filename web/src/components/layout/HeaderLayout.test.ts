import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const appStyles = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8')
const resultsStyles = readFileSync(resolve(process.cwd(), 'src/pages/results/ResultsPage.css'), 'utf8')

describe('shared catalog header dimensions', () => {
  it('uses the same desktop header height for Comprar, Servicios, and Materiales', () => {
    expect(appStyles).toMatch(/\.is-results-page\s+\.site-header,\s*\.is-directory-page\s+\.site-header\s*\{[^}]*min-height:\s*64px;/)
    expect(resultsStyles).not.toMatch(/(?:^|[}\n])\s*\.is-results-page\s+\.site-header\s*\{[^}]*min-height:/)
  })

  it('uses the same compact header dimensions on mobile and small tablets', () => {
    expect(appStyles).toMatch(/\.app-shell\.is-results-page\s+\.site-header,\s*\.app-shell\.is-directory-page\s+\.site-header\s*\{[^}]*min-height:\s*50px;[^}]*padding:\s*8px 16px;/)
  })
})
