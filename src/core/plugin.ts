import type { App, ObjectPlugin } from 'vue'

import { FCW_INJECTION_KEY } from './injection'
import { createFcwLib, setFcw, type FcwLib } from './instance'
import type { FcwLibOptions } from './options'

export interface FcwPluginOptions extends FcwLibOptions {
  /** 安装插件时自动读取并应用主题，默认 true */
  autoInitTheme?: boolean
}

export interface FcwPlugin extends ObjectPlugin {
  /** 插件创建的库实例 */
  fcw: FcwLib
}

/**
 * 创建 Vue 插件：
 * - 提供 inject('fcw') / useFcw()
 * - 挂载 $fcw 到全局属性
 * - 默认初始化主题
 * - 同时写入全局单例，方便路由守卫等非 setup 场景使用
 */
export function createFcwPlugin(options: FcwPluginOptions = {}): FcwPlugin {
  const { autoInitTheme = true, ...libOptions } = options
  const fcw = createFcwLib(libOptions)
  setFcw(fcw)

  return {
    fcw,
    install(app: App) {
      app.provide(FCW_INJECTION_KEY, fcw)
      app.config.globalProperties.$fcw = fcw

      if (autoInitTheme) {
        fcw.theme.init()
      }
    },
  }
}
