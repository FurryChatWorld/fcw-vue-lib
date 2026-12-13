import { createFcwAuthRoutes } from '@furrychatworld/fcw-vue-lib'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import DemoHome from './views/DemoHome.vue'
import MockSso from './views/MockSso.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: DemoHome,
    meta: { title: '演示首页' },
  },
  {
    path: '/mock-sso/:mode(login|register)',
    name: 'mock-sso',
    component: MockSso,
    meta: { title: '模拟 SSO' },
  },
  ...createFcwAuthRoutes(),
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : 'Demo'
  document.title = `fcw-vue-lib · ${title}`
})

export default router
