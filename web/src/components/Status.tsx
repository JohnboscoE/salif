import { copy, STATE_LABEL, ui } from '../../../shared/copy.ts'
import { ageInDays, shortDate } from '../../../shared/freshness.ts'
import type { StatusView } from '../../../shared/types.ts'

/**
 * A report as a stamp on the clinic's stock card, the 7-day age bar, and the full sentence.
 * Rendered as three siblings so the row's grid can place them. view null = reports could not be loaded.
 */
export function Status({ view, now }: { view: StatusView | null; now: Date }) {
  if (!view) return <span className="stamp stamp-error">{ui.couldntLoad}</span>

  const kind = view.freshness
  const label = kind === 'history' ? ui.notConfirmed : kind === 'none' ? copy.noReport : STATE_LABEL[view.state!]
  const tone = view.state === 'low' ? 'low' : view.state === 'out' ? 'out' : 'ink'
  const days = view.reported_at && (kind === 'fresh' || kind === 'stale') ? ageInDays(view.reported_at, now) : null

  return (
    <>
      <span className={`stamp stamp-${kind} tone-${tone}`}>
        <b>{label}</b>
        {view.reported_at && <span className="stamp-date">{shortDate(view.reported_at, now)}</span>}
      </span>
      <span className="bar" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => <i key={i} className={days !== null && i <= days ? `on-${kind}` : undefined} />)}
      </span>
      {view.text !== label && <span className="says">{view.text}</span>}
    </>
  )
}
