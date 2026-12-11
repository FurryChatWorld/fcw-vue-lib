import { describe, expect, it, vi } from 'vitest'

import { createAuthApi } from '../src/auth/api'
import type { FcwHttpClient } from '../src/core/http'
import { resolveOptions } from '../src/core/options'
import type { CookieStore } from '../src/utils/cookie'

function createCookies(): CookieStore {
  return {
    get: vi.fn(() => null),
    set: vi.fn(),
    delete: vi.fn(),
  }
}

function createClient(post: ReturnType<typeof vi.fn>) {
  return {
    post,
  } as unknown as FcwHttpClient
}

describe('auth api', () => {
  it('clears local cookies even when logout request fails', async () => {
    const cookies = createCookies()
    const http = createClient(vi.fn().mockRejectedValue(new Error('network down')))
    const auth = createAuthApi(resolveOptions(), cookies, http, vi.fn())

    await expect(auth.logout()).rejects.toThrow('network down')

    expect(cookies.delete).toHaveBeenCalledWith('access_token')
    expect(cookies.delete).toHaveBeenCalledWith('refresh_token')
  })

  it('returns false when backend reports logout failure', async () => {
    const cookies = createCookies()
    const http = createClient(vi.fn().mockResolvedValue({ status: false }))
    const auth = createAuthApi(resolveOptions(), cookies, http, vi.fn())

    await expect(auth.logout()).resolves.toBe(false)
    expect(cookies.delete).toHaveBeenCalledWith('access_token')
    expect(cookies.delete).toHaveBeenCalledWith('refresh_token')
  })

  it('reads sid from either envelope or direct payload', async () => {
    const cookies = createCookies()
    const post = vi.fn()
    const get = vi
      .fn()
      .mockResolvedValueOnce({ data: { sid: 'wrapped' } })
      .mockResolvedValueOnce({ sid: 'direct' })
    const auth = createAuthApi(
      resolveOptions(),
      cookies,
      { get, post } as unknown as FcwHttpClient,
      vi.fn(),
    )

    await expect(auth.getSid()).resolves.toBe('wrapped')
    await expect(auth.getSid()).resolves.toBe('direct')
  })

  it('rejects when sid is missing', async () => {
    const cookies = createCookies()
    const auth = createAuthApi(
      resolveOptions(),
      cookies,
      { get: vi.fn().mockResolvedValue({}), post: vi.fn() } as unknown as FcwHttpClient,
      vi.fn(),
    )

    await expect(auth.getSid()).rejects.toThrow('响应中缺少 sid')
  })
})
