import type { StatusView } from '../../shared/types.ts'

/** What this phone just sent: the clinic, the medicines, and when (device clock, ms). */
export interface JustSent { facility: string; items: string[]; at: number }

const LANDS_FOR_MS = 2 * 60_000
const NEW_REPORT_MS = 10 * 60_000

/**
 * True when a stamp on screen is the report this phone just sent, so it may pulse once.
 * Times compared are always from the same clock: the report against the server's generated_at,
 * the send against the device.
 */
export function hasLanded(
  sent: JustSent | null, facility: string, item: string, view: StatusView | null | undefined,
  { generatedAt, deviceMs }: { generatedAt: string; deviceMs: number },
): boolean {
  if (!sent || !view?.reported_at || sent.facility !== facility || !sent.items.includes(item)) return false
  if (view.freshness !== 'fresh') return false
  const since = deviceMs - sent.at
  if (since < 0 || since > LANDS_FOR_MS) return false
  return Date.parse(generatedAt) - Date.parse(view.reported_at) < NEW_REPORT_MS
}
