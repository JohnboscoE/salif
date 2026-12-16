import { ui } from '../../../shared/copy.ts'
import { distanceKm, formatDistance } from '../../../shared/finder.ts'
import { describeStatus } from '../../../shared/freshness.ts'
import { Status } from '../components/Status.tsx'
import type { Locate } from '../App.tsx'
import { MedIcon } from '../components/MedIcon.tsx'
import { hasLanded, type JustSent } from '../landed.ts'
import { href } from '../route.ts'
import type { Snapshot } from '../snapshot.ts'

interface Props { snapshot: Snapshot; id: string; item: string; now: Date; loading: boolean; locate: Locate; justSent: JustSent | null }

const NO_REPORT = describeStatus(null, new Date(0))

export function Clinic({ snapshot, id, item, now, loading, locate, justSent }: Props) {
  const back = <a className="back" href={href.find(item)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{ui.allClinics}</a>
  const f = snapshot.facilities.find((x) => x.id === id)
  // Not in the list yet: it may arrive with the reports (the demo's test clinics, or one added since this build).
  if (!f) return <header className="top">{back}<h1>{loading ? ui.loading : ui.unknownClinic}</h1></header>

  const km = locate.status === 'ok' ? distanceKm(locate.origin, f) : null
  const where = [f.ward, km !== null ? ui.inStraightLine(formatDistance(km)) : null, f.location_approximate ? ui.approximate : null].filter(Boolean).join('. ')
  const waiting = loading && snapshot.statuses === null

  return (
    <>
      <header className="top">
        {back}
        <h1>{f.name}</h1>
        {where && <p>{where}.</p>}
      </header>

      <div className="cols" aria-hidden="true"><span>{ui.medicine}</span><span>{ui.lastReport}</span></div>
      {waiting && <p className="note pad" role="status">{ui.loading}</p>}
      <ul className="rows">
        {snapshot.items.map((it) => {
          const view = snapshot.statuses === null ? null : snapshot.statuses.find((s) => s.facility_id === id && s.item_id === it.id) ?? NO_REPORT
          return (
            <li key={it.id} className="row" aria-current={it.id === item ? 'true' : undefined}>
              <span className="info with-tile"><MedIcon item={it.id} /><span className="name">{it.name}</span></span>
              {!waiting && <Status view={view} now={now} landed={hasLanded(justSent, id, it.id, view, { generatedAt: snapshot.generated_at, deviceMs: Date.now() })} />}
            </li>
          )
        })}
      </ul>
      <p className="small pad">{ui.ownReports}</p>
      <div className="staff">
        <p className="name">{ui.workHere}</p>
        <a className="button" href={href.report(f.id, item, false)}>{ui.updateStock}</a>
        <a className="quiet" href={href.report(f.id, item, true)}>{ui.tryIt}</a>
        <p className="small">{ui.tryItHint}</p>
      </div>
    </>
  )
}
