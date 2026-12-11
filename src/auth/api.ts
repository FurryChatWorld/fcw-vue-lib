import type { FcwHttpClient, FcwRequestConfig } from '../core/http'
import type { ResolvedFcwOptions } from '../core/options'
import { FcwRequestError } from '../core/errors'
import { unwrapData } from '../core/payload'
import type { FcwUserProfile } from '../types'
import type { CookieStore } from '../utils/cookie'

export interface FcwAuthApi {
  /** 获取 SSO 登录所需的 SID */
  getSid(): Promise<string>
  /** 手动刷新 access_token，并把新 token 写入 Cookie */
  refresh(): Promise<string>
  /** 登出并清理本地 Cookie；返回后端是否确认成功 */
  logout(): Promise<boolean>
  /** 获取当前用户资料 */
  getProfile<T = FcwUserProfile>(config?: FcwRequestConfig): Promise<T>
}

export function createAuthApi(
  options: ResolvedFcwOptions,
  cookies: CookieStore,
  http: FcwHttpClient,
  refresh: () => Promise<string>,
): FcwAuthApi {
  return {
    async getSid() {
      const body = await http.get<unknown>(options.sidPath)
      const data = unwrapData<{ sid?: unknown }>(body)
      const sid = data?.sid

      if (typeof sid !== 'string' || sid.length === 0) {
        throw new FcwRequestError('获取 SID 失败：响应中缺少 sid', { data: body })
      }

      return sid
    },

    refresh,

    async logout() {
      try {
        const body = await http.post<unknown>(options.logoutApiPath)
        const data = unwrapData<{ status?: unknown }>(body)
        const status = data?.status ?? (body as { status?: unknown } | null)?.status

        return status !== false
      } finally {
        // 无论后端是否成功，都清理本地凭证，避免停留在半登录状态
        cookies.delete(options.accessTokenCookie)
        cookies.delete(options.refreshTokenCookie)
      }
    },

    async getProfile<T = FcwUserProfile>(config?: FcwRequestConfig) {
      const body = await http.get<unknown>(options.profilePath, config)
      return unwrapData<T>(body)
    },
  }
}
