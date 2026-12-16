// What the app shows: the clinic list, the medicines and the latest reports, saved on the phone so it
// still works offline. Every status sentence is rebuilt from its report time whenever it is shown.
import raw from '../../server/data/facilities.json' with { type: 'json' }
import overrides from '../../server/data/overrides.json' with { type: 'json' }
import { builtInFacilities } from '../../shared/facilities.ts'
import { describeStatus } from '../../shared/freshness.ts'
import { ITEMS } from '../../shared/items.ts'
import type { Facility, Item, StatusEntry } from '../../shared/types.ts'

export interface Snapshot {
  generated_at: string
  facilities: Facility[]
  items: Item[]
  /** null: the reports could not be loaded (never the same as "No report yet"). */
  statuses: StatusEntry[] | null
  /** Set when the server runs on demo data (SALIF_DEMO=1); every screen then says so. */
  demo?: boolean
}
export interface Loaded { snapshot: Snapshot; offline: boolean; clockWrong: boolean }

const KEY = 'salif.snapshot'
const TIMEOUT_MS = 8_000
const CLOCK_SLACK_MS = 10 * 60_000

/** The later of the phone's clock and the server's: a phone set in the past must not make a report look newer. */
export function effectiveNow(deviceNow: Date, generatedAt: string): Date {
  const g = Date.parse(generatedAt)
  return Number.isNaN(g) || deviceNow.getTime() >= g ? deviceNow : new Date(g)
}

export function restate(s: Snapshot, deviceNow: Date): Snapshot {
  const now = effectiveNow(deviceNow, s.generated_at)
  return {
    ...s,
    statuses: s.statuses && s.statuses.map((e) => ({
      ...e,
      ...describeStatus(e.state && e.reported_at && e.source ? { state: e.state, reported_at: e.reported_at, source: e.source } : null, now),
    })),
  }
}

/**
 * The list built into the app. The demo build passes its test clinics instead, so the demo site never shows real ones;
 * the live build never includes them (App.tsx passes them only when VITE_SALIF_DEMO is 1 at build time).
 */
export const builtInSnapshot = (deviceNow: Date, demoFacilities?: Facility[]): Snapshot => ({
  generated_at: deviceNow.toISOString(),
  facilities: demoFacilities ?? builtInFacilities(raw, overrides.hide),
  items: ITEMS,
  statuses: null,
  ...(demoFacilities ? { demo: true } : {}),
})

/** Behind the server's time is always wrong. Ahead can only be told on a fresh load: a saved copy is meant to be older. */
const clockWrong = (deviceNow: Date, s: Snapshot, fresh = false) => {
  const gap = deviceNow.getTime() - Date.parse(s.generated_at)
  return gap < -CLOCK_SLACK_MS || (fresh && gap > CLOCK_SLACK_MS)
}

function valid(s: unknown): s is Snapshot {
  const x = s as Snapshot
  return !!x && typeof x.generated_at === 'string' && !Number.isNaN(Date.parse(x.generated_at)) &&
    Array.isArray(x.facilities) && Array.isArray(x.items) && (x.statuses === null || Array.isArray(x.statuses))
}

/** The copy saved on this phone, if there is a usable one. */
export function readSaved(store: Storage | null, deviceNow: Date): Loaded | null {
  try {
    const s: unknown = JSON.parse(store?.getItem(KEY) ?? 'null')
    if (valid(s)) return { snapshot: restate(s, deviceNow), offline: true, clockWrong: clockWrong(deviceNow, s) }
  } catch { /* corrupt or blocked storage: treat as nothing saved */ }
  return null
}

/**
 * What the app shows the moment it opens, before the first fetch: the saved copy, else the built-in list.
 * Not marked offline: that is only known once the fetch fails (loadSnapshot says so then).
 */
export function startingData(store: Storage | null, deviceNow: Date, demoFacilities?: Facility[]): Loaded {
  const saved = readSaved(store, deviceNow)
  return saved ? { ...saved, offline: false } : { snapshot: builtInSnapshot(deviceNow, demoFacilities), offline: false, clockWrong: false }
}

async function attempt(fetcher: typeof fetch, url: string): Promise<any> {
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { ctrl.abort(); reject(new Error('timeout')) }, TIMEOUT_MS)
  })
  try {
    const res = await Promise.race([fetcher(url, { signal: ctrl.signal, cache: 'no-store' }), timeout])
    if (!res.ok || !/json/i.test(res.headers.get('content-type') ?? '')) throw new Error(`bad reply ${res.status}`)
    return await Promise.race([res.json(), timeout])
  } finally {
    clearTimeout(timer)
  }
}

/** One try with an 8-second limit, then one retry. */
const getJson = (fetcher: typeof fetch, url: string) => attempt(fetcher, url).catch(() => attempt(fetcher, url))

/** Fresh data if the API answers; otherwise the saved copy; otherwise the clinic list built into the app. */
export async function loadSnapshot(fetcher: typeof fetch, store: Storage | null, deviceNow: Date, demoFacilities?: Facility[]): Promise<Loaded> {
  try {
    const [f, s] = await Promise.all([getJson(fetcher, '/api/facilities'), getJson(fetcher, '/api/status')])
    const snapshot: Snapshot = { generated_at: s?.generated_at, facilities: f?.facilities, items: f?.items, statuses: s?.statuses, ...(f?.demo === true ? { demo: true } : {}) }
    if (!valid(snapshot) || snapshot.statuses === null) throw new Error('unexpected reply')
    try { store?.setItem(KEY, JSON.stringify(snapshot)) } catch { /* full or blocked: still show it */ }
    return { snapshot: restate(snapshot, deviceNow), offline: false, clockWrong: clockWrong(deviceNow, snapshot, true) }
  } catch {
    return readSaved(store, deviceNow) ?? { snapshot: builtInSnapshot(deviceNow, demoFacilities), offline: true, clockWrong: false }
  }
}
