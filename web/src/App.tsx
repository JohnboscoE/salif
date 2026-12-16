import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ui } from '../../shared/copy.ts'
import { isNearby, type Point } from '../../shared/finder.ts'
import { dateTime } from '../../shared/freshness.ts'
import { watchClock } from './clock.ts'
import { parseRoute, href } from './route.ts'
import { About } from './screens/About.tsx'
import { Clinic } from './screens/Clinic.tsx'
import { Find } from './screens/Find.tsx'
import { ReportForm } from './screens/ReportForm.tsx'
import { Ussd } from './screens/Ussd.tsx'
import type { JustSent } from './landed.ts'
import { DEMO_FACILITIES } from '../../shared/demo.ts'
import { latestOnly } from './latest.ts'
import { effectiveNow, loadSnapshot, restate, startingData, type Loaded } from './snapshot.ts'

export type Locate = { status: 'idle' | 'asking' | 'failed' | 'far' } | { status: 'ok'; origin: Point }

const REFETCH_MS = 60_000
/** The test clinics, only in the demo site's build: VITE_SALIF_DEMO is fixed at build time, so the live build drops them. */
const DEMO_BUILD = import.meta.env.VITE_SALIF_DEMO === '1' ? DEMO_FACILITIES : undefined

function storage(): Storage | null {
  try { return window.localStorage } catch { return null }
}

export function App() {
  const store = useMemo(storage, [])
  const [deviceNow, setDeviceNow] = useState(() => new Date())
  const [justSent, setJustSent] = useState<JustSent | null>(null)
  const [data, setData] = useState<Loaded>(() => startingData(store, new Date(), DEMO_BUILD))
  const [loading, setLoading] = useState(true)
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const [locate, setLocate] = useState<Locate>({ status: 'idle' })
  const lastFetch = useRef(0)
  const newest = useRef(latestOnly())

  const refresh = useCallback(() => {
    lastFetch.current = Date.now()
    setLoading(true)
    const isNewest = newest.current()
    loadSnapshot(fetch, store, new Date(), DEMO_BUILD).then((r) => {
      if (!isNewest()) return
      setData(r); setLoading(false); setDeviceNow(new Date())
    })
  }, [store])

  useEffect(refresh, [refresh])
  useEffect(() => watchClock({ win: window, doc: document }, (resumed) => {
    setDeviceNow(new Date())
    if (resumed && Date.now() - lastFetch.current > REFETCH_MS) refresh()
  }), [refresh])
  useEffect(() => {
    const onHash = () => { setRoute(parseRoute(location.hash)); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const snapshot = restate(data.snapshot, deviceNow)
  const now = effectiveNow(deviceNow, snapshot.generated_at)

  const onLocate = () => {
    if (!navigator.geolocation) return setLocate({ status: 'failed' })
    setLocate({ status: 'asking' })
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const origin = { lat: p.coords.latitude, lng: p.coords.longitude }
        setLocate(isNearby(origin, snapshot.facilities) ? { status: 'ok', origin } : { status: 'far' })
      },
      () => setLocate({ status: 'failed' }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 10 * 60_000 },
    )
  }

  const item = route.name === 'about' || route.name === 'ussd' ? 'oxytocin' : route.item
  const demo = snapshot.demo === true
  const failedWithNothing = !loading && snapshot.statuses === null

  return (
    <main>
      {demo && <p className="banner demo" role="note">{ui.demoBanner}</p>}
      {data.offline && snapshot.statuses !== null && <p className="banner" role="status">{ui.offline(dateTime(snapshot.generated_at))}</p>}
      {data.clockWrong && <p className="banner" role="status">{ui.clockWrong}</p>}
      {failedWithNothing && (
        <div className="error" role="alert">
          <p className="error-title">{ui.couldntLoad}</p>
          <button type="button" onClick={refresh}>{ui.tryAgain}</button>
        </div>
      )}

      {route.name === 'find' && <Find snapshot={snapshot} item={route.item} now={now} loading={loading} locate={locate} onLocate={onLocate} />}
      {route.name === 'clinic' && <Clinic snapshot={snapshot} id={route.id} item={route.item} now={now} loading={loading} locate={locate} justSent={justSent} />}
      {route.name === 'report' && <ReportForm key={`${route.id}-${route.practice}`} snapshot={snapshot} id={route.id} item={route.item} practice={route.practice} loading={loading} onSent={(items) => { setJustSent({ facility: route.id, items, at: Date.now() }); refresh() }} />}
      {route.name === 'about' && <About item={item} />}
      {route.name === 'ussd' && <Ussd />}

      {route.name !== 'about' && route.name !== 'report' && route.name !== 'ussd' && <footer className="pad"><a href={href.about}>{ui.aboutLink}</a></footer>}
    </main>
  )
}
