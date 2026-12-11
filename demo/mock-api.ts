import type { Plugin } from 'vite'

const ACCESS_TOKEN = 'demo-access'
const REFRESH_TOKEN = 'demo-refresh'

function cookie(name: string, value: string, maxAge = 3600): string {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax`
}

function readToken(header: string | undefined): string {
  return header?.startsWith('Bearer ') ? header.slice(7) : ''
}

/**
 * demo 专用模拟后端：
 * - 提供 SID / 用户资料 / 刷新 / 登出 / COS STS / 签名 URL
 * - 刷新接口延迟 250ms，用于演示并发 401 只触发一次刷新
 */
export function fcwDemoMockPlugin(): Plugin {
  let refreshCount = 0

  return {
    name: 'fcw-demo-mock-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/')) {
          next()
          return
        }

        const send = (status: number, body: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify(body))
        }

        const token = readToken(req.headers.authorization)
        const route = `${req.method ?? 'GET'} ${url.pathname}`

        switch (route) {
          case 'GET /api/v1/sid':
            send(200, { data: { sid: 'demo-sid' } })
            return

          case 'POST /api/v1/token/refresh':
            refreshCount += 1
            setTimeout(() => {
              res.setHeader('Set-Cookie', cookie('access_token', ACCESS_TOKEN))
              send(200, { access_token: ACCESS_TOKEN })
            }, 250)
            return

          case 'GET /api/v1/user/account/auth/me':
            if (token !== ACCESS_TOKEN) {
              send(401, { detail: '登录已过期，请刷新 Token' })
              return
            }
            send(200, {
              data: {
                id: 1,
                account: 'demo',
                nickname: 'FurCW Demo',
                email: 'demo@furcw.example',
                region: '330100',
              },
            })
            return

          case 'POST /api/v1/logout':
            res.setHeader('Set-Cookie', [cookie('access_token', '', 0), cookie('refresh_token', '', 0)])
            send(200, { data: { status: true } })
            return

          case 'GET /api/v1/images/cos_sts': {
            const now = Math.floor(Date.now() / 1000)
            send(200, {
              data: {
                bucket: 'demo-bucket',
                region: 'ap-shanghai',
                key: url.searchParams.get('type') === 'banners' ? 'banners/' : 'avatar/',
                startTime: now,
                expiredTime: now + 3600,
                credentials: {
                  tmpSecretId: 'demo-secret-id',
                  tmpSecretKey: 'demo-secret-key',
                  sessionToken: 'demo-session-token',
                },
              },
            })
            return
          }

          case 'GET /api/v1/images/url': {
            const path = url.searchParams.get('path') ?? ''
            const expires = url.searchParams.get('expires') ?? '3600'
            send(200, {
              data: {
                url: `https://signed.example.com/${path}?expires=${expires}&sign=demo`,
              },
            })
            return
          }

          case 'GET /api/v1/debug/refresh-count':
            send(200, { count: refreshCount })
            return

          default:
            send(404, { detail: `Mock API 未实现：${route}` })
        }
      })
    },
  }
}
