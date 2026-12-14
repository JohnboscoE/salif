// Test-only helpers. Fake clinics live here and never reach a seeded database.
import { inMemoryDb, type Db } from './db.ts'
import { applySchema, upsertItems } from './seed.ts'

/** In-memory and empty. */
export const memoryDb = (): Promise<Db> => inMemoryDb()

/** In-memory with the schema, the 8 medicines and two fake clinics, T1 and T2. */
export async function testDb(): Promise<Db> {
  const db = await memoryDb()
  await applySchema(db)
  await upsertItems(db)
  await db.query(
    `insert into facility (id, name, lga, state, ward, type, lat, lng, source) values
     ('T1', 'Test Clinic A', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.46, 7.64, 'manual'),
     ('T2', 'Test Clinic B', 'Chikun', 'Kaduna', 'Test Ward', 'Clinic', 10.45, 7.45, 'manual')`)
  return db
}
