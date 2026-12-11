import type { FcwLib } from '../core/instance'
import type { SsoMode } from '../types'

export interface BuildSsoUrlOptions {
  /** SSO 服务地址，例如 https://sso.example.com */
  ssoBaseUrl: string
  /** 后端返回的 SID */
  sid: string
  /** 登录或注册，默认 login */
  mode?: SsoMode
  /** SSO 登录入口路径，默认 /login */
  loginPath?: string
  /** SSO 注册入口路径，默认 /register */
  registerPath?: string
  /** 额外查询参数 */
  extraQuery?: Record<string, string | number | boolean | undefined>
}

export interface RedirectToSsoOptions {
  /** 登录或注册；不传时可按路由自动判断 */
  mode?: SsoMode
  /** 已登录时是否仍强制跳转 SSO，默认 false */
  force?: boolean
  /** 直接使用已有 SID，跳过 getSid 请求 */
  sid?: string
  /** 覆盖 SSO 服务地址 */
  ssoBaseUrl?: string
  /** 覆盖 SSO 登录入口路径 */
  loginPath?: string
  /** 覆盖 SSO 注册入口路径 */
  registerPath?: string
  /** 额外查询参数 */
  extraQuery?: Record<string, string | number | boolean | undefined>
  /** 覆盖跳转实现，默认 window.location.assign */
  navigate?: (url: string) => void
}

export type SsoRedirectResult =
  | { status: 'already-authenticated' }
  | { status: 'redirected'; url: string }

export interface SsoModeSource {
  path?: string
  queryType?: unknown
}

/** 根据当前路由判断是登录还是注册 */
export function detectSsoMode(input: SsoModeSource = {}): SsoMode {
  return input.path?.includes('register') || input.queryType === 'register'
    ? 'register'
    : 'login'
}

/** 拼接 SSO 跳转地址 */
export function buildSsoUrl(options: BuildSsoUrlOptions): string {
  const base = options.ssoBaseUrl.replace(/\/+$/, '')
  if (!base) {
    throw new Error('[fcw-vue-lib] 缺少 ssoBaseUrl，无法跳转 SSO')
  }

  if (!options.sid) {
    throw new Error('[fcw-vue-lib] 缺少 sid，无法跳转 SSO')
  }

  const mode = options.mode ?? 'login'
  const path =
    mode === 'register'
      ? (options.registerPath ?? '/register')
      : (options.loginPath ?? '/login')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  const params = new URLSearchParams({ sid: options.sid })
  for (const [key, value] of Object.entries(options.extraQuery ?? {})) {
    if (value !== undefined) params.set(key, String(value))
  }

  return `${base}${normalizedPath}?${params.toString()}`
}

/**
 * 执行 SSO 跳转：
 * - 已登录且未 force 时返回 already-authenticated，由调用方决定跳首页
 * - 未登录时获取 SID，拼接 SSO 地址并跳转
 */
export async function redirectToSso(
  client: Pick<FcwLib, 'options' | 'cookies' | 'auth'>,
  options: RedirectToSsoOptions = {},
): Promise<SsoRedirectResult> {
  const { options: config, cookies, auth } = client
  const token = cookies.get(config.accessTokenCookie)

  if (token && options.force !== true) {
    return { status: 'already-authenticated' }
  }

  const sid = options.sid ?? (await auth.getSid())
  const url = buildSsoUrl({
    ssoBaseUrl: options.ssoBaseUrl ?? config.ssoBaseUrl,
    sid,
    mode: options.mode ?? 'login',
    loginPath: options.loginPath ?? config.ssoLoginPath,
    registerPath: options.registerPath ?? config.ssoRegisterPath,
    extraQuery: options.extraQuery,
  })

  const navigate = options.navigate ?? config.navigate
  navigate(url)

  return { status: 'redirected', url }
}
