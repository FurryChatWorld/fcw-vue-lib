import {
  getCurrentScope,
  inject,
  onScopeDispose,
  readonly,
  ref,
  shallowRef,
  type Ref,
  type ShallowRef,
} from 'vue'

import { redirectToSso, type RedirectToSsoOptions, type SsoRedirectResult } from './auth/sso'
import { getErrorMessage } from './core/errors'
import { FCW_INJECTION_KEY } from './core/injection'
import { getFcw, type FcwLib } from './core/instance'
import type { FcwTheme, SsoMode } from './types'
import type { ThemeManager, ThemeOrigin } from './utils/theme'

/**
 * 获取当前应用的 fcw 实例。
 * 优先从 app.use(createFcwPlugin(...)) 注入的实例读取，其次使用全局单例。
 */
export function useFcw(): FcwLib {
  const injected = inject(FCW_INJECTION_KEY, null)
  return injected ?? getFcw()
}

export interface UseSsoLoginReturn {
  pending: Ref<boolean>
  error: ShallowRef<unknown>
  lastResult: ShallowRef<SsoRedirectResult | null>
  login(mode?: SsoMode, options?: RedirectToSsoOptions): Promise<SsoRedirectResult>
  loginWithSso(mode?: SsoMode, options?: RedirectToSsoOptions): Promise<SsoRedirectResult>
}

/** 在自定义登录页中触发 SSO 跳转 */
export function useSsoLogin(): UseSsoLoginReturn {
  const fcw = useFcw()
  const pending = ref(false)
  const error = shallowRef<unknown>(null)
  const lastResult = shallowRef<SsoRedirectResult | null>(null)

  const login = async (
    mode: SsoMode = 'login',
    options: RedirectToSsoOptions = {},
  ): Promise<SsoRedirectResult> => {
    pending.value = true
    error.value = null

    try {
      const result = await redirectToSso(fcw, { mode, ...options })
      lastResult.value = result
      return result
    } catch (err) {
      error.value = err
      fcw.options.onError(getErrorMessage(err, '跳转 SSO 失败'), err)
      throw err
    } finally {
      pending.value = false
    }
  }

  return {
    pending,
    error,
    lastResult,
    login,
    loginWithSso: login,
  }
}

export interface UseLogoutReturn {
  pending: Ref<boolean>
  error: ShallowRef<unknown>
  logout(): Promise<boolean>
}

/** 在自定义页面中执行登出 */
export function useLogout(): UseLogoutReturn {
  const fcw = useFcw()
  const pending = ref(false)
  const error = shallowRef<unknown>(null)

  const logout = async (): Promise<boolean> => {
    pending.value = true
    error.value = null

    try {
      return await fcw.auth.logout()
    } catch (err) {
      error.value = err
      throw err
    } finally {
      pending.value = false
    }
  }

  return { pending, error, logout }
}

export interface UseThemeReturn {
  theme: Readonly<Ref<FcwTheme>>
  manager: ThemeManager
  set(theme: FcwTheme, origin?: ThemeOrigin): void
  toggle(origin?: ThemeOrigin): FcwTheme
}

/** 响应式主题状态；默认使用当前 fcw 实例的主题管理器 */
export function useTheme(manager?: ThemeManager): UseThemeReturn {
  const themeManager = manager ?? useFcw().theme
  const theme = ref<FcwTheme>(themeManager.get())

  const unsubscribe = themeManager.subscribe((next) => {
    theme.value = next
  })

  if (getCurrentScope()) {
    onScopeDispose(unsubscribe)
  }

  return {
    theme: readonly(theme),
    manager: themeManager,
    set: (next, origin) => themeManager.set(next, origin),
    toggle: (origin) => themeManager.toggle(origin),
  }
}
