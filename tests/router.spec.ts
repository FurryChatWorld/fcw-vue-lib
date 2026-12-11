import { describe, expect, it } from 'vitest'

import { createFcwAuthRoutes } from '@/index'

describe('createFcwAuthRoutes', () => {
  it('creates the default four auth routes', () => {
    const routes = createFcwAuthRoutes()

    expect(routes.map((route) => route.path)).toEqual([
      '/login',
      '/register',
      '/callback',
      '/logout',
    ])
    expect(routes.map((route) => route.name)).toEqual([
      'login',
      'register',
      'callback',
      'logout',
    ])
    expect(routes.every((route) => route.meta?.fcwAuthPage === true)).toBe(true)
  })

  it('supports custom paths and selective routes', () => {
    const routes = createFcwAuthRoutes({
      loginPath: '/auth/sign-in',
      includeRegister: false,
      includeLogout: false,
      titles: { login: '登录到 FurCW' },
      meta: { layout: 'blank' },
    })

    expect(routes.map((route) => route.path)).toEqual(['/auth/sign-in', '/callback'])
    expect(routes[0]?.meta).toMatchObject({
      title: '登录到 FurCW',
      fcwAuthPage: true,
      layout: 'blank',
    })
  })
})
