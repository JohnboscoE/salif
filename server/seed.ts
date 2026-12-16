import { readFileSync } from 'node:fs'
import { ITEMS } from '../shared/items.ts'
import type { Db } from './db.ts'
import facilities from './data/facilities.json' with { type: 'json' }
import defaultOverrides from './data/overrides.json' with { type: 'json' }

export interface Overrides { hide: { id: string; reason: string }[] }

const MATERNAL = new Set(['oxytocin', 'magnesium_sulphate', 'misoprostol', 'iron_folic_acid', 'tetanus_vaccine'])

export async function applySchema(db: Db): Promise<void> {
  await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
}

export async function upsertItems(db: Db): Promise<void> {
  for (const item of ITEMS) {
    await db.query(
      `insert into item (id, display_name, category) values ($1, $2, $3)
       on conflict (id) do update set display_name = excluded.display_name, category = excluded.category`,
      [item.id, item.name, MATERNAL.has(item.id) ? 'maternal' : 'general'])
  }
}

/** Schema, the 8 medicines, the GRID3 clinic list and the hide list. Safe to run repeatedly; never touches reports. */
export async function setupDb(db: Db, overrides: Overrides = defaultOverrides, opts: { allowHiddenReports?: boolean } = {}): Promise<{ hiddenWithReports: string[] }> {
  await applySchema(db)
  const known = new Set(facilities.map((f) => f.unique_id))
  const unknown = overrides.hide.filter((h) => !known.has(h.id)).map((h) => h.id)
  if (unknown.length) throw new Error(`overrides.json names clinics that are not in facilities.json: ${unknown.join(', ')}`)

  return db.tx(async (tx) => {
    await upsertItems(tx)
    for (const f of facilities) {
      await tx.query(
        `insert into facility (id, hfr_code, name, lga, state, ward, level, type, lat, lng, location_approximate, hidden, source, last_synced_at)
         values ($1, $2, $3, 'Chikun', 'Kaduna', $4, $5, $6, $7, $8, $9, false, 'grid3', now())
         on conflict (id) do update set hfr_code = excluded.hfr_code, name = excluded.name, ward = excluded.ward,
           level = excluded.level, type = excluded.type, lat = excluded.lat, lng = excluded.lng,
           location_approximate = excluded.location_approximate, hidden = false, last_synced_at = excluded.last_synced_at`,
        [f.unique_id, f.nhfr_facility_code || null, f.facility_name, f.ward_standard, f.facility_level, f.facility_type,
          f.latitude, f.longitude, Boolean(f.issues?.trim())])
    }
    const ids = overrides.hide.map((h) => h.id)
    if (ids.length) await tx.query('update facility set hidden = true where id = any($1)', [ids])
    const rows = await tx.query<{ facility_id: string }>(
      'select distinct facility_id from stock_report where facility_id = any($1) order by facility_id', [ids])
    const hiddenWithReports = rows.map((r) => r.facility_id)
    // Thrown inside the transaction, so nothing is applied.
    if (hiddenWithReports.length && !opts.allowHiddenReports)
      throw new Error(`These clinics would be hidden but have stock reports, which would no longer be shown: ${hiddenWithReports.join(', ')}. ` +
        'Nothing was changed. Move the reports to the clinic that stays, or run again with --allow-hidden-reports.')
    return { hiddenWithReports }
  })
}
