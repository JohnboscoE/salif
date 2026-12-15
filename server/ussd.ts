// USSD menu for phones without data: medicine → ward → clinic → the latest report.
// Africa's Talking sends every answer so far as `text`, joined by '*'; each reply starts 'CON' (more to come) or 'END'.
import { ussdText } from '../shared/copy.ts'
import { ITEMS } from '../shared/items.ts'
import type { Db } from './db.ts'
import { getStatuses } from './status.ts'

const MAX = 182

/** "Kakau Primary Health Care Center" → "Kakau PHC". */
export const shortName = (name: string) =>
  name.replace(/\bPrimary Health (Care Cent(re|er)|Cent(re|er)|Care)\b/gi, 'PHC').replace(/\s+/g, ' ').trim()

/** Short names, except where two clinics in one menu would then look the same: those keep their full names. */
function labelsFor(names: string[]): string[] {
  const short = names.map(shortName)
  return short.map((s, i) => (short.indexOf(s) !== short.lastIndexOf(s) ? names[i]! : s))
}

/** Splits options into pages of at most 182 characters, keeping room for "0 More" when more follow. Numbers run on across pages. */
function pages(head: string, labels: string[]): { text: string; numbers: number[] }[] {
  const out: { text: string; numbers: number[] }[] = []
  let i = 0
  while (i < labels.length) {
    let text = `CON ${head}`
    const numbers: number[] = []
    while (i < labels.length) {
      const line = `\n${i + 1} ${labels[i]}`
      const moreAfter = i + 1 < labels.length ? `\n${ussdText.more}` : ''
      if (numbers.length && (text + line + moreAfter).length > MAX) break
      text += line
      numbers.push(i + 1)
      i++
    }
    if (i < labels.length) text += `\n${ussdText.more}`
    out.push({ text, numbers })
  }
  return out
}

interface Menu { head: string; labels: string[] }

export async function ussdReply(db: Db, text: string, now: Date): Promise<string> {
  const inputs = text === '' ? [] : text.split('*').map((s) => s.trim())
  const facilities = await db.query<{ id: string; name: string; ward: string | null }>(
    'select id, name, ward from facility where not hidden order by name, id')
  const wards = [...new Set(facilities.map((f) => f.ward || ussdText.wardUnknown))].sort((a, b) => a.localeCompare(b))

  const menus: ((picked: number[]) => Menu)[] = [
    () => ({ head: ussdText.whichMedicine, labels: ITEMS.map((i) => i.name) }),
    () => ({ head: ussdText.whichWard, labels: wards }),
    (p) => ({ head: ussdText.whichClinic, labels: labelsFor(clinicsIn(wards[p[1]!]!).map((f) => f.name)) }),
  ]
  const clinicsIn = (ward: string) => facilities.filter((f) => (f.ward || ussdText.wardUnknown) === ward)

  const picked: number[] = []
  let page = 0
  for (const input of inputs) {
    const menu = menus[picked.length]!(picked)
    const ps = pages(menu.head, menu.labels)
    if (input === '0') { page = (page + 1) % ps.length; continue }
    const n = /^\d+$/.test(input) ? Number(input) : NaN
    if (!ps[page]!.numbers.includes(n)) return `END ${ussdText.notOnList}`
    picked.push(n - 1)
    page = 0
    if (picked.length === menus.length) break
  }

  if (picked.length < menus.length) {
    const menu = menus[picked.length]!(picked)
    return pages(menu.head, menu.labels)[page]!.text
  }

  const item = ITEMS[picked[0]!]!
  const inWard = clinicsIn(wards[picked[1]!]!)
  const clinic = inWard[picked[2]!]!
  const label = labelsFor(inWard.map((f) => f.name))[picked[2]!]!
  const [status] = await getStatuses(db, { facility: clinic.id, item: item.id }, now)
  return `END ${label}\n${item.name}: ${status!.text}`
}
