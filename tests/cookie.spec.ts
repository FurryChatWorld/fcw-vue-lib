import { describe, expect, it } from 'vitest'

import { createCookieStore, deleteCookie, getCookie, setCookie } from '@/index'

describe('cookie store', () => {
  it('reads / writes / deletes with prefix', () => {
    const cookies = createCookieStore({ prefix: 'furcw' })

    cookies.set('access_token', 'token-1')
    expect(document.cookie).toContain('furcw_access_token=token-1')
    expect(cookies.get('access_token')).toBe('token-1')

    cookies.delete('access_token')
    expect(cookies.get('access_token')).toBeNull()
  })

  it('does not mix prefixed names', () => {
    const prefixed = createCookieStore({ prefix: 'app' })
    const plain = createCookieStore()

    prefixed.set('token', 'prefixed')
    plain.set('token', 'plain')

    expect(prefixed.get('token')).toBe('prefixed')
    expect(plain.get('token')).toBe('plain')
  })

  it('exports standalone helpers', () => {
    setCookie('refresh_token', 'refresh-1', { prefix: 'demo' })
    expect(getCookie('refresh_token', { prefix: 'demo' })).toBe('refresh-1')

    deleteCookie('refresh_token', { prefix: 'demo' })
    expect(getCookie('refresh_token', { prefix: 'demo' })).toBeNull()
  })
})
