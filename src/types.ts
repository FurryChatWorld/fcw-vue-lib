/** 主题模式 */
export type FcwTheme = 'dark' | 'light'

/** SSO 入口类型 */
export type SsoMode = 'login' | 'register'

/** 后端用户资料；保留索引签名以兼容各站点自定义字段 */
export interface FcwUserProfile {
  id?: number | string
  account?: string
  email?: string
  nickname?: string
  avatar?: string
  [key: string]: unknown
}
