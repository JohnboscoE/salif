import { describeStatus } from '../shared/freshness.ts'
import type { Facility, Item, Report, StatusEntry } from '../shared/types.ts'
import type { Db } from './db.ts'
import { ITEMS } from '../shared/items.ts'

const ITEM_ORDER = ITEMS.map((i) => i.id)

export class NotFound extends Error {
  constructor(public code: 'unknown_facility' | 'unknown_item') { super(code) }
}

export async function listFacilities(db: Db): Promise<Facility[]> {
  return db.query<Facility>(
    `select id, name, coalesce(ward, '') as ward, coalesce(type, '') as type, lat, lng, location_approximate
     from facility where not hidden order by name, id`)
}

export async function listItems(db: Db): Promise<Item[]> {
  // The 8 medicines are inserted in display order; keep that order.
  return db.query<Item>(`select id, display_name as name from item order by array_position($1::text[], id), id`, [ITEM_ORDER])
}

interface Row extends Report { facility_id: string; item_id: string }

/**
 * The latest report for each clinic and medicine. With a clinic, every medicine is returned,
 * including those with no report. Without one, pairs with no report are left out.
 */
export async function getStatuses(db: Db, q: { facility?: string; item?: string }, now: Date): Promise<StatusEntry[]> {
  if (q.facility) {
    const [f] = await db.query(`select 1 from facility where id = $1 and not hidden`, [q.facility])
    if (!f) throw new NotFound('unknown_facility')
  }
  if (q.item) {
    const [i] = await db.query(`select 1 from item where id = $1`, [q.item])
    if (!i) throw new NotFound('unknown_item')
  }
  const rows = await db.query<Row & { reported_at: Date | string }>(
    `select distinct on (r.facility_id, r.item_id) r.facility_id, r.item_id, r.state, r.reported_at, r.source
     from stock_report r join facility f on f.id = r.facility_id
     where not f.hidden and ($1::text is null or r.facility_id = $1) and ($2::text is null or r.item_id = $2)
     order by r.facility_id, r.item_id, r.reported_at desc, r.id desc`,
    [q.facility ?? null, q.item ?? null])

  const entry = (facility_id: string, item_id: string, r: Row | undefined): StatusEntry => ({
    facility_id, item_id,
    ...describeStatus(r ? { state: r.state, source: r.source, reported_at: new Date(r.reported_at).toISOString() } : null, now),
  })

  if (!q.facility) return rows.map((r) => entry(r.facility_id, r.item_id, r))
  const byItem = new Map(rows.map((r) => [r.item_id, r]))
  const items = q.item ? [q.item] : ITEM_ORDER
  return items.map((id) => entry(q.facility!, id, byItem.get(id)))
}
