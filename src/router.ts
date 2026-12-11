import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

import AuthCallback from './components/AuthCallback.vue'
import LogoutPage from './components/LogoutPage.vue'
import SsoRedirect from './components/SsoRedirect.vue'

export interface FcwAuthRoutesOptions {
  loginPath?: string
  registerPath?: string
  callbackPath?: string
  logoutPath?: string

  /** 是否注册对应路由，默认全部 true */
  includeLogin?: boolean
  includeRegister?: boolean
  includeCallback?: boolean
  includeLogout?: boolean

  /** 覆盖默认页面组件 */
  loginComponent?: Component
  registerComponent?: Component
  callbackComponent?: Component
  logoutComponent?: Component

  /** 页面标题 */
  titles?: Partial<Record<'login' | 'register' | 'callback' | 'logout', string>>

  /** 追加到每条路由的 meta */
  meta?: Record<string, unknown>
}

/**
 * 生成 SSO 登录 / 注册 / 回调 / 登出四条路由。
 * 默认路径与 Template-Frontend 一致：/login /register /callback /logout。
 */
export function createFcwAuthRoutes(options: FcwAuthRoutesOptions = {}): RouteRecordRaw[] {
  const {
    loginPath = '/login',
    registerPath = '/register',
    callbackPath = '/callback',
    logoutPath = '/logout',
    includeLogin = true,
    includeRegister = true,
    includeCallback = true,
    includeLogout = true,
    titles = {},
    meta = {},
  } = options

  const routes: RouteRecordRaw[] = []

  if (includeLogin) {
    routes.push({
      path: loginPath,
      name: 'login',
      component: options.loginComponent ?? SsoRedirect,
      props: { mode: 'login' },
      meta: {
        title: titles.login ?? '登录',
        fcwAuthPage: true,
        ...meta,
      },
    })
  }

  if (includeRegister) {
    routes.push({
      path: registerPath,
      name: 'register',
      component: options.registerComponent ?? SsoRedirect,
      props: { mode: 'register' },
      meta: {
        title: titles.register ?? '注册',
        fcwAuthPage: true,
        ...meta,
      },
    })
  }

  if (includeCallback) {
    routes.push({
      path: callbackPath,
      name: 'callback',
      component: options.callbackComponent ?? AuthCallback,
      meta: {
        title: titles.callback ?? '登录回调',
        fcwAuthPage: true,
        ...meta,
      },
    })
  }

  if (includeLogout) {
    routes.push({
      path: logoutPath,
      name: 'logout',
      component: options.logoutComponent ?? LogoutPage,
      meta: {
        title: titles.logout ?? '退出',
        fcwAuthPage: true,
        ...meta,
      },
    })
  }

  return routes
}
