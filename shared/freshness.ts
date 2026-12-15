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
  const days = ageInDays(report.reported_at, now)
  const when = days === 0 ? copy.today : days === 1 ? copy.yesterday : copy.daysAgo(days)

  let text: string
  if (freshness === 'fresh') text = copy.fresh(STATE_LABEL[report.state], when)
  else if (freshness === 'stale') text = copy.stale(STATE_PHRASE[report.state], when)
  else text = copy.history(STATE_PHRASE[report.state], shortDate(report.reported_at, now))
  return { state: report.state, freshness, reported_at: report.reported_at, source: report.source, text }
}

/** Whole Lagos calendar days between a report and now; never negative. */
export function ageInDays(reportedAt: string, now: Date): number {
  return Math.max(0, lagos(now).day - lagos(new Date(reportedAt)).day)
}

/** "3 Dec", or "3 Dec 2025" when the year is not the current one. */
export function shortDate(iso: string, now: Date): string {
  const d = lagos(new Date(iso))
  return `${d.date} ${MONTHS[d.month]}${d.year === lagos(now).year ? '' : ` ${d.year}`}`
}

/** "17 Dec, 11:05" in Lagos time. */
export function dateTime(iso: string): string {
  const t = new Date(new Date(iso).getTime() + LAGOS_OFFSET)
  const hh = String(t.getUTCHours()).padStart(2, '0'), mm = String(t.getUTCMinutes()).padStart(2, '0')
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}, ${hh}:${mm}`
}
