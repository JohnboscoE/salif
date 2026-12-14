// Every sentence a user reads lives here, so a Hausa file can sit beside it later.
import type { State } from './types.ts'

export const STATE_LABEL: Record<State, string> = {
  in_stock: 'In stock',
  low: 'Running low',
  out: 'Out of stock',
  not_stocked: 'Not normally stocked here',
}

// How the state reads after "Reported …" or "Last reported …".
export const STATE_PHRASE: Record<State, string> = {
  in_stock: 'in stock',
  low: 'running low',
  out: 'out of stock',
  not_stocked: 'as not normally stocked',
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const copy = {
  noReport: 'No report yet',
  today: 'today',
  yesterday: 'yesterday',
  daysAgo: (n: number) => `${n} days ago`,
  fresh: (label: string, when: string) => `${label} — reported by the clinic ${when}`,
  stale: (phrase: string, when: string) => `Reported ${phrase} ${when} — may have changed`,
  history: (phrase: string, date: string) => `Not confirmed recently. Last reported ${phrase} on ${date}`,
}

/** Messages the API returns with an error code. */
export const apiError = {
  unknown_facility: 'There is no clinic with that ID.',
  unknown_item: 'There is no medicine with that ID.',
  not_found: 'There is nothing at this address.',
  method_not_allowed: 'This address does not accept that kind of request.',
  too_large: 'The request is too large.',
  server_error: 'Something went wrong on the server. Try again in a minute.',
} as const
export type ApiErrorCode = keyof typeof apiError
