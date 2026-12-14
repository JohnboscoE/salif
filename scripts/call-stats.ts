// Honest numbers for the write-up, counted by clinic, not by call. Reads only the log.
import { ITEMS } from '../shared/items.ts'
import { callStats } from '../server/calls.ts'
import { readCallLog } from './calls-file.ts'

const s = callStats(readCallLog())
console.log(`attempted ${s.attempted}, answered ${s.answered}, publishable ${s.publishable} (clinics)`)
for (const { id, name } of ITEMS) {
  const o = s.out[id]!
  if (o.asked) console.log(`${name}: reported out at ${o.out} of ${o.asked} clinics asked`)
}
