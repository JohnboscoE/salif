export type State = 'in_stock' | 'low' | 'out' | 'not_stocked'
export type Source = 'staff_reported' | 'phone_reported'
export type Freshness = 'fresh' | 'stale' | 'history' | 'none'

export interface Report {
  state: State
  reported_at: string
  source: Source
}

export interface StatusView {
  state: State | null
  freshness: Freshness
  reported_at: string | null
  source: Source | null
  text: string
}

export interface StatusEntry extends StatusView {
  facility_id: string
  item_id: string
}

export interface Facility {
  id: string
  name: string
  ward: string
  type: string
  lat: number
  lng: number
  location_approximate: boolean
}

export interface Item {
  id: string
  name: string
}
