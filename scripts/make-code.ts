// Gives one clinic a new report code, replacing any old one. Prints it once; only its hash is stored.
// Usage: npx tsx scripts/make-code.ts <facility_id> [--remote --yes]
import { setCode } from '../server/codes.ts'
import { openTarget, positional } from './target.ts'

const id = positional()
if (!id) { console.error('Usage: npx tsx scripts/make-code.ts <facility_id> [--remote --yes]'); process.exit(1) }
const db = await openTarget()
try {
  const [f] = await db.query<{ name: string }>('select name from facility where id = $1', [id])
  if (!f) throw new Error(`${id} is not in the clinic list.`)
  const code = await setCode(db, id)
  console.log(`New code for ${f.name} (${id}): ${code}`)
  console.log('Give it to the clinic now. It cannot be shown again; run this again to replace it.')
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
} finally {
  await db.close()
}
