import { describe, expect, it, vi } from 'vitest'

import {
  createCookieStore,
  createCosApi,
  resolveOptions,
  type FcwHttpClient,
} from '@/index'

function createApi() {
  const get = vi.fn(async (url: string) => {
    if (url === '/api/v1/images/url') {
      return { data: { url: 'https://signed.example.com/avatar/demo.jpg?sign=1' } }
    }

    if (url === '/api/v1/images/cos_sts') {
      return {
        data: {
          bucket: 'demo-bucket',
          region: 'ap-shanghai',
          key: 'avatar/',
          startTime: 100,
          expiredTime: 9999999999,
          credentials: {
            tmpSecretId: 'id',
            tmpSecretKey: 'key',
            sessionToken: 'session',
          },
        },
      }
    }

    throw new Error(`unexpected url: ${url}`)
  })

  const publicHttp = { get } as unknown as FcwHttpClient
  const options = resolveOptions({
    apiBaseUrl: 'https://api.test',
    cosUrl: 'https://cos.test/',
    cosStsPath: '/api/v1/images/cos_sts',
    cosSignedUrlPath: '/api/v1/images/url',
  })

  const cos = createCosApi(options, createCookieStore(), publicHttp)

  return { cos, get }
}

describe('cos', () => {
  it('builds file urls', () => {
    const { cos } = createApi()

    expect(cos.getFileUrl('avatar/demo.jpg')).toBe('https://cos.test/avatar/demo.jpg')
    expect(cos.getFileUrl('/avatar/demo.jpg')).toBe('https://cos.test/avatar/demo.jpg')
    expect(cos.getFileUrl('https://cdn.test/a.jpg')).toBe('https://cdn.test/a.jpg')
    expect(cos.getFileUrl('')).toBe('')
  })

  it('resolves and caches signed urls', async () => {
    const { cos, get } = createApi()

    const signed = await cos.resolveUrl('https://demo-bucket.cos.ap-shanghai.myqcloud.com/avatar/demo.jpg')
    expect(signed).toBe('https://signed.example.com/avatar/demo.jpg?sign=1')

    await cos.resolveUrl('https://demo-bucket.cos.ap-shanghai.myqcloud.com/avatar/demo.jpg')
    expect(get).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledWith('/api/v1/images/url', {
      params: { path: 'avatar/demo.jpg', expires: 3600 },
    })
  })

  it('normalizes and caches sts', async () => {
    const { cos, get } = createApi()

    const sts = await cos.getSts('avatar')
    expect(sts).toMatchObject({
      bucket: 'demo-bucket',
      region: 'ap-shanghai',
      key: 'avatar/',
      tmpSecretId: 'id',
      sessionToken: 'session',
    })

    await cos.getSts('avatar')
    expect(get).toHaveBeenCalledTimes(1)

    await cos.getSts('banners')
    expect(get).toHaveBeenCalledTimes(2)

    cos.clearStsCache()
    await cos.getSts('avatar')
    expect(get).toHaveBeenCalledTimes(3)
  })
})
