import { createAuthApi, type FcwAuthApi } from '../auth/api'
import { createCosApi, type FcwCosApi } from '../cos/client'
import { createCookieStore, type CookieStore } from '../utils/cookie'
import { createThemeManager, type ThemeManager } from '../utils/theme'
import { createHttpClients, type FcwHttpClient } from './http'
import { resolveOptions, type FcwLibOptions, type ResolvedFcwOptions } from './options'

export interface FcwLib {
  readonly options: ResolvedFcwOptions
  readonly cookies: CookieStore
  /** 自动注入 token + 401/403 无感刷新 */
  readonly http: FcwHttpClient
  /** 自动注入 token，但不触发刷新 */
  readonly publicHttp: FcwHttpClient
  readonly auth: FcwAuthApi
  readonly cos: FcwCosApi
  readonly theme: ThemeManager
}

/** 创建一个独立的 fcw-vue-lib 实例（不写入全局单例） */
export function createFcwLib(options: FcwLibOptions = {}): FcwLib {
  const resolved = resolveOptions(options)
  const cookies = createCookieStore({
    prefix: resolved.cookiePrefix,
    days: resolved.cookieDays,
    path: resolved.cookiePath,
  })
  const { http, publicHttp, refresh } = createHttpClients(resolved, cookies)
  const auth = createAuthApi(resolved, cookies, http, refresh)
  const cos = createCosApi(resolved, cookies, publicHttp)
  const theme = createThemeManager({
    storageKey: resolved.themeStorageKey,
    defaultTheme: resolved.themeDefault,
  })

  return {
    options: resolved,
    cookies,
    http,
    publicHttp,
    auth,
    cos,
    theme,
  }
}

let globalInstance: FcwLib | undefined

/** 配置全局单例；适合在 main.ts 中、挂载应用前调用 */
export function configureFcw(options: FcwLibOptions = {}): FcwLib {
  globalInstance = createFcwLib(options)
  return globalInstance
}

/** 写入自定义全局实例（一般无需调用） */
export function setFcw(instance: FcwLib | undefined): void {
  globalInstance = instance
}

export function isFcwConfigured(): boolean {
  return globalInstance !== undefined
}

/** 获取全局单例；未配置时给出明确报错 */
export function getFcw(): FcwLib {
  if (!globalInstance) {
    throw new Error(
      '[fcw-vue-lib] 尚未初始化：请先 app.use(createFcwPlugin({...})) 或调用 configureFcw({...})',
    )
  }
  return globalInstance
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $fcw: FcwLib
  }
}
