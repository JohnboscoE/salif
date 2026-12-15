import { ITEMS } from '../../shared/items.ts'

// Hash routes, so the app works from any static host and offline: #/ find, #/clinic/:id, #/about.
export type Route = { name: 'find'; item: string } | { name: 'clinic'; id: string; item: string } | { name: 'about' }

const DEFAULT_ITEM = ITEMS[0]!.id
const knownItem = (id: string | null) => (id && ITEMS.some((i) => i.id === id) ? id : DEFAULT_ITEM)

export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split('?')
  const item = knownItem(new URLSearchParams(query).get('item'))
  if (path === '/about') return { name: 'about' }
  const clinic = path.match(/^\/clinic\/(.+)$/)
  if (clinic) return { name: 'clinic', id: decodeURIComponent(clinic[1]!), item }
  return { name: 'find', item }
}

export const href = {
  find: (item: string) => `#/?item=${encodeURIComponent(item)}`,
  clinic: (id: string, item: string) => `#/clinic/${encodeURIComponent(id)}?item=${encodeURIComponent(item)}`,
  about: '#/about',
}
