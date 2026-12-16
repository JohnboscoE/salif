import { renderToStaticMarkup } from 'react-dom/server'
import { ITEMS } from '../../../shared/items.ts'
import { MED_ICON, MedIcon } from './MedIcon.tsx'

test('every medicine has its own form icon, hidden from screen readers', () => {
  for (const it of ITEMS) expect(MED_ICON[it.id], it.id).toBeDefined()
  const html = renderToStaticMarkup(<MedIcon item="oxytocin" />)
  expect(html).toContain('aria-hidden="true"')
  expect(html).toContain('med-tile')
})
