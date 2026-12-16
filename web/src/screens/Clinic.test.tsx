import { renderToStaticMarkup } from 'react-dom/server'
import { builtInSnapshot } from '../snapshot.ts'
import { Clinic } from './Clinic.tsx'

const NOW = new Date('2026-12-18T09:00:00Z')
const page = (loading: boolean) => renderToStaticMarkup(
  <Clinic snapshot={builtInSnapshot(NOW)} id="DEMO_A" item="oxytocin" now={NOW} loading={loading} locate={{ status: 'idle' }} justSent={null} />)

test('a clinic not in the built-in list waits for the reports instead of saying it does not exist', () => {
  expect(page(true)).toContain('Loading stock reports')
  expect(page(true)).not.toContain('There is no clinic')
})

test('once loading has finished, an unknown clinic is reported as unknown', () => {
  expect(page(false)).toContain('There is no clinic with that ID.')
})
