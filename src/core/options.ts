import type { AxiosRequestConfig } from 'axios'

import type { FcwTheme } from '../types'
import type { FcwRequestError } from './errors'

/**
 * fcw-vue-lib 运行时配置。
 *
 * 库本身不读取 `import.meta.env`（库构建时会被内联为库自己的环境变量），
 * 请在应用入口把 Vite 环境变量显式传进来。
 */
export interface FcwLibOptions {
  /** 后端 API 地址；同域部署留空即可 */
  apiBaseUrl?: string
  /** SSO 服务地址，例如 https://sso.example.com */
  ssoBaseUrl?: string

  /** 多应用共享父域时的 Cookie 前缀，需与后端一致；留空不启用 */
  cookiePrefix?: string
  /** access_token 的 Cookie 名，默认 access_token */
  accessTokenCookie?: string
  /** refresh_token 的 Cookie 名，默认 refresh_token */
  refreshTokenCookie?: string
  /** 写入 Cookie 的默认有效天数，默认 7 */
  cookieDays?: number
  /** 写入 Cookie 的 path，默认 / */
  cookiePath?: string

  /** Axios 请求超时（毫秒），默认 15000 */
  requestTimeout?: number
  /** 是否携带凭证，默认 true */
  withCredentials?: boolean
  /** 额外透传给 Axios 实例的配置（如自定义 adapter / proxy / transform） */
  requestConfig?: AxiosRequestConfig

  /** 是否在 401/403 时自动刷新 Token，默认 true */
  refreshOnUnauthorized?: boolean
  /** 触发自动刷新的状态码，默认 [401, 403] */
  refreshStatusCodes?: number[]

  /** 应用内首页路径，默认 / */
  homePath?: string
  /** 应用内登录页路径，默认 /login（刷新失败时默认跳转到这里） */
  loginPath?: string
  /** 应用内注册页路径，默认 /register */
  registerPath?: string
  /** 应用内登录回调页路径，默认 /callback */
  callbackPath?: string
  /** 应用内登出页路径，默认 /logout */
  logoutPath?: string

  /** SSO 登录入口路径，默认 /login */
  ssoLoginPath?: string
  /** SSO 注册入口路径，默认 /register */
  ssoRegisterPath?: string

  /** 获取 SID 的接口，默认 /api/v1/sid */
  sidPath?: string
  /** 刷新 Token 的接口，默认 /api/v1/token/refresh */
  refreshPath?: string
  /** 登出接口，默认 /api/v1/logout */
  logoutApiPath?: string
  /** 当前用户资料接口，默认 /api/v1/user/account/auth/me */
  profilePath?: string

  /** 获取 COS 临时凭证的接口，默认 /api/v1/images/cos_sts */
  cosStsPath?: string
  /** 获取 COS 签名访问地址的接口，默认 /api/v1/images/url */
  cosSignedUrlPath?: string
  /** COS 上传回调接口，默认 /api/v1/images/update */
  cosUpdatePath?: string
  /** COS 回调地址；留空时使用 apiBaseUrl */
  cosCallbackUrl?: string
  /** COS 对象访问地址（图片加载用） */
  cosUrl?: string

  /** 认证彻底失效时的处理，默认跳转 loginPath */
  onAuthExpired?: (error: FcwRequestError) => void
  /** 统一错误提示出口，默认输出到 console.error */
  onError?: (message: string, error: unknown) => void
  /** 页面跳转实现，默认 window.location.assign；便于测试或自定义 */
  navigate?: (url: string) => void

  /** 主题持久化的 localStorage key，默认 fcw-theme */
  themeStorageKey?: string
  /** 初始主题，默认 dark */
  themeDefault?: FcwTheme
}

export interface ResolvedFcwOptions {
  apiBaseUrl: string
  ssoBaseUrl: string

  cookiePrefix: string
  accessTokenCookie: string
  refreshTokenCookie: string
  cookieDays: number
  cookiePath: string

  requestTimeout: number
  withCredentials: boolean
  requestConfig: AxiosRequestConfig

  refreshOnUnauthorized: boolean
  refreshStatusCodes: number[]

  homePath: string
  loginPath: string
  registerPath: string
  callbackPath: string
  logoutPath: string

  ssoLoginPath: string
  ssoRegisterPath: string

  sidPath: string
  refreshPath: string
  logoutApiPath: string
  profilePath: string

  cosStsPath: string
  cosSignedUrlPath: string
  cosUpdatePath: string
  cosCallbackUrl: string
  cosUrl: string

  onAuthExpired: (error: FcwRequestError) => void
  onError: (message: string, error: unknown) => void
  navigate: (url: string) => void

  themeStorageKey: string
  themeDefault: FcwTheme
}

const DEFAULTS: Omit<ResolvedFcwOptions, 'onAuthExpired' | 'onError' | 'navigate'> = {
  apiBaseUrl: '',
  ssoBaseUrl: '',

  cookiePrefix: '',
  accessTokenCookie: 'access_token',
  refreshTokenCookie: 'refresh_token',
  cookieDays: 7,
  cookiePath: '/',

  requestTimeout: 15_000,
  withCredentials: true,
  requestConfig: {},

  refreshOnUnauthorized: true,
  refreshStatusCodes: [401, 403],

  homePath: '/',
  loginPath: '/login',
  registerPath: '/register',
  callbackPath: '/callback',
  logoutPath: '/logout',

  ssoLoginPath: '/login',
  ssoRegisterPath: '/register',

  sidPath: '/api/v1/sid',
  refreshPath: '/api/v1/token/refresh',
  logoutApiPath: '/api/v1/logout',
  profilePath: '/api/v1/user/account/auth/me',

  cosStsPath: '/api/v1/images/cos_sts',
  cosSignedUrlPath: '/api/v1/images/url',
  cosUpdatePath: '/api/v1/images/update',
  cosCallbackUrl: '',
  cosUrl: '',

  themeStorageKey: 'fcw-theme',
  themeDefault: 'dark',
}

function definedOnly<T extends object>(value: T): Partial<T> {
  const result: Partial<T> = {}
  for (const key of Object.keys(value) as Array<keyof T>) {
    if (value[key] !== undefined) {
      result[key] = value[key]
    }
  }
  return result
}

/** 合并默认值，得到完整运行时配置 */
export function resolveOptions(options: FcwLibOptions = {}): ResolvedFcwOptions {
  const resolved: ResolvedFcwOptions = {
    ...DEFAULTS,
    ...definedOnly(options),
  } as ResolvedFcwOptions

  resolved.onAuthExpired =
    options.onAuthExpired ??
    (() => {
      if (typeof window !== 'undefined') {
        window.location.assign(resolved.loginPath)
      }
    })

  resolved.onError =
    options.onError ??
    ((message) => {
      console.error('[fcw-vue-lib]', message)
    })

  resolved.navigate =
    options.navigate ??
    ((url) => {
      if (typeof window !== 'undefined') {
        window.location.assign(url)
      }
    })

  return resolved
}
