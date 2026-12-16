import { ui } from './copy.ts'
import { DEMO_CODE, DEMO_FACILITIES } from './demo.ts'

test('the demo clinics have made-up names that say so, in a made-up ward', () => {
  expect(DEMO_FACILITIES.map((f) => f.name)).toEqual(['Sample Clinic North', 'Sample Clinic South'])
  expect(DEMO_FACILITIES.every((f) => f.ward === 'Sample ward')).toBe(true)
})

test('the demo code hint names the clinic the code belongs to', () => {
  expect(ui.demoCode(DEMO_CODE)).toBe('Demo site: the code for Sample Clinic North is TEST-2345.')
})

test('the demo banner calls them sample clinics, as their names do', () => {
  expect(ui.demoBanner).toBe('Demo data. Sample clinics and made-up reports.')
})
