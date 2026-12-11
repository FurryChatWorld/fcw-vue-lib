import './styles/index.css'

// ── 类型 ────────────────────────────────────────────────
export type { FcwTheme, FcwUserProfile, SsoMode } from './types'

// ── 核心：实例 / 插件 / 配置 / 错误 ─────────────────────
export {
  configureFcw,
  createFcwLib,
  getFcw,
  isFcwConfigured,
  setFcw,
  type FcwLib,
} from './core/instance'
export {
  createFcwPlugin,
  type FcwPlugin,
  type FcwPluginOptions,
} from './core/plugin'
export { resolveOptions, type FcwLibOptions, type ResolvedFcwOptions } from './core/options'
export {
  FcwRequestError,
  getErrorMessage,
  isFcwRequestError,
  toFcwRequestError,
} from './core/errors'
export type { FcwHttpClient, FcwRequestConfig } from './core/http'
export { unwrapData } from './core/payload'

// ── 鉴权 / SSO ──────────────────────────────────────────
export { createAuthApi, type FcwAuthApi } from './auth/api'
export {
  buildSsoUrl,
  detectSsoMode,
  redirectToSso,
  type BuildSsoUrlOptions,
  type RedirectToSsoOptions,
  type SsoModeSource,
  type SsoRedirectResult,
} from './auth/sso'
export {
  AUTH_SESSION_KEY,
  clearAuthSession,
  getAuthSession,
  saveAuthSession,
  type AuthSession,
} from './auth/session'

// ── COS ────────────────────────────────────────────────
export {
  createCosApi,
  type CosSts,
  type CosUploadOptions,
  type FcwCosApi,
} from './cos/client'

// ── 工具 ────────────────────────────────────────────────
export {
  createCookieStore,
  deleteCookie,
  getCookie,
  setCookie,
  type CookieOptions,
  type CookieStore,
} from './utils/cookie'
export { formatDate, formatTimeData, generateSalt, toHex, validateEmail } from './utils/tool'
export {
  findRegion,
  flattenRegions,
  getRegionLabel,
  getRegionPath,
  isProvince,
  regions,
  type Region,
} from './utils/regions'
export { sanitizeHtml, sanitizeInformContent, type SanitizeOptions } from './utils/sanitize'
export {
  createThemeManager,
  getTheme,
  initTheme,
  setTheme,
  toggleTheme,
  type ThemeManager,
  type ThemeOptions,
  type ThemeOrigin,
} from './utils/theme'

// ── Vue 集成 ────────────────────────────────────────────
export {
  useFcw,
  useLogout,
  useSsoLogin,
  useTheme,
  type UseLogoutReturn,
  type UseSsoLoginReturn,
  type UseThemeReturn,
} from './composables'
export {
  createFcwAuthRoutes,
  type FcwAuthRoutesOptions,
} from './router'

// ── 内置页面组件 ────────────────────────────────────────
export { default as AuthCallback } from './components/AuthCallback.vue'
export { default as LogoutPage } from './components/LogoutPage.vue'
export { default as SsoRedirect } from './components/SsoRedirect.vue'
