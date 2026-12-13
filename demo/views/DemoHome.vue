<template>
  <div class="page-container">
    <header class="page-head">
      <div>
        <span class="eyebrow">fcw-vue-lib</span>
        <h1>通用能力演示</h1>
        <p class="page-desc">
          这个 demo 由 Vite 中间件提供模拟后端，可以完整体验 SSO 跳转、回调、Cookie 凭证、并发 401
          无感刷新、地区码与 COS 地址处理。
        </p>
      </div>
      <div class="demo-badge">Mock API · 本地可跑</div>
    </header>

    <div class="demo-grid">
      <!-- 登录 / Token -->
      <section class="demo-card line-card">
        <div class="demo-card__head">
          <h2 class="section-title">SSO 登录与 Token 轮换</h2>
          <span class="demo-tag" :class="accessToken ? 'is-on' : 'is-off'">
            {{ accessToken ? '已登录' : '未登录' }}
          </span>
        </div>

        <dl class="demo-kv">
          <div>
            <dt>access_token</dt>
            <dd><code>{{ accessToken || '—' }}</code></dd>
          </div>
          <div>
            <dt>refresh_token</dt>
            <dd><code>{{ refreshToken || '—' }}</code></dd>
          </div>
          <div>
            <dt>刷新次数</dt>
            <dd><code>{{ refreshCount }}</code></dd>
          </div>
        </dl>

        <div class="demo-actions">
          <RouterLink class="demo-btn" to="/login">SSO 登录</RouterLink>
          <RouterLink class="demo-btn" to="/register">SSO 注册</RouterLink>
          <button class="demo-btn" type="button" @click="simulateExpired">
            模拟 access_token 过期
          </button>
          <button class="demo-btn demo-btn--primary" type="button" :disabled="busy" @click="runConcurrent">
            并发请求 ×3（触发一次刷新）
          </button>
          <button class="demo-btn" type="button" @click="loadProfile">获取资料</button>
          <button class="demo-btn demo-btn--ghost" type="button" @click="clearTokens">清空凭证</button>
        </div>

        <p v-if="authResult" class="demo-result">{{ authResult }}</p>
        <pre v-if="profile" class="demo-code">{{ JSON.stringify(profile, null, 2) }}</pre>
      </section>

      <!-- COS -->
      <section class="demo-card line-card">
        <h2 class="section-title">COS 地址与签名</h2>
        <p class="demo-note">
          上传接口需要真实的后端 STS 与腾讯云 COS；demo 只演示地址拼接、签名 URL 与 STS 字段解析。
        </p>

        <label class="demo-field">
          <span>对象 key</span>
          <input v-model="cosKey" type="text" placeholder="avatar/demo.jpg" />
        </label>

        <dl class="demo-kv">
          <div>
            <dt>访问地址</dt>
            <dd><code>{{ fileUrl }}</code></dd>
          </div>
          <div>
            <dt>签名地址</dt>
            <dd><code>{{ signedUrl || '点击下方按钮生成' }}</code></dd>
          </div>
          <div>
            <dt>STS</dt>
            <dd><code>{{ stsText }}</code></dd>
          </div>
        </dl>

        <div class="demo-actions">
          <button class="demo-btn" type="button" @click="resolveSignedUrl">解析签名 URL</button>
          <button class="demo-btn" type="button" @click="fetchSts">获取 STS</button>
          <button class="demo-btn demo-btn--ghost" type="button" @click="triggerError">
            触发 404 错误
          </button>
        </div>
      </section>

      <!-- 地区码 -->
      <section class="demo-card line-card">
        <h2 class="section-title">地区码</h2>

        <div class="demo-row">
          <label class="demo-field">
            <span>省份</span>
            <select v-model="province">
              <option v-for="item in regions" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
          </label>

          <label class="demo-field">
            <span>城市</span>
            <select v-model="city" :disabled="cities.length === 0">
              <option value="">（直辖市 / 暂无下级）</option>
              <option v-for="item in cities" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
          </label>
        </div>

        <p class="demo-result">
          选择路径：{{ regionPathLabels }}（编码 {{ city || province }}）
        </p>
      </section>

      <!-- 工具 -->
      <section class="demo-card line-card">
        <h2 class="section-title">工具函数</h2>

        <label class="demo-field">
          <span>邮箱校验 validateEmail</span>
          <input v-model="email" type="email" />
        </label>
        <p class="demo-result" :class="{ 'is-error': !emailValid }">
          {{ emailMessage }}
        </p>

        <dl class="demo-kv">
          <div>
            <dt>generateSalt(16)</dt>
            <dd><code>{{ salt }}</code></dd>
          </div>
          <div>
            <dt>toHex('FurCW')</dt>
            <dd><code>{{ hexSample }}</code></dd>
          </div>
          <div>
            <dt>formatDate(now)</dt>
            <dd><code>{{ dateSample }}</code></dd>
          </div>
        </dl>

        <div class="demo-actions">
          <button class="demo-btn" type="button" @click="salt = generateSalt(16)">重新生成盐</button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  findRegion,
  formatDate,
  generateSalt,
  getErrorMessage,
  getRegionPath,
  regions,
  toHex,
  useFcw,
  validateEmail,
  type FcwUserProfile,
} from '@furrychatworld/fcw-vue-lib'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { toast } from '../toast'

const fcw = useFcw()

const accessToken = ref('')
const refreshToken = ref('')
const refreshCount = ref(0)
const busy = ref(false)
const authResult = ref('')
const profile = ref<FcwUserProfile | null>(null)

const cosKey = ref('avatar/demo.jpg')
const signedUrl = ref('')
const stsText = ref('未获取')

const province = ref('330000')
const city = ref('330100')

const email = ref('hello@furcw.com')
const salt = ref(generateSalt(16))

const fileUrl = computed(() => fcw.cos.getFileUrl(cosKey.value))
const cities = computed(() => findRegion(province.value)?.children ?? [])
const regionPathLabels = computed(() =>
  getRegionPath(city.value || province.value)
    .map((item) => item.label)
    .join(' / ') || '—',
)
const hexSample = toHex('FurCW')
const dateSample = formatDate(Date.now())

const emailCheck = computed(() => validateEmail(email.value))
const emailValid = computed(() => emailCheck.value[0])
const emailMessage = computed(() => emailCheck.value[1])

watch(province, () => {
  const first = findRegion(province.value)?.children?.[0]
  city.value = first?.value ?? ''
})

function syncTokens() {
  accessToken.value = fcw.cookies.get(fcw.options.accessTokenCookie) ?? ''
  refreshToken.value = fcw.cookies.get(fcw.options.refreshTokenCookie) ?? ''
}

async function updateRefreshCount() {
  try {
    const data = await fcw.publicHttp.get<{ count: number }>('/api/v1/debug/refresh-count')
    refreshCount.value = data.count
  } catch {
    refreshCount.value = 0
  }
}

function simulateExpired() {
  fcw.cookies.set(fcw.options.accessTokenCookie, 'expired')
  syncTokens()
  authResult.value = 'access_token 已被改为 expired，下一次请求会触发无感刷新。'
  toast('已模拟 access_token 过期', 'info')
}

async function runConcurrent() {
  busy.value = true
  authResult.value = ''

  try {
    const results = await Promise.all(
      [1, 2, 3].map(() => fcw.http.get<{ data?: { nickname?: string } }>('/api/v1/user/account/auth/me')),
    )
    authResult.value = `3 个并发请求全部成功：${results.map((item) => item.data?.nickname ?? 'OK').join('、')}`
    toast('并发请求成功，Token 已刷新', 'success')
  } catch (error) {
    authResult.value = getErrorMessage(error, '并发请求失败')
    fcw.options.onError(authResult.value, error)
  } finally {
    busy.value = false
    syncTokens()
    await updateRefreshCount()
  }
}

async function loadProfile() {
  try {
    profile.value = await fcw.auth.getProfile()
    toast('已获取用户资料', 'success')
  } catch (error) {
    fcw.options.onError(getErrorMessage(error, '获取用户资料失败'), error)
  } finally {
    syncTokens()
  }
}

function clearTokens() {
  fcw.cookies.delete(fcw.options.accessTokenCookie)
  fcw.cookies.delete(fcw.options.refreshTokenCookie)
  profile.value = null
  authResult.value = '本地凭证已清空。'
  syncTokens()
  toast('已清空本地凭证', 'info')
}

async function resolveSignedUrl() {
  signedUrl.value = await fcw.cos.resolveUrl(fileUrl.value)
}

async function fetchSts() {
  try {
    const sts = await fcw.cos.getSts('avatar')
    stsText.value = `${sts.bucket} / ${sts.region} / 过期 ${new Date(sts.expiredTime * 1000).toLocaleTimeString()}`
    toast('STS 获取成功（临时密钥已隐藏）', 'success')
  } catch (error) {
    stsText.value = '获取失败'
    fcw.options.onError(getErrorMessage(error, '获取 STS 失败'), error)
  }
}

async function triggerError() {
  try {
    await fcw.http.get('/api/v1/not-found')
  } catch (error) {
    const message = getErrorMessage(error, '未知错误')
    authResult.value = message
    fcw.options.onError(message, error)
  }
}

onMounted(async () => {
  syncTokens()
  await updateRefreshCount()

  if (accessToken.value) {
    await loadProfile()
  }
})
</script>
