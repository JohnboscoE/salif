import { ITEMS } from '../../shared/items.ts'

// Hash routes, so the app works from any static host and offline:
// #/ find, #/clinic/:id, #/report/:id (?practice=1 for practice mode), #/about, #/ussd (simulator).
export type Route =
  | { name: 'find'; item: string }
  | { name: 'clinic'; id: string; item: string }
  | { name: 'report'; id: string; item: string; practice: boolean }
  | { name: 'about' }
  | { name: 'ussd' }

const DEFAULT_ITEM = ITEMS[0]!.id
const knownItem = (id: string | null) => (id && ITEMS.some((i) => i.id === id) ? id : DEFAULT_ITEM)

export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split('?')
  const params = new URLSearchParams(query)
  const item = knownItem(params.get('item'))
  if (path === '/about') return { name: 'about' }
  if (path === '/ussd') return { name: 'ussd' }
  const m = path.match(/^\/(clinic|report)\/(.+)$/)
  if (m?.[1] === 'clinic') return { name: 'clinic', id: decodeURIComponent(m[2]!), item }
  if (m?.[1] === 'report') return { name: 'report', id: decodeURIComponent(m[2]!), item, practice: params.get('practice') === '1' }
  return { name: 'find', item }
}

export const href = {
  find: (item: string) => `#/?item=${encodeURIComponent(item)}`,
  clinic: (id: string, item: string) => `#/clinic/${encodeURIComponent(id)}?item=${encodeURIComponent(item)}`,
  report: (id: string, item: string, practice: boolean) =>
    `#/report/${encodeURIComponent(id)}?item=${encodeURIComponent(item)}${practice ? '&practice=1' : ''}`,
  about: '#/about',
  ussd: '#/ussd',
}
