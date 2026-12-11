<template>
  <div class="fcw-state-page" aria-live="polite">
    <Transition name="fcw-fade" mode="out-in">
      <div v-if="status === 'loading'" key="loading" class="fcw-state-card">
        <span class="fcw-spinner" aria-hidden="true"></span>
        <p class="fcw-state-title">{{ loadingText }}</p>
        <p class="fcw-state-note">{{ loadingNote }}</p>
      </div>

      <div v-else-if="status === 'success'" key="success" class="fcw-state-card">
        <span class="fcw-state-icon fcw-state-icon--success" aria-hidden="true">✓</span>
        <p class="fcw-state-title">{{ successText }}</p>
        <p class="fcw-state-note">{{ successNote }}</p>
      </div>

      <div v-else key="failed" class="fcw-state-card">
        <span class="fcw-state-icon fcw-state-icon--failed" aria-hidden="true">✕</span>
        <p class="fcw-state-title">{{ failureText }}</p>
        <p class="fcw-state-note">{{ failureNote }}</p>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useFcw } from '../composables'
import { getErrorMessage } from '../core/errors'

defineOptions({ name: 'FcwAuthCallback' })

const props = withDefaults(
  defineProps<{
    /** 是否调用 /auth/me 验证凭证，默认 true */
    verify?: boolean
    /** 成功后的跳转路径，默认首页 */
    successPath?: string
    /** 失败后的跳转路径，默认首页 */
    failurePath?: string
    /** 自动跳转延迟（毫秒），默认 2000 */
    delay?: number
    loadingText?: string
    loadingNote?: string
    successText?: string
    successNote?: string
    failureText?: string
    failureNote?: string
  }>(),
  {
    verify: true,
    successPath: '',
    failurePath: '',
    delay: 2000,
    loadingText: '验证登录状态…',
    loadingNote: '正在与 SSO 同步凭证，请稍候',
    successText: '验证成功',
    successNote: '即将返回主页',
    failureText: '验证失败',
    failureNote: '即将返回主页，请重新登录',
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

function succeed() {
  status.value = 'success'
  emit('success')
  redirect(props.successPath || fcw.options.homePath)
}

function fail(error?: unknown) {
  status.value = 'failed'
  emit('failure', error)

  if (error) {
    fcw.options.onError(getErrorMessage(error, '登录状态验证失败'), error)
  }

  redirect(props.failurePath || fcw.options.homePath)
}

onMounted(async () => {
  const accessToken = fcw.cookies.get(fcw.options.accessTokenCookie)
  const refreshToken = fcw.cookies.get(fcw.options.refreshTokenCookie)

  if (!accessToken && !refreshToken) {
    fail()
    return
  }

  try {
    if (props.verify) {
      try {
        await fcw.auth.getProfile({ skipAuthRefresh: true })
      } catch (firstError) {
        if (!refreshToken) throw firstError

        // access_token 失效但 refresh_token 仍存在：先手动刷新再验证
        await fcw.auth.refresh()
        await fcw.auth.getProfile({ skipAuthRefresh: true })
      }
    }

    succeed()
  } catch (error) {
    fail(error)
  }
})

onBeforeUnmount(clearTimer)
</script>
