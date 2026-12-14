// Downloads the public primary health facilities in Chikun LGA from GRID3 NGA Health Facilities v4.0
// (free to reuse with attribution) and saves them to server/data/facilities.json.
import { writeFileSync } from 'node:fs'

const SERVICE = 'https://services3.arcgis.com/BU6Aadhn6tbBEdyk/arcgis/rest/services/GRID3_NGA_Health_Facilities_v4_0/FeatureServer/0/query'
const FIELDS = ['unique_id', 'nhfr_facility_code', 'facility_name', 'ward_standard', 'facility_type', 'facility_level', 'latitude', 'longitude', 'issues']
const EXPECTED = 65

const params = new URLSearchParams({
  where: "state_standard='Kaduna' AND lga_standard='Chikun' AND facility_level='Primary' AND facility_ownership='Public'",
  outFields: FIELDS.join(','),
  returnGeometry: 'false',
  resultRecordCount: '2000',
  f: 'json',
})

const res = await fetch(`${SERVICE}?${params}`)
if (!res.ok) throw new Error(`GRID3 returned HTTP ${res.status}`)
const body = (await res.json()) as { features?: { attributes: Record<string, unknown> }[]; error?: unknown }
if (!body.features) throw new Error(`GRID3 error: ${JSON.stringify(body.error)}`)

const rows = body.features
  .map((f) => Object.fromEntries(FIELDS.map((k) => [k, f.attributes[k] ?? null])))
  .sort((a, b) => String(a.unique_id).localeCompare(String(b.unique_id)))

if (rows.length !== EXPECTED) {
  console.error(`Expected ${EXPECTED} facilities but GRID3 returned ${rows.length}. Nothing saved.`)
  process.exit(1)
}

writeFileSync(new URL('../server/data/facilities.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n')
console.log(`Saved ${rows.length} facilities.`)
