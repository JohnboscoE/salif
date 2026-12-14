import { copy, MONTHS, STATE_LABEL, STATE_PHRASE } from './copy.ts'
import type { Freshness, Report, StatusView } from './types.ts'

const HOUR = 3_600_000
const FRESH_UNTIL = 48 * HOUR
const STALE_UNTIL = 7 * 24 * HOUR
// Nigeria (Africa/Lagos) is UTC+1 all year, with no daylight saving.
const LAGOS_OFFSET = 1 * HOUR

function lagos(d: Date) {
  const t = new Date(d.getTime() + LAGOS_OFFSET)
  return { day: Math.floor(t.getTime() / (24 * HOUR)), date: t.getUTCDate(), month: t.getUTCMonth(), year: t.getUTCFullYear() }
}

export function freshnessOf(age: number): Freshness {
  if (age < FRESH_UNTIL) return 'fresh'
  if (age <= STALE_UNTIL) return 'stale'
  return 'history'
}

export function describeStatus(report: Report | null, now: Date): StatusView {
  if (!report) return { state: null, freshness: 'none', reported_at: null, source: null, text: copy.noReport }

  const at = new Date(report.reported_at)
  const freshness = freshnessOf(now.getTime() - at.getTime())
  const then = lagos(at)
  const today = lagos(now)
  const days = Math.max(0, today.day - then.day)
  const when = days === 0 ? copy.today : days === 1 ? copy.yesterday : copy.daysAgo(days)

  let text: string
  if (freshness === 'fresh') text = copy.fresh(STATE_LABEL[report.state], when)
  else if (freshness === 'stale') text = copy.stale(STATE_PHRASE[report.state], when)
  else {
    const year = then.year === today.year ? '' : ` ${then.year}`
    text = copy.history(STATE_PHRASE[report.state], `${then.date} ${MONTHS[then.month]}${year}`)
  }
  return { state: report.state, freshness, reported_at: report.reported_at, source: report.source, text }
}
