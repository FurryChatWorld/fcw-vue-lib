<template>
  <div class="demo-shell">
    <header class="demo-header">
      <RouterLink class="demo-brand" to="/">
        <span class="demo-brand__mark">FC</span>
        <span>fcw-vue-lib</span>
      </RouterLink>

      <nav class="demo-nav" aria-label="演示导航">
        <RouterLink to="/">首页</RouterLink>
        <RouterLink to="/login">登录</RouterLink>
        <RouterLink to="/register">注册</RouterLink>
        <RouterLink to="/callback">回调</RouterLink>
        <RouterLink to="/logout">退出</RouterLink>
      </nav>

      <button
        class="demo-theme"
        type="button"
        :aria-label="theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
        @click="toggle()"
      >
        {{ theme === 'dark' ? '☀ 浅色' : '☾ 深色' }}
      </button>
    </header>

    <main class="demo-main">
      <RouterView />
    </main>

    <footer class="demo-footer">
      <span>FurCW · fcw-vue-lib</span>
      <span>SSO / Axios / Token / COS / Regions / Styles</span>
    </footer>

    <div class="demo-toasts" aria-live="polite">
      <TransitionGroup name="demo-toast">
        <div
          v-for="item in toasts"
          :key="item.id"
          class="demo-toast"
          :class="`demo-toast--${item.type}`"
        >
          {{ item.message }}
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTheme } from '@furrychatworld/fcw-vue-lib'
import { RouterLink, RouterView } from 'vue-router'

import { toasts } from './toast'

const { theme, toggle } = useTheme()
</script>
