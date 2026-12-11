import axios, {
  AxiosHeaders,
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'

import type { CookieStore } from '../utils/cookie'
import { FcwRequestError, toFcwRequestError } from './errors'
import type { ResolvedFcwOptions } from './options'

export interface FcwRequestConfig extends AxiosRequestConfig {
  /** 本次请求不携带 Authorization */
  skipAuthHeader?: boolean
  /** 本次请求遇到 401/403 时不自动刷新 Token */
  skipAuthRefresh?: boolean
  /** 内部重试标记 */
  _fcwRetry?: boolean
}

export interface FcwHttpClient {
  /** 底层 Axios 实例，需要自定义拦截器时使用 */
  readonly instance: AxiosInstance
  request<T = unknown>(config: FcwRequestConfig): Promise<T>
  get<T = unknown>(url: string, config?: FcwRequestConfig): Promise<T>
  delete<T = unknown>(url: string, config?: FcwRequestConfig): Promise<T>
  head<T = unknown>(url: string, config?: FcwRequestConfig): Promise<T>
  options<T = unknown>(url: string, config?: FcwRequestConfig): Promise<T>
  post<T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig): Promise<T>
  put<T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig): Promise<T>
  patch<T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig): Promise<T>
}

export interface FcwHttpClients {
  /** 会自动注入 access_token，并在 401/403 时无感刷新 */
  http: FcwHttpClient
  /** 会注入 access_token，但不会自动刷新 Token */
  publicHttp: FcwHttpClient
  /** 手动刷新 Token */
  refresh: () => Promise<string>
}

interface RefreshWaiter {
  resolve: (token: string) => void
  reject: (error: unknown) => void
}

function createAxiosConfig(options: ResolvedFcwOptions): AxiosRequestConfig {
  const extra = options.requestConfig
  const headers = new AxiosHeaders({ 'Content-Type': 'application/json' })

  if (extra.headers) {
    headers.set(extra.headers as unknown as Record<string, string>)
  }

  return {
    ...extra,
    baseURL: options.apiBaseUrl,
    timeout: options.requestTimeout,
    withCredentials: options.withCredentials,
    headers,
  }
}

function setAuthorization(config: InternalAxiosRequestConfig, token: string): void {
  config.headers.set('Authorization', `Bearer ${token}`)
}

function attachToken(
  config: InternalAxiosRequestConfig,
  options: ResolvedFcwOptions,
  cookies: CookieStore,
): InternalAxiosRequestConfig {
  const requestConfig = config as InternalAxiosRequestConfig & FcwRequestConfig
  if (requestConfig.skipAuthHeader) return config

  const token = cookies.get(options.accessTokenCookie)
  if (token) {
    setAuthorization(config, token)
  }

  return config
}

function wrapHttpClient(instance: AxiosInstance): FcwHttpClient {
  return {
    instance,
    request: <T = unknown>(config: FcwRequestConfig) =>
      instance.request(config) as unknown as Promise<T>,
    get: <T = unknown>(url: string, config?: FcwRequestConfig) =>
      instance.get(url, config) as unknown as Promise<T>,
    delete: <T = unknown>(url: string, config?: FcwRequestConfig) =>
      instance.delete(url, config) as unknown as Promise<T>,
    head: <T = unknown>(url: string, config?: FcwRequestConfig) =>
      instance.head(url, config) as unknown as Promise<T>,
    options: <T = unknown>(url: string, config?: FcwRequestConfig) =>
      instance.options(url, config) as unknown as Promise<T>,
    post: <T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig) =>
      instance.post(url, data, config) as unknown as Promise<T>,
    put: <T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig) =>
      instance.put(url, data, config) as unknown as Promise<T>,
    patch: <T = unknown>(url: string, data?: unknown, config?: FcwRequestConfig) =>
      instance.patch(url, data, config) as unknown as Promise<T>,
  }
}

/**
 * 创建 Axios 客户端：
 * - `http`：注入 token，401/403 自动刷新并重放请求，并发请求共享同一次刷新
 * - `publicHttp`：注入 token，不触发刷新
 * - `refresh`：使用独立实例刷新 Token，避免刷新请求自身触发刷新死循环
 */
export function createHttpClients(
  options: ResolvedFcwOptions,
  cookies: CookieStore,
): FcwHttpClients {
  const axiosConfig = createAxiosConfig(options)

  const api = axios.create(axiosConfig)
  const publicApi = axios.create(axiosConfig)
  const refreshApi = axios.create(axiosConfig)

  let isRefreshing = false
  let waiters: RefreshWaiter[] = []

  const resolveWaiters = (token: string) => {
    const pending = waiters
    waiters = []
    for (const waiter of pending) waiter.resolve(token)
  }

  const rejectWaiters = (error: unknown) => {
    const pending = waiters
    waiters = []
    for (const waiter of pending) waiter.reject(error)
  }

  const refresh = async (): Promise<string> => {
    const response = await refreshApi.post(options.refreshPath)
    const body =
      response.data && typeof response.data === 'object'
        ? (response.data as Record<string, unknown>)
        : undefined
    const nested =
      body?.data && typeof body.data === 'object'
        ? (body.data as Record<string, unknown>)
        : undefined
    const token = body?.access_token ?? nested?.access_token

    if (typeof token !== 'string' || token.length === 0) {
      throw new FcwRequestError('刷新登录状态失败：响应中缺少 access_token', {
        status: response.status,
        data: response.data,
        raw: response,
      })
    }

    cookies.set(options.accessTokenCookie, token, options.cookieDays)
    return token
  }

  api.interceptors.request.use((config) => attachToken(config, options, cookies))

  api.interceptors.response.use(
    (response) => response.data,
    async (error: unknown) => {
      const axiosError = error as AxiosError
      const original = axiosError.config as
        | (InternalAxiosRequestConfig & FcwRequestConfig)
        | undefined
      const status = axiosError.response?.status

      const shouldRefresh =
        original !== undefined &&
        typeof status === 'number' &&
        options.refreshOnUnauthorized &&
        options.refreshStatusCodes.includes(status) &&
        original._fcwRetry !== true &&
        original.skipAuthRefresh !== true

      if (!shouldRefresh || !original) {
        return Promise.reject(toFcwRequestError(error))
      }

      original._fcwRetry = true

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          waiters.push({ resolve, reject })
        }).then((token) => {
          setAuthorization(original, token)
          return api.request(original) as unknown as Promise<unknown>
        })
      }

      isRefreshing = true

      try {
        const token = await refresh()
        resolveWaiters(token)
        setAuthorization(original, token)
        return api.request(original) as unknown as Promise<unknown>
      } catch (refreshError) {
        const normalized = toFcwRequestError(refreshError)
        rejectWaiters(normalized)

        cookies.delete(options.accessTokenCookie)
        cookies.delete(options.refreshTokenCookie)

        try {
          options.onAuthExpired(normalized)
        } catch (callbackError) {
          console.error('[fcw-vue-lib] onAuthExpired callback failed', callbackError)
        }

        return Promise.reject(normalized)
      } finally {
        isRefreshing = false
      }
    },
  )

  publicApi.interceptors.request.use((config) => attachToken(config, options, cookies))
  publicApi.interceptors.response.use(
    (response) => response.data,
    (error) => Promise.reject(toFcwRequestError(error)),
  )

  return {
    http: wrapHttpClient(api),
    publicHttp: wrapHttpClient(publicApi),
    refresh,
  }
}
