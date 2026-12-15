import { href, parseRoute } from './route.ts'

test('routes', () => {
  expect(parseRoute('')).toEqual({ name: 'find', item: 'oxytocin' })
  expect(parseRoute('#/?item=paracetamol')).toEqual({ name: 'find', item: 'paracetamol' })
  expect(parseRoute('#/?item=nonsense')).toEqual({ name: 'find', item: 'oxytocin' })
  expect(parseRoute('#/clinic/SN_53F204432A?item=ors_zinc')).toEqual({ name: 'clinic', id: 'SN_53F204432A', item: 'ors_zinc' })
  expect(parseRoute('#/about')).toEqual({ name: 'about' })
  expect(parseRoute('#/nowhere')).toEqual({ name: 'find', item: 'oxytocin' })
})

test('links round-trip', () => {
  expect(parseRoute(href.find('misoprostol'))).toEqual({ name: 'find', item: 'misoprostol' })
  expect(parseRoute(href.clinic('A B', 'amoxicillin'))).toEqual({ name: 'clinic', id: 'A B', item: 'amoxicillin' })
  expect(parseRoute(href.about)).toEqual({ name: 'about' })
})
