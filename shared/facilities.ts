import type { Facility } from './types.ts'

/** A record as cached from GRID3 in server/data/facilities.json. */
export interface RawFacility {
  unique_id: string
  facility_name: string
  ward_standard: string
  facility_type: string
  latitude: number
  longitude: number
  issues?: string | null
}

/** The clinic list built into the app, so it works on a first visit with the API down. Same fields and order as the API. */
export function builtInFacilities(raw: RawFacility[], hide: string[]): Facility[] {
  const hidden = new Set(hide)
  return raw
    .filter((r) => !hidden.has(r.unique_id))
    .map((r) => ({
      id: r.unique_id, name: r.facility_name, ward: r.ward_standard ?? '', type: r.facility_type ?? '',
      lat: r.latitude, lng: r.longitude, location_approximate: Boolean(r.issues?.trim()),
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1))
}
