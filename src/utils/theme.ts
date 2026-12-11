import type { FcwTheme } from '../types'

export type ThemeOrigin = { x: number; y: number }

export interface ThemeOptions {
  /** localStorage key，默认 fcw-theme */
  storageKey?: string
  /** 默认主题，默认 dark */
  defaultTheme?: FcwTheme
  /** 主题写入的 HTML 属性，默认 data-theme */
  attribute?: string
  /** 降级渐变时临时添加的 class，默认 fcw-theme-transition */
  transitionClass?: string
  /** 降级渐变时长（毫秒），默认 420 */
  transitionDuration?: number
  /** 兼容旧站点读取的 storage key 列表 */
  legacyStorageKeys?: string[]
}

export interface ThemeManager {
  readonly storageKey: string
  readonly attribute: string
  /** 从 localStorage 读取并应用主题 */
  init(): FcwTheme
  /** 当前主题 */
  get(): FcwTheme
  /** 应用主题（不持久化） */
  apply(theme: FcwTheme): void
  /** 切换并持久化主题，可选传入圆形扩散动画起点 */
  set(theme: FcwTheme, origin?: ThemeOrigin): void
  /** 在深色 / 浅色之间切换，返回切换后的主题 */
  toggle(origin?: ThemeOrigin): FcwTheme
  /** 订阅主题变化，返回取消订阅函数 */
  subscribe(listener: (theme: FcwTheme) => void): () => void
}

function isTheme(value: unknown): value is FcwTheme {
  return value === 'dark' || value === 'light'
}
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 隐私模式等场景忽略写入失败
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * 创建主题管理器，支持深色 / 浅色、持久化、View Transition 圆形扩散切换。
 */
export function createThemeManager(options: ThemeOptions = {}): ThemeManager {
  const storageKey = options.storageKey ?? 'fcw-theme'
  const defaultTheme = options.defaultTheme ?? 'dark'
  const attribute = options.attribute ?? 'data-theme'
  const transitionClass = options.transitionClass ?? 'fcw-theme-transition'
  const transitionDuration = options.transitionDuration ?? 420
  const legacyStorageKeys = options.legacyStorageKeys ?? []

  let current: FcwTheme = defaultTheme
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<(theme: FcwTheme) => void>()

  const notify = () => {
    for (const listener of listeners) {
      listener(current)
    }
  }

  const apply = (theme: FcwTheme) => {
    current = theme
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute(attribute, theme)
    }
    notify()
  }

  const persist = (theme: FcwTheme) => {
    writeStorage(storageKey, theme)
  }

  const commit = (theme: FcwTheme) => {
    apply(theme)
    persist(theme)
  }

  const init = (): FcwTheme => {
    let stored: string | null = null
    for (const key of [storageKey, ...legacyStorageKeys]) {
      stored = readStorage(key)
      if (isTheme(stored)) break
    }

    const theme = isTheme(stored) ? stored : defaultTheme
    apply(theme)

    if (!isTheme(stored)) {
      persist(theme)
    }

    return theme
  }

  const set = (theme: FcwTheme, origin?: ThemeOrigin) => {
    if (theme === current) return

    if (typeof window === 'undefined' || prefersReducedMotion()) {
      commit(theme)
      return
    }

    const point = origin ?? {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    }
    const radius = Math.hypot(
      Math.max(point.x, window.innerWidth - point.x),
      Math.max(point.y, window.innerHeight - point.y),
    )

    const doc = document
    if (typeof doc.startViewTransition === 'function') {
      const transition = doc.startViewTransition(() => commit(theme))
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${point.x}px ${point.y}px)`,
                `circle(${radius}px at ${point.x}px ${point.y}px)`,
              ],
            },
            {
              duration: 560,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          )
        })
        .catch(() => {
          // 过渡被下一次切换打断时忽略
        })
      return
    }

    const root = document.documentElement
    root.classList.add(transitionClass)
    commit(theme)
    if (fallbackTimer) clearTimeout(fallbackTimer)
    fallbackTimer = setTimeout(() => {
      root.classList.remove(transitionClass)
    }, transitionDuration)
  }

  return {
    storageKey,
    attribute,
    init,
    get: () => current,
    apply,
    set,
    toggle: (origin) => {
      const next: FcwTheme = current === 'dark' ? 'light' : 'dark'
      set(next, origin)
      return next
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

const defaultThemeManager = createThemeManager()

/** 初始化默认主题管理器 */
export function initTheme(): FcwTheme {
  return defaultThemeManager.init()
}

/** 获取当前主题 */
export function getTheme(): FcwTheme {
  return defaultThemeManager.get()
}

/** 应用并持久化主题 */
export function setTheme(theme: FcwTheme, origin?: ThemeOrigin): void {
  defaultThemeManager.set(theme, origin)
}

/** 切换主题 */
export function toggleTheme(origin?: ThemeOrigin): FcwTheme {
  return defaultThemeManager.toggle(origin)
}
