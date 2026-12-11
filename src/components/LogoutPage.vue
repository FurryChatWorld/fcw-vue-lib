<template>
  <div class="fcw-state-page" role="status" aria-live="polite">
    <Transition name="fcw-fade" mode="out-in">
      <div v-if="status === 'loading'" key="loading" class="fcw-state-card">
        <span class="fcw-spinner" aria-hidden="true"></span>
        <p class="fcw-state-title">{{ loadingText }}</p>
      </div>

      <div v-else-if="status === 'success'" key="success" class="fcw-state-card">
        <span class="fcw-state-icon fcw-state-icon--success" aria-hidden="true">✓</span>
        <p class="fcw-state-title">{{ successText }}</p>
      </div>

      <div v-else key="failed" class="fcw-state-card">
        <span class="fcw-state-icon fcw-state-icon--failed" aria-hidden="true">✕</span>
        <p class="fcw-state-title">{{ failureText }}</p>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useFcw } from '../composables'
import { getErrorMessage } from '../core/errors'

defineOptions({ name: 'FcwLogoutPage' })

const props = withDefaults(
  defineProps<{
    /** 成功后的跳转路径，默认首页 */
    successPath?: string
    /** 失败后的跳转路径，默认首页 */
    failurePath?: string
    /** 自动跳转延迟（毫秒），默认 1200 */
    delay?: number
    loadingText?: string
    successText?: string
    failureText?: string
  }>(),
  {
    successPath: '',
    failurePath: '',
    delay: 1200,
    loadingText: '正在退出…',
    successText: '已退出登录',
    failureText: '退出失败',
  },
)

const emit = defineEmits<{
  success: []
  failure: [error?: unknown]
}>()

const router = useRouter()
const fcw = useFcw()
const status = ref<'loading' | 'success' | 'failed'>('loading')

let timer: ReturnType<typeof setTimeout> | undefined

function clearTimer() {
  if (timer) {
    clearTimeout(timer)
    timer = undefined
  }
}

function redirect(path: string) {
  clearTimer()

  if (props.delay <= 0) {
    void router.replace(path)
    return
  }

  timer = setTimeout(() => {
    void router.replace(path)
  }, props.delay)
}

onMounted(async () => {
  const accessToken = fcw.cookies.get(fcw.options.accessTokenCookie)
  const refreshToken = fcw.cookies.get(fcw.options.refreshTokenCookie)

  if (!accessToken && !refreshToken) {
    await router.replace(fcw.options.homePath)
    return
  }

  try {
    await fcw.auth.logout()
    status.value = 'success'
    emit('success')
    redirect(props.successPath || fcw.options.homePath)
  } catch (error) {
    status.value = 'failed'
    emit('failure', error)
    fcw.options.onError(getErrorMessage(error, '退出登录失败'), error)
    redirect(props.failurePath || fcw.options.homePath)
  }
})

onBeforeUnmount(clearTimer)
</script>
