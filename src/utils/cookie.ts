export interface CookieOptions {
  /** 多应用共享父域时的前缀，最终名称为 `${prefix}_${name}` */
  prefix?: string
  /** 默认有效天数，默认 7 */
  days?: number
  /** 写入 path，默认 / */
  path?: string
}

export interface CookieStore {
  get(name: string): string | null
  set(name: string, value: string, days?: number): void
  delete(name: string): void
}

function normalize(options: string | CookieOptions = {}): Required<CookieOptions> {
  const value = typeof options === 'string' ? { prefix: options } : options
  return {
    prefix: value.prefix ?? '',
    days: value.days ?? 7,
    path: value.path ?? '/',
  }
}

function cookieName(name: string, prefix: string): string {
  return prefix ? `${prefix}_${name}` : name
}

/**
 * 创建一组绑定固定前缀的 Cookie 读写方法。
 *
 * 读取时取最后一个匹配项，兼容历史上重复写入的同名 Cookie。
 */
export function createCookieStore(options: string | CookieOptions = {}): CookieStore {
  const opts = normalize(options)

  return {
    get(name) {
      if (typeof document === 'undefined') return null

      const target = `${cookieName(name, opts.prefix)}=`
      let matched: string | null = null

      for (const part of document.cookie.split(';')) {
        const item = part.trim()
        if (item.startsWith(target)) {
          matched = item.slice(target.length)
        }
      }

      return matched === null || matched === '' ? null : matched
    },

    set(name, value, days = opts.days) {
      if (typeof document === 'undefined') return

      let expires = ''
      if (days > 0) {
        const date = new Date()
        date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000)
        expires = `; expires=${date.toUTCString()}`
      }

      document.cookie = `${cookieName(name, opts.prefix)}=${value || ''}${expires}; path=${opts.path}`
    },

    delete(name) {
      if (typeof document === 'undefined') return
      document.cookie = `${cookieName(name, opts.prefix)}=; Max-Age=-99999999; path=${opts.path}`
    },
  }
}

/** 读取 Cookie（无全局配置时使用传入 options） */
export function getCookie(name: string, options: string | CookieOptions = {}): string | null {
  return createCookieStore(options).get(name)
}

/** 写入 Cookie（无全局配置时使用传入 options） */
export function setCookie(
  name: string,
  value: string,
  options: string | CookieOptions = {},
): void {
  createCookieStore(options).set(name, value)
}

/** 删除 Cookie（无全局配置时使用传入 options） */
export function deleteCookie(name: string, options: string | CookieOptions = {}): void {
  createCookieStore(options).delete(name)
}
