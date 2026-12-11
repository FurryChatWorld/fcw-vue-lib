<template>
  <div class="fcw-state-page" role="status" aria-live="polite">
    <span class="fcw-spinner" aria-hidden="true"></span>
    <p class="fcw-state-text">{{ text }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { detectSsoMode, redirectToSso } from '../auth/sso'
import { useFcw } from '../composables'
import { getErrorMessage } from '../core/errors'
import type { SsoMode } from '../types'

defineOptions({ name: 'FcwSsoRedirect' })

const props = withDefaults(
  defineProps<{
    /** 默认入口类型；开启路由识别后会被路由覆盖 */
    mode?: SsoMode
    /** 根据路由 / query.type=register 自动识别注册入口，默认 true */
    detectRegisterFromRoute?: boolean
    /** 已登录时仍强制跳转 SSO */
    force?: boolean
    /** 跳转失败后的应用内路径，默认首页 */
    failurePath?: string
    /** 自定义加载文案 */
    loadingText?: string
  }>(),
  {
    mode: 'login',
    detectRegisterFromRoute: true,
    force: false,
    failurePath: '',
    loadingText: '',
  },
)

const route = useRoute()
const router = useRouter()
const fcw = useFcw()

const mode = computed<SsoMode>(() =>
  props.detectRegisterFromRoute
    ? detectSsoMode({ path: route.path, queryType: route.query.type })
    : props.mode,
)

const text = computed(() => {
  if (props.loadingText) return props.loadingText
  return mode.value === 'register' ? '正在前往注册…' : '正在前往登录…'
})

onMounted(async () => {
  try {
    const result = await redirectToSso(fcw, { mode: mode.value, force: props.force })

    if (result.status === 'already-authenticated') {
      await router.replace(fcw.options.homePath)
    }
  } catch (error) {
    fcw.options.onError(getErrorMessage(error, '登录跳转失败，请稍后重试'), error)
    await router.replace(props.failurePath || fcw.options.homePath)
  }
})
</script>
