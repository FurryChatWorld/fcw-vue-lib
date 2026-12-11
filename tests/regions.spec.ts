import { describe, expect, it } from 'vitest'

import {
  findRegion,
  flattenRegions,
  getRegionLabel,
  getRegionPath,
  isProvince,
} from '@/index'

describe('regions', () => {
  it('finds region by code', () => {
    expect(findRegion('330100')?.label).toBe('杭州市')
    expect(findRegion('999999')).toBeUndefined()
  })

  it('returns province -> city path', () => {
    expect(getRegionPath('330100').map((item) => item.label)).toEqual(['浙江省', '杭州市'])
    expect(getRegionPath('110000').map((item) => item.label)).toEqual(['北京市'])
    expect(getRegionPath('999999')).toEqual([])
  })

  it('returns label and province flag', () => {
    expect(getRegionLabel('440300')).toBe('深圳市')
    expect(getRegionLabel('999999')).toBeUndefined()
    expect(isProvince('330000')).toBe(true)
    expect(isProvince('330100')).toBe(false)
  })

  it('flattens the whole tree', () => {
    const all = flattenRegions()
    expect(all.length).toBeGreaterThan(300)
    expect(all.some((item) => item.label === '杭州市')).toBe(true)
  })
})
