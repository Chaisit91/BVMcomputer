import { test, expect } from '@playwright/test'
import { originFromPath, pickOrigin } from '../../src/lib/orderOrigin'

test('each storefront page maps to its origin', () => {
  expect(originFromPath('/build')).toBe('build')
  expect(originFromPath('/upgrade-pc/select')).toBe('upgrade')
  expect(originFromPath('/category/cpu')).toBe('category')
  expect(originFromPath('/deals')).toBe('category')
  expect(originFromPath('/product/cpu/abc')).toBe('product')
  expect(originFromPath('/search')).toBe('search')
  expect(originFromPath('/')).toBe('home')
  expect(originFromPath('/help')).toBe('other')
})

test('a mixed cart reports the PC builder, then the upgrade page, before anything else', () => {
  expect(pickOrigin([{ origin: 'category' }, { origin: 'upgrade' }, { origin: 'build' }])).toBe('build')
  expect(pickOrigin([{ origin: 'category' }, { origin: 'upgrade' }])).toBe('upgrade')
  expect(pickOrigin([{ origin: 'search' }, { origin: 'home' }])).toBe('search')
  expect(pickOrigin([{}])).toBeUndefined()
})
