import { describe, expect, it, vi } from 'vitest'

import {
  buildSsoUrl,
  createCookieStore,
  detectSsoMode,
  redirectToSso,
  resolveOptions,
  type FcwLib,
} from '@/index'

function createClient(overrides: { hasToken?: boolean; getSid?: () => Promise<string> } = {}) {
  const cookies = createCookieStore()
  if (overrides.hasToken) cookies.set('access_token', 'token')

  const getSid = vi.fn(overrides.getSid ?? (async () => 'sid-123'))

  const client = {
    options: resolveOptions({
      ssoBaseUrl: 'https://sso.test/',
      accessTokenCookie: 'access_token',
    }),
    cookies,
    auth: { getSid },
  } as unknown as Pick<FcwLib, 'options' | 'cookies' | 'auth'>

  return { client, getSid }
}

describe('sso', () => {
  it('builds login / register urls', () => {
    expect(
      buildSsoUrl({ ssoBaseUrl: 'https://sso.test', sid: 'abc', mode: 'login' }),
    ).toBe('https://sso.test/login?sid=abc')

    expect(
      buildSsoUrl({
        ssoBaseUrl: 'https://sso.test/',
        sid: 'abc',
        mode: 'register',
        extraQuery: { from: 'demo', empty: undefined },
      }),
    ).toBe('https://sso.test/register?sid=abc&from=demo')
  })

  it('detects register mode from route', () => {
    expect(detectSsoMode({ path: '/register' })).toBe('register')
    expect(detectSsoMode({ path: '/login', queryType: 'register' })).toBe('register')
    expect(detectSsoMode({ path: '/login' })).toBe('login')
  })

  it('returns already-authenticated when access token exists', async () => {
    const { client, getSid } = createClient({ hasToken: true })
    const navigate = vi.fn()

    const result = await redirectToSso(client, { navigate })

    expect(result).toEqual({ status: 'already-authenticated' })
    expect(getSid).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('fetches sid and navigates to SSO', async () => {
    const { client, getSid } = createClient()
    const navigate = vi.fn()

    const result = await redirectToSso(client, { mode: 'register', navigate })

    expect(getSid).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith('https://sso.test/register?sid=sid-123')
    expect(result).toEqual({
      status: 'redirected',
      url: 'https://sso.test/register?sid=sid-123',
    })
  })

  it('can force redirect even when logged in', async () => {
    const { client, getSid } = createClient({ hasToken: true })
    const navigate = vi.fn()

    await redirectToSso(client, { force: true, navigate })

    expect(getSid).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('propagates sid errors', async () => {
    const { client } = createClient({
      getSid: async () => {
        throw new Error('sid failed')
      },
    })

    await expect(redirectToSso(client, { navigate: vi.fn() })).rejects.toThrow('sid failed')
  })
})
