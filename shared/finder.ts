import { ui } from './copy.ts'
import { describeStatus } from './freshness.ts'
import type { Facility, StatusEntry, StatusView } from './types.ts'

export type Point = { lat: number; lng: number }
export interface Row { facility: Facility; status: StatusView | null; km: number | null }
export interface Group { title: string; rows: Row[] }

const NEARBY_KM = 60
const NO_REPORT = describeStatus(null, new Date(0))

/** Straight-line (great-circle) distance. */
export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const formatDistance = (km: number): string => (km < 1 ? ui.underKm : ui.aboutKm(Math.round(km)))

/** True when the nearest clinic is within 60 km. */
export const isNearby = (origin: Point, facilities: Facility[]): boolean =>
  facilities.some((f) => distanceKm(origin, f) <= NEARBY_KM)

const reportedInStock = (s: StatusView | null) =>
  !!s && (s.freshness === 'fresh' || s.freshness === 'stale') && (s.state === 'in_stock' || s.state === 'low')

/**
 * Clinics reported in stock in the past 7 days come first. Then, with a location, every other clinic by
 * distance; without one, one group per ward, A–Z. statuses null means the reports could not be loaded.
 */
export function groupFacilities(facilities: Facility[], statuses: StatusEntry[] | null, itemId: string, origin: Point | null): Group[] {
  const latest = new Map((statuses ?? []).filter((s) => s.item_id === itemId).map((s) => [s.facility_id, s]))
  const rows: Row[] = facilities.map((facility) => ({
    facility,
    status: statuses === null ? null : latest.get(facility.id) ?? NO_REPORT,
    km: origin ? distanceKm(origin, facility) : null,
  }))
  const byName = (a: Row, b: Row) => a.facility.name.localeCompare(b.facility.name)
  const order = origin ? (a: Row, b: Row) => a.km! - b.km! || byName(a, b) : byName

  const groups: Group[] = []
  const first = rows.filter((r) => reportedInStock(r.status)).sort(order)
  if (first.length) groups.push({ title: ui.groupInStock, rows: first })
  const rest = rows.filter((r) => !reportedInStock(r.status))
  if (origin) {
    if (rest.length) groups.push({ title: ui.groupOther, rows: rest.sort(order) })
  } else {
    const ward = (r: Row) => r.facility.ward || ui.wardUnknown
    const wards = [...new Set(rest.map(ward))].sort((a, b) => a.localeCompare(b))
    for (const w of wards) groups.push({ title: w, rows: rest.filter((r) => ward(r) === w).sort(byName) })
  }
  return groups
}
