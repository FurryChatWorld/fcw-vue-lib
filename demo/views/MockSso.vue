<template>
  <div class="fcw-state-page">
    <div class="mock-sso">
      <span class="demo-tag is-off">Mock SSO</span>
      <h1 class="mock-sso__title">
        {{ mode === 'register' ? '模拟注册授权' : '模拟登录授权' }}
      </h1>
      <p class="mock-sso__note">
        这是 demo 内置的模拟 SSO 页面，用来替代真实的 SSO 服务。点击允许后会写入演示
        Cookie，并跳转到回调页。
      </p>

      <dl class="demo-kv">
        <div>
          <dt>sid</dt>
          <dd><code>{{ sid || '—' }}</code></dd>
        </div>
        <div>
          <dt>mode</dt>
          <dd><code>{{ mode }}</code></dd>
        </div>
      </dl>

      <div class="demo-actions">
        <button class="demo-btn demo-btn--primary" type="button" @click="allow">
          允许并返回应用
        </button>
        <button class="demo-btn demo-btn--ghost" type="button" @click="deny">拒绝</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useFcw } from '@furrychatworld/fcw-vue-lib'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { toast } from '../toast'

const route = useRoute()
const router = useRouter()
const fcw = useFcw()

const mode = computed(() => (route.params.mode === 'register' ? 'register' : 'login'))
const sid = computed(() => (typeof route.query.sid === 'string' ? route.query.sid : ''))

function allow() {
  fcw.cookies.set(fcw.options.accessTokenCookie, 'demo-access')
  fcw.cookies.set(fcw.options.refreshTokenCookie, 'demo-refresh')
  toast('模拟 SSO 已授权，正在返回应用', 'success')
  void router.replace(fcw.options.callbackPath)
}

function deny() {
  toast('已取消授权', 'info')
  void router.replace(fcw.options.homePath)
}
</script>
