import { renderToStaticMarkup } from 'react-dom/server'
import { DEMO_CODE } from '../../../shared/demo.ts'
import { ITEMS } from '../../../shared/items.ts'
import type { Snapshot } from '../snapshot.ts'
import { ReportForm } from './ReportForm.tsx'

const snap = (demo: boolean): Snapshot => ({
  generated_at: '2026-12-18T09:00:00Z', items: ITEMS, statuses: [], demo,
  facilities: [{ id: 'DEMO_A', name: 'Sample Clinic North', ward: 'Sample ward', type: 'Clinic', lat: 10.46, lng: 7.64, location_approximate: false }],
} as Snapshot)
const form = (demo: boolean) => renderToStaticMarkup(<ReportForm snapshot={snap(demo)} id="DEMO_A" item="oxytocin" practice={false} onSent={() => {}} />)

test('the demo site shows its demo code on the report form', () => {
  expect(form(true)).toContain(DEMO_CODE)
})

test('the live site never shows the demo code', () => {
  expect(form(false)).not.toContain(DEMO_CODE)
})
