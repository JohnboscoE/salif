import { ui } from '../../../shared/copy.ts'
import { formatDistance, groupFacilities } from '../../../shared/finder.ts'
import { Status } from '../components/Status.tsx'
import type { Locate } from '../App.tsx'
import { href } from '../route.ts'
import type { Snapshot } from '../snapshot.ts'

interface Props { snapshot: Snapshot; item: string; now: Date; loading: boolean; locate: Locate; onLocate: () => void }

export function Find({ snapshot, item, now, loading, locate, onLocate }: Props) {
  const origin = locate.status === 'ok' ? locate.origin : null
  const groups = groupFacilities(snapshot.facilities, snapshot.statuses, item, origin)
  const medicine = snapshot.items.find((i) => i.id === item)?.name ?? item
  const noneInStock = snapshot.statuses !== null && groups[0]?.title !== ui.groupInStock
  const note = locate.status === 'failed' ? ui.locationFailed : locate.status === 'far' ? ui.locationFar : origin ? ui.straightLine : null

  return (
    <>
      <header className="top">
        <h1>{ui.findTitle}</h1>
        <p>{ui.findIntro}</p>
      </header>

      <section className="pick" aria-labelledby="pick-title">
        <h2 id="pick-title" className="label">{ui.chooseMedicine}</h2>
        <div className="meds">
          {snapshot.items.map((i) => (
            <a key={i.id} className="med" href={href.find(i.id)} aria-current={i.id === item ? 'true' : undefined}>{i.name}</a>
          ))}
        </div>
        <button type="button" className="locate" onClick={onLocate} disabled={locate.status === 'asking'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
          {locate.status === 'asking' ? ui.locating : ui.useLocation}
        </button>
        {note && <p className="note" role="status">{note}</p>}
      </section>

      {loading && snapshot.statuses === null && <p className="note pad" role="status">{ui.loading}</p>}
      {noneInStock && <p className="note pad">{ui.noneInStock(medicine)}</p>}

      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="group">{g.title}</h2>
          <ul className="rows">
            {g.rows.map((r) => (
              <li key={r.facility.id}>
                <a className="row" href={href.clinic(r.facility.id, item)}>
                  <span className="info">
                    <span className="name">{r.facility.name}</span>
                    <span className="sub">
                      {[r.facility.ward, r.km !== null ? formatDistance(r.km) : null, r.facility.location_approximate ? ui.approximate : null]
                        .filter(Boolean).join(', ')}
                    </span>
                  </span>
                  {!(loading && snapshot.statuses === null) && <Status view={r.status} now={now} />}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
