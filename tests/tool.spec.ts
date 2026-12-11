import { describe, expect, it } from 'vitest'

import { formatDate, formatTimeData, generateSalt, toHex, validateEmail } from '@/index'

describe('tool', () => {
  it('generates salt with requested length', () => {
    expect(generateSalt(16)).toMatch(/^[0-9a-f]{16}$/)
    expect(generateSalt(7)).toMatch(/^[0-9a-f]{7}$/)
    expect(generateSalt(16)).not.toBe(generateSalt(16))
  })

  it('validates email', () => {
    expect(validateEmail('hello@furcw.com')).toEqual([true, ''])
    expect(validateEmail('')).toEqual([false, '请输入邮箱地址'])
    expect(validateEmail('not-an-email')[0]).toBe(false)
    expect(validateEmail(`${'a'.repeat(256)}@furcw.com`)[0]).toBe(false)
  })

  it('converts values to hex', () => {
    expect(toHex('FurCW')).toBe('4675724357')
    expect(toHex(new Uint8Array([0, 15, 255]))).toBe('000fff')
    expect(toHex(new Uint8Array([1, 2]).buffer)).toBe('0102')
  })

  it('formats dates', () => {
    const timestamp = new Date(2020, 0, 2, 12).getTime()
    expect(formatDate(timestamp)).toBe('2020-1-2')
    expect(formatTimeData(timestamp)).toBe('2020-1-2')
    expect(formatDate(timestamp, '/')).toBe('2020/1/2')
  })
})
