import { createFcwPlugin } from '@furrychatworld/fcw-vue-lib'
import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { toast } from './toast'

import '@furrychatworld/fcw-vue-lib/styles.css'
import './styles.css'

const fcw = createFcwPlugin({
  apiBaseUrl: '',
  ssoBaseUrl: `${window.location.origin}/mock-sso`,
  cosUrl: 'https://demo-cos.example.com',
  themeStorageKey: 'fcw-demo-theme',
  onError: (message) => {
    toast(message, 'error')
  },
  onAuthExpired: (error) => {
    toast(`登录已过期：${error.message}`, 'error')
    if (window.location.pathname !== '/login') {
      window.location.assign('/login')
    }
  },
})

const app = createApp(App)
app.use(fcw)
app.use(router)
app.mount('#app')

// 方便在控制台调试
;(window as unknown as { __fcw: typeof fcw.fcw }).__fcw = fcw.fcw
