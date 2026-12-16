import { renderToStaticMarkup } from 'react-dom/server'
import { describeStatus } from '../../../shared/freshness.ts'
import { Status } from './Status.tsx'

const NOW = new Date('2026-12-18T09:00:00Z')
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const views = {
  fresh: describeStatus({ state: 'in_stock', reported_at: '2026-12-18T08:00:00Z', source: 'staff_reported' }, NOW),
  stale: describeStatus({ state: 'low', reported_at: '2026-12-14T08:00:00Z', source: 'phone_reported' }, NOW),
  history: describeStatus({ state: 'out', reported_at: '2026-12-01T08:00:00Z', source: 'phone_reported' }, NOW),
  none: describeStatus(null, NOW),
}

test('Status always renders its age text', () => {
  for (const [freshness, view] of Object.entries(views)) {
    expect(view.freshness).toBe(freshness)
    expect(text(renderToStaticMarkup(<Status view={view} now={NOW} />))).toContain(view.text)
  }
})

test('state is in words, not colour alone', () => {
  expect(text(renderToStaticMarkup(<Status view={views.fresh} now={NOW} />))).toContain('In stock')
  expect(text(renderToStaticMarkup(<Status view={views.history} now={NOW} />))).toContain('Not confirmed recently')
})

test('reports that could not be loaded never read as "No report yet"', () => {
  const html = text(renderToStaticMarkup(<Status view={null} now={NOW} />))
  expect(html).toContain("Couldn't load stock reports")
  expect(html).not.toContain('No report yet')
})

test('a stamp that has just landed is marked, so it can pulse once', () => {
  expect(renderToStaticMarkup(<Status view={views.fresh} now={NOW} landed />)).toContain('landed')
  expect(renderToStaticMarkup(<Status view={views.fresh} now={NOW} />)).not.toContain('landed')
})
