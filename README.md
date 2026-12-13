# @furrychatworld/fcw-vue-lib

FurCW 前端通用能力库，从 [Template-Frontend](../Template-Frontend) 中抽取：

- SSO 登录 / 注册跳转、回调验证、退出
- Axios 双实例封装、Token 自动注入、并发 401/403 只刷新一次
- Cookie / 用户资料 / SID / Token 刷新
- 腾讯云 COS 直传、STS 缓存、签名 URL 缓存
- 中国行政区划地区码
- Cookie、日期、盐、邮箱、富文本净化等工具函数
- Design Token、Element Plus 主题、基础布局与状态页样式

> 当前版本为 `0.1.0`，以私有包形式发布在 GitHub Packages。仓库内自带可运行的 demo/playground。

## 环境要求

- Node.js `^20.19.0 || >=22.12.0`
- Vue `^3.5`
- vue-router `^4.4 || ^5`
- Element Plus 可选：使用其组件时需要；库样式会覆盖其主题变量
- `cos-js-sdk-v5` 可选：只在使用 COS 上传时需要

## 安装

包名为 `@furrychatworld/fcw-vue-lib`，发布在 GitHub Packages 的私有 registry。使用前先在项目根目录创建 `.npmrc`：

```ini
@furrychatworld:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

`GITHUB_TOKEN` 需要是一个有 `read:packages` 权限的 GitHub Personal Access Token (classic)；在 GitHub Actions 中可以直接使用 `${{ secrets.GITHUB_TOKEN }}`。

```bash
npm install @furrychatworld/fcw-vue-lib
# 需要上传 COS 时再安装
npm install cos-js-sdk-v5
```

> GitHub Packages 的 npm registry 只支持小写、带 scope 的包名，因此包名是 `@furrychatworld/fcw-vue-lib`。

发布前从本仓库安装：

```bash
# 本地路径（先在库目录执行 npm install && npm run build）
npm install ../fcw-vue-lib

# 或 Git（私有仓库需要配置 SSH / GitHub 凭证；安装时自动构建）
npm install git+ssh://git@github.com:FurryChatWorld/fcw-vue-lib.git
```

## 快速开始

### 1. 在应用入口创建插件

库本身不读取 `import.meta.env`，所有环境变量由应用显式传入：

```ts
// main.ts
import { createApp } from 'vue'
import { createFcwPlugin } from '@furrychatworld/fcw-vue-lib'
import '@furrychatworld/fcw-vue-lib/styles.css'

import App from './App.vue'
import router from './router'

const fcw = createFcwPlugin({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  ssoBaseUrl: import.meta.env.VITE_SSO_BASE_URL,
  cookiePrefix: import.meta.env.VITE_COOKIE_PREFIX,
  cosCallbackUrl: import.meta.env.VITE_COS_CALLBACK_URL,
  cosUrl: import.meta.env.VITE_COS_URL,
  onError: (message) => {
    // 接入自己的消息提示，例如 ElMessage.error(message)
  },
})

const app = createApp(App)
app.use(fcw)
app.use(router)
app.mount('#app')
```

插件会：

- 通过 `provide` / `useFcw()` 提供库实例
- 挂载 `$fcw` 到全局属性
- 默认读取并应用主题
- 写入全局单例，供路由守卫等非 setup 场景使用

不使用插件时也可以手动初始化：

```ts
import { configureFcw } from '@furrychatworld/fcw-vue-lib'

configureFcw({ apiBaseUrl: '', ssoBaseUrl: 'https://sso.example.com' })
```

### 2. 注册认证页面路由

```ts
import { createFcwAuthRoutes } from '@furrychatworld/fcw-vue-lib'
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView },
    ...createFcwAuthRoutes(),
  ],
})
```

默认生成四条路由：

| 路径 | 名称 | 组件 | 作用 |
| --- | --- | --- | --- |
| `/login` | `login` | `SsoRedirect` | 获取 SID 并跳转 SSO 登录 |
| `/register` | `register` | `SsoRedirect` | 获取 SID 并跳转 SSO 注册 |
| `/callback` | `callback` | `AuthCallback` | 校验 Cookie 凭证并返回首页 |
| `/logout` | `logout` | `LogoutPage` | 调用登出接口并清理 Cookie |

可按需关闭某条路由、覆盖路径或替换组件：

```ts
createFcwAuthRoutes({
  callbackPath: '/auth/callback',
  includeRegister: false,
  titles: { callback: '正在登录' },
})
```

### 3. 使用 SSO 登录

内置页面已经覆盖大部分场景。如果需要在自定义登录页触发：

```vue
<script setup lang="ts">
import { useSsoLogin } from '@furrychatworld/fcw-vue-lib'

const { pending, error, login } = useSsoLogin()
</script>

<template>
  <button :disabled="pending" @click="login('login')">登录</button>
  <button :disabled="pending" @click="login('register')">注册</button>
</template>
```

底层函数：

```ts
import { buildSsoUrl, redirectToSso } from '@furrychatworld/fcw-vue-lib'

// 只拼接地址
const url = buildSsoUrl({
  ssoBaseUrl: 'https://sso.example.com',
  sid: 'sid-value',
  mode: 'login',
})

// 获取 SID 并跳转
const result = await redirectToSso(fcw, {
  mode: 'register',
  force: false, // 已登录时默认返回 { status: 'already-authenticated' }
})
```

跳转地址形如：

```text
${ssoBaseUrl}${ssoLoginPath}?sid=${sid}
```

`SsoRedirect` 会根据当前路径或 `?type=register` 自动判断登录 / 注册。

`AuthCallback` 的验证顺序：

1. 同时没有 `access_token` 和 `refresh_token` → 失败
2. 请求 `/auth/me` 验证凭证
3. access_token 失效但存在 refresh_token → 先刷新再验证
4. 成功 / 失败后延迟跳转首页，可通过 props 调整文案、延迟与目标路径

## 配置

`createFcwPlugin(options)`、`configureFcw(options)`、`createFcwLib(options)` 共用 `FcwLibOptions`。

### 基础

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `apiBaseUrl` | `''` | 后端 API 地址，同域部署留空 |
| `ssoBaseUrl` | `''` | SSO 服务地址，如 `https://sso.example.com` |
| `requestTimeout` | `8000` | Axios 超时，毫秒 |
| `withCredentials` | `true` | 是否携带 Cookie |
| `requestConfig` | `{}` | 透传给 Axios 的额外配置 |
| `navigate` | `window.location.assign` | 页面跳转实现，便于测试或接入 router |
| `onError` | `console.error` | 统一错误提示出口 |
| `onAuthExpired` | 跳转 `loginPath` | 刷新失败、认证彻底失效时的处理 |

### Cookie 与凭证

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `cookiePrefix` | `''` | 多应用共享父域时的前缀，最终名称为 `${prefix}_${name}` |
| `accessTokenCookie` | `access_token` | access_token 的 Cookie 名 |
| `refreshTokenCookie` | `refresh_token` | refresh_token 的 Cookie 名 |
| `cookieDays` | `7` | 客户端写入 Cookie 的有效天数 |
| `cookiePath` | `/` | 写入 Cookie 的 path |

> `cookiePrefix` 必须与后端 `COOKIE_PREFIX` 保持一致。

### 路由路径

| 选项 | 默认值 |
| --- | --- |
| `homePath` | `/` |
| `loginPath` | `/login` |
| `registerPath` | `/register` |
| `callbackPath` | `/callback` |
| `logoutPath` | `/logout` |
| `ssoLoginPath` | `/login`（拼接在 `ssoBaseUrl` 后） |
| `ssoRegisterPath` | `/register`（拼接在 `ssoBaseUrl` 后） |

### 后端接口路径

| 选项 | 默认值 |
| --- | --- |
| `sidPath` | `/api/v1/sid` |
| `refreshPath` | `/api/v1/token/refresh` |
| `logoutApiPath` | `/api/v1/logout` |
| `profilePath` | `/api/v1/user/account/auth/me` |
| `cosStsPath` | `/api/v1/images/cos_sts` |
| `cosSignedUrlPath` | `/api/v1/images/url` |
| `cosUpdatePath` | `/api/v1/images/update` |

### Token 刷新

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `refreshOnUnauthorized` | `true` | 401/403 时是否自动刷新 |
| `refreshStatusCodes` | `[401, 403]` | 触发刷新的状态码 |

### COS

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `cosUrl` | `''` | 对象访问地址，用于 `getFileUrl()` 拼接 |
| `cosCallbackUrl` | `''` | 上传回调地址；留空时使用 `apiBaseUrl` |

### 主题

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `themeStorageKey` | `fcw-theme` | localStorage key |
| `themeDefault` | `dark` | 初始主题 |

## Axios 封装

实例提供两个客户端：

| 客户端 | 注入 Token | 401/403 自动刷新 | 适用场景 |
| --- | --- | --- | --- |
| `fcw.http` | 是 | 是 | 常规业务请求 |
| `fcw.publicHttp` | 是 | 否 | 刷新、登出、COS 等不能再次触发刷新的请求 |

```ts
import { useFcw } from '@furrychatworld/fcw-vue-lib'

const { http } = useFcw()

const list = await http.get('/api/v1/items', {
  params: { page: 1 },
})

await http.post('/api/v1/items', { name: 'demo' })
```

响应拦截器会直接返回 `response.data`。如果后端使用 `{ data: ... }` 包装，可自行解包：

```ts
import { unwrapData } from '@furrychatworld/fcw-vue-lib'

const body = await http.get('/api/v1/items')
const list = unwrapData<Item[]>(body)
```

### 单次请求开关

```ts
// 不携带 Authorization
await http.get('/api/public', { skipAuthHeader: true })

// 遇到 401/403 不自动刷新（例如登录校验）
await http.get('/api/v1/user/account/auth/me', { skipAuthRefresh: true })
```

### 并发刷新

多个请求同时收到 401/403 时，只会发起一次刷新：

1. 第一个请求进入刷新流程
2. 其余请求进入等待队列
3. 刷新成功后统一用新 Token 重放
4. 刷新失败则清空凭证、触发 `onAuthExpired`，并拒绝所有等待请求

刷新请求使用独立 Axios 实例，不会注入 Token，也不会再次触发刷新。

### 错误对象

```ts
import { getErrorMessage, isFcwRequestError } from '@furrychatworld/fcw-vue-lib'

try {
  await http.get('/api/v1/items')
} catch (error) {
  if (isFcwRequestError(error)) {
    console.log(error.status, error.code, error.detail, error.data)
  }
  console.log(getErrorMessage(error, '加载失败'))
}
```

`FcwRequestError` 保留 `status`、`code`、`detail`、`data`、`raw` 字段，并兼容：

- `{ detail: "..." }`
- `{ message: "..." }`
- `{ data: { detail: "..." } }`
- Axios 自身的错误对象

## 鉴权 API

```ts
const { auth, cookies, options } = useFcw()

const sid = await auth.getSid()
const token = await auth.refresh()
const profile = await auth.getProfile()
const ok = await auth.logout()

cookies.get(options.accessTokenCookie)
```

| 方法 | 说明 |
| --- | --- |
| `auth.getSid()` | 请求 `sidPath`，返回 `sid` |
| `auth.refresh()` | 刷新并写入新的 access_token |
| `auth.getProfile<T>()` | 请求当前用户资料 |
| `auth.logout()` | 调用登出接口并清理本地 Token |

`useLogout()` 提供响应式的 `pending` / `error`：

```ts
const { pending, logout } = useLogout()
await logout()
```

> `auth.logout()` 会在 `finally` 中清理本地 Token，因此即使后端登出接口失败，本地也不会保留半登录状态；返回值与内置 `LogoutPage` 的“成功 / 失败”状态仍以后端结果为准。

## COS

```bash
npm install cos-js-sdk-v5
```

```ts
const { cos } = useFcw()

const url = await cos.upload(file, 'avatar', {
  onProgress: (percent) => console.log(percent),
})
```

| 方法 | 说明 |
| --- | --- |
| `cos.getSts(type)` | 获取并缓存 STS 临时凭证，默认类型 `avatar` |
| `cos.upload(file, type?, options?)` | 直传文件，返回 COS 对象地址 |
| `cos.getFileUrl(keyOrUrl)` | 拼接 `cosUrl`；完整 URL / data / blob 原样返回 |
| `cos.resolveUrl(url, expires?)` | 换取签名访问地址，默认 3600 秒 |
| `cos.clearStsCache()` | 清空 STS 缓存 |
| `cos.clearUrlCache()` | 清空签名 URL 缓存 |

上传时库会：

- 在 STS 过期前 60 秒内复用缓存
- 动态 `import('cos-js-sdk-v5')`，未使用 COS 的站点不会加载 SDK
- 自动拼接上传类型前缀与文件名
- 携带 `x-cos-callback-url`、`x-cos-callback-headers`、`x-cos-callback-body`
- 签名 URL 命中缓存时直接返回，失败时回退原地址

后端 STS 响应约定：

```json
{
  "data": {
    "bucket": "example-1250000000",
    "region": "ap-shanghai",
    "key": "avatar/",
    "startTime": 1700000000,
    "expiredTime": 1700003600,
    "credentials": {
      "tmpSecretId": "...",
      "tmpSecretKey": "...",
      "sessionToken": "..."
    }
  }
}
```

## 地区码

```ts
import {
  regions,
  findRegion,
  getRegionLabel,
  getRegionPath,
  flattenRegions,
  isProvince,
} from '@furrychatworld/fcw-vue-lib'

getRegionLabel('330100') // 杭州市
getRegionPath('330100').map((item) => item.label) // ['浙江省', '杭州市']
isProvince('330000') // true
flattenRegions().length // 含省、市两级的扁平列表
```

`regions` 为省 / 市两级树，value 使用国标行政区划代码。直辖市没有下级节点时，由业务侧自行处理占位项。

## 工具函数

### Cookie

```ts
import { createCookieStore, getCookie, setCookie, deleteCookie } from '@furrychatworld/fcw-vue-lib'

const cookies = createCookieStore({ prefix: 'furcw', days: 7 })
cookies.set('access_token', 'token')
cookies.get('access_token')

// 无全局配置的快捷方法
getCookie('access_token')
setCookie('access_token', 'token', { days: 1 })
deleteCookie('access_token')
```

`fcw.cookies` 已绑定 `cookiePrefix` / `cookieDays` / `cookiePath`，业务中优先使用它。

### 其他

```ts
import {
  formatDate,
  formatTimeData,
  generateSalt,
  toHex,
  validateEmail,
  sanitizeHtml,
} from '@furrychatworld/fcw-vue-lib'

generateSalt(16) // 16 位十六进制随机盐
validateEmail('hello@furcw.com') // [true, '']
toHex('FurCW') // 4675724357
formatDate(Date.now()) // 2026-12-11
sanitizeHtml('<p>hello</p><script>alert(1)</script>') // 只保留安全标签
```

- `validateEmail` 返回 `[是否有效, 错误文案]`
- `sanitizeHtml` 基于 DOMPurify，默认给链接加 `target="_blank"` 与 `rel="noopener noreferrer"`
- `sanitizeInformContent` 是 `sanitizeHtml` 的兼容别名

### 主题

```ts
const { theme, set, toggle } = useTheme()

toggle()
set('light')
```

非组件场景：

```ts
import { getTheme, initTheme, setTheme, toggleTheme, createThemeManager } from '@furrychatworld/fcw-vue-lib'

initTheme()
setTheme('light')
toggleTheme()
getTheme()
```

主题管理器会将 `data-theme="dark|light"` 写到 `<html>`，并持久化到 `localStorage`。切换优先使用 View Transition 圆形扩散动画，不支持时降级为颜色渐变。

## 样式

```ts
import '@furrychatworld/fcw-vue-lib/styles.css'
```

样式包含五部分：

| 文件 | 内容 |
| --- | --- |
| `tokens.css` | 颜色、表面、文本、圆角、布局变量；深色 / 浅色双主题 |
| `base.css` | reset、字体、选中色、骨架屏、主题切换过渡、`.sr-only` |
| `layout.css` | `.app-container`、`.page-container`、`.page-head`、`.line-card` 等 |
| `element-plus.css` | Element Plus 主题变量与常用组件适配 |
| `components.css` | `.fcw-state-page`、`.fcw-state-card`、`.fcw-spinner` 等内置状态页样式 |

常用 CSS 变量：

```css
var(--accent)        /* 主题蓝 */
var(--ink)           /* 主文本 */
var(--ink-2)         /* 次文本 */
var(--paper)         /* 页面背景 */
var(--surface)       /* 卡片表面 */
var(--line)          /* 边框 */
var(--radius)        /* 大圆角 */
var(--radius-control)/* 控件圆角 */
var(--max)           /* 内容最大宽度 */
```

发布产物只包含汇总后的 `fcw-vue-lib.css`；如需自定义主题，覆盖 `tokens.css` 中对应的 CSS 变量，或在应用样式后追加自己的 `:root[data-theme='light']` 规则。

## 本地 Demo

```bash
npm install
npm run demo
```

打开 `http://127.0.0.1:5180/`。Demo 由 Vite 中间件提供 mock 后端，可以体验：

- SSO 登录 / 注册 → Mock SSO 授权 → 回调验证 → 显示用户资料
- 模拟 access_token 过期后并发 3 个请求，只刷新 1 次
- COS 地址拼接、签名 URL、STS 字段解析
- 省 / 市联动与地区码
- 工具函数
- 深色 / 浅色主题切换
- 退出登录并清理凭证

Demo 源码位于 `demo/`，可作为接入参考。

## 开发与构建

```bash
npm run type-check   # vue-tsc 类型检查
npm run test         # Vitest（jsdom）
npm run build        # 类型检查 + 库构建
npm run build-only   # 只构建
```

产物：

```text
dist/
  fcw-vue-lib.js      # ESM
  fcw-vue-lib.css
  index.d.ts
  ...                 # 类型声明
```

`vue`、`vue-router` 为 peerDependency；`axios`、`dompurify` 为运行时依赖；`cos-js-sdk-v5` 为可选 peer。

## 发布到 GitHub Packages

包版本为 `0.1.0`，`publishConfig` 已指向 GitHub Packages：

```json
{
  "publishConfig": {
    "access": "restricted",
    "registry": "https://npm.pkg.github.com"
  }
}
```

仓库根目录的 `.npmrc` 已配置 scope 映射。本地发布需要 PAT（classic，具备 `write:packages`）并写入认证信息：

```bash
npm run build
npm publish --dry-run   # 先检查包内容
npm publish             # 发布到 GitHub Packages
```

推荐使用 `.github/workflows/publish.yml` 手动发布：

- 使用 `GITHUB_TOKEN` 认证，无需额外配置 `NPM_TOKEN`
- 需要 `packages: write` 权限
- 默认 `dry_run=true`，确认无误后将 `dry_run` 设为 `false`
- 发布后包页面：`https://github.com/FurryChatWorld/fcw-vue-lib/pkgs/npm/fcw-vue-lib`

`files` 只包含 `dist` 与 `README.md`，版本号与 `package.json` 保持一致。

## 从 Template-Frontend 迁移

| Template-Frontend | fcw-vue-lib |
| --- | --- |
| `src/api/_service.ts` | `fcw.http` / `fcw.publicHttp` / `createHttpClients` |
| `src/api/login.ts` | `fcw.auth.getSid()` / `refresh()` / `logout()`，`redirectToSso()` |
| `src/api/account.ts` | `fcw.auth.getProfile()` |
| `src/api/cos.ts` | `fcw.cos.upload()` / `getFileUrl()` / `resolveUrl()` / `getSts()` |
| `src/utils/authSession.ts` | `saveAuthSession()` / `getAuthSession()` / `clearAuthSession()` |
| `src/utils/cookie.ts` | `createCookieStore()` / `getCookie()` / `setCookie()` / `deleteCookie()` |
| `src/utils/regions.ts` | `regions` / `findRegion()` / `getRegionPath()` / `getRegionLabel()` |
| `src/utils/sanitize.ts` | `sanitizeHtml()` / `sanitizeInformContent()` |
| `src/utils/theme.ts` | `useTheme()` / `createThemeManager()` / `initTheme()` |
| `src/utils/tool.ts` | `generateSalt()` / `validateEmail()` / `toHex()` / `formatDate()` |
| `src/views/toSSO.vue` | `SsoRedirect` 或 `createFcwAuthRoutes()` |
| `src/views/account/callback.vue` | `AuthCallback` |
| `src/views/logout.vue` | `LogoutPage` |
| `src/styles/global.css` | `@furrychatworld/fcw-vue-lib/styles.css` 与 CSS 变量 |
| `src/main.ts` 中的 `globalConfig` / `initTheme` | `createFcwPlugin({ ... })` |

迁移时把 `import.meta.env` 的读取留在应用入口，库不依赖应用构建环境。

## 已知事项

- `cos-js-sdk-v5` 作为 devDependency 时，`npm audit` 仍可能报告其传递依赖 `fast-xml-parser` 的低 / 中危问题（已在 `overrides` 中升级到 4.5.7）；生产消费者不安装该包，`npm audit --omit=dev` 为 0。
- 库按 ESM 输出，不提供 CJS 构建。
- 包当前为私有项目使用，`license` 为 `UNLICENSED`。
