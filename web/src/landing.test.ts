import { readFileSync } from 'node:fs'
import { SCENE_COUNT, TIMELINE } from './landing.ts'

const landing = readFileSync('web/index.html', 'utf8')
const forwardScript = landing.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? ''

function forward(hash: string): string | null {
  let to: string | null = null
  new Function('location', forwardScript)({ hash, replace: (u: string) => { to = u } })
  return to
}

test('old links to app screens still open the app, now at /app/', () => {
  expect(forward('#/clinic/SN_1?item=oxytocin')).toBe('/app/#/clinic/SN_1?item=oxytocin')
  expect(forward('#/?item=oxytocin')).toBe('/app/#/?item=oxytocin')
  expect(forward('')).toBeNull()
  expect(forward('#stamps')).toBeNull()
})

test('the app itself lives at /app/ and the installed app opens there', () => {
  expect(readFileSync('web/app/index.html', 'utf8')).toContain('src="/src/main.tsx"')
  expect(JSON.parse(readFileSync('web/public/manifest.webmanifest', 'utf8')).start_url).toBe('/app/')
  expect(landing).toContain('href="/app/"')
})

test('the offline copy kept on the phone is the app, not the landing page', () => {
  const sw = readFileSync('web/public/sw.js', 'utf8')
  expect(sw).toContain("fetch('/app/'")
  expect(sw).toContain("cache.put('/app/'")
})

test('the animation plays every scene in order, each step for a positive time, under 40 seconds', () => {
  const scenes = [...new Set(TIMELINE.map(([s]) => s))]
  expect(scenes).toEqual(Array.from({ length: SCENE_COUNT }, (_, i) => i + 1))
  expect(TIMELINE.every(([, , ms]) => ms > 0)).toBe(true)
  expect(TIMELINE.reduce((t, [, , ms]) => t + ms, 0)).toBeLessThan(40_000)
})

test('the landing page says "reported", never claims a report is confirmed, and loads nothing from other sites', () => {
  const text = landing.replace(/Not confirmed recently/g, '')
  expect(text).not.toMatch(/confirmed|verified/i)
  expect(landing).not.toMatch(/<(script|link|img)[^>]+(src|href)="https?:/i)
  expect(readFileSync("web/src/landing.css", "utf8")).toContain("prefers-reduced-motion")
})
