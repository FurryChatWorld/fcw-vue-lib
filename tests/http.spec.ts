import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { AxiosError } from 'axios'
import { describe, expect, it, vi } from 'vitest'

import { createFcwLib, FcwRequestError } from '@/index'

function response(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosResponse {
  return {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  }
}

function fail(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): Promise<AxiosResponse> {
  const res = response(config, status, data)
  return Promise.reject(
    new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      config,
      undefined,
      res,
    ),
  )
}

function headerValue(config: InternalAxiosRequestConfig, name: string): string {
  const headers = config.headers
  if (headers && typeof headers.get === 'function') {
    return String(headers.get(name) ?? '')
  }
  return String((headers as Record<string, unknown> | undefined)?.[name] ?? '')
}

function createExpiringApi() {
  let refreshCount = 0

  const adapter: AxiosAdapter = async (config) => {
    const url = config.url ?? ''

    if (url.endsWith('/api/v1/token/refresh')) {
      refreshCount += 1
      // 留出时间窗口，让并发 401 都进入等待队列
      await new Promise((resolve) => setTimeout(resolve, 10))
      return response(config, 200, { access_token: 'new-token' })
    }

    if (headerValue(config, 'Authorization') === 'Bearer new-token') {
      return response(config, 200, { data: { ok: true, url } })
    }

    return fail(config, 401, { detail: 'expired' })
  }

  return {
    adapter,
    getRefreshCount: () => refreshCount,
  }
}

describe('http client', () => {
  it('uses an 8 second timeout by default', () => {
    const fcw = createFcwLib()

    expect(fcw.options.requestTimeout).toBe(8_000)
    expect(fcw.http.instance.defaults.timeout).toBe(8_000)
    expect(fcw.publicHttp.instance.defaults.timeout).toBe(8_000)
  })

  it('refreshes once and replays concurrent 401 requests', async () => {
    const api = createExpiringApi()
    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      requestConfig: { adapter: api.adapter },
    })

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        fcw.http.get<{ data: { ok: boolean } }>('/api/v1/user/account/auth/me'),
      ),
    )

    expect(results.every((item) => item.data.ok)).toBe(true)
    expect(api.getRefreshCount()).toBe(1)
    expect(fcw.cookies.get('access_token')).toBe('new-token')
  })

  it('does not refresh on publicHttp', async () => {
    const api = createExpiringApi()
    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      requestConfig: { adapter: api.adapter },
    })

    await expect(fcw.publicHttp.get('/api/v1/user/account/auth/me')).rejects.toBeInstanceOf(
      FcwRequestError,
    )

    expect(api.getRefreshCount()).toBe(0)
  })

  it('normalizes backend detail into FcwRequestError', async () => {
    const adapter: AxiosAdapter = async (config) =>
      fail(config, 400, { detail: '参数不合法' })

    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      requestConfig: { adapter },
    })

    await expect(fcw.http.get('/anything')).rejects.toMatchObject({
      name: 'FcwRequestError',
      message: '参数不合法',
      status: 400,
    })
  })

  it('attaches access token from cookie with configured prefix', async () => {
    const seen: string[] = []
    const adapter: AxiosAdapter = async (config) => {
      seen.push(headerValue(config, 'Authorization'))
      return response(config, 200, { ok: true })
    }

    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      cookiePrefix: 'app',
      requestConfig: { adapter },
    })

    fcw.cookies.set('access_token', 'abc')
    await fcw.http.get('/profile')

    expect(seen).toEqual(['Bearer abc'])
    expect(document.cookie).toContain('app_access_token=abc')
  })

  it('calls onAuthExpired and clears cookies when refresh fails', async () => {
    const adapter: AxiosAdapter = async (config) => {
      if ((config.url ?? '').endsWith('/api/v1/token/refresh')) {
        return fail(config, 401, { detail: 'refresh expired' })
      }
      return fail(config, 401, { detail: 'expired' })
    }

    const onAuthExpired = vi.fn()
    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      requestConfig: { adapter },
      onAuthExpired,
    })

    fcw.cookies.set('access_token', 'old')
    fcw.cookies.set('refresh_token', 'old-refresh')

    await expect(fcw.http.get('/profile')).rejects.toMatchObject({ message: 'refresh expired' })

    expect(onAuthExpired).toHaveBeenCalledTimes(1)
    expect(fcw.cookies.get('access_token')).toBeNull()
    expect(fcw.cookies.get('refresh_token')).toBeNull()
  })

  it('can skip refresh per request', async () => {
    const api = createExpiringApi()
    const fcw = createFcwLib({
      apiBaseUrl: 'https://api.test',
      requestConfig: { adapter: api.adapter },
    })

    await expect(
      fcw.http.get('/api/v1/user/account/auth/me', { skipAuthRefresh: true }),
    ).rejects.toBeInstanceOf(FcwRequestError)

    expect(api.getRefreshCount()).toBe(0)
  })
})
