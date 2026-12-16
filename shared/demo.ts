import type { Facility } from './types.ts'

/** The demo site's code for Sample Clinic North. It exists only in the demo database, so it is safe to publish. */
export const DEMO_CODE = 'TEST-2345'

/** The demo site's two made-up clinics: in its database, and built into the demo build so real clinics never show there. */
export const DEMO_FACILITIES: Facility[] = [
  { id: 'DEMO_A', name: 'Sample Clinic North', ward: 'Sample ward', type: 'Clinic', lat: 10.46, lng: 7.64, location_approximate: false },
  { id: 'DEMO_B', name: 'Sample Clinic South', ward: 'Sample ward', type: 'Clinic', lat: 10.45, lng: 7.45, location_approximate: false },
]
