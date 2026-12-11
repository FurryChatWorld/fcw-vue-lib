import type { FcwHttpClient } from '../core/http'
import type { ResolvedFcwOptions } from '../core/options'
import { FcwRequestError, toFcwRequestError } from '../core/errors'
import { unwrapData } from '../core/payload'
import type { CookieStore } from '../utils/cookie'

export interface CosSts {
  bucket: string
  region: string
  key: string
  tmpSecretId: string
  tmpSecretKey: string
  sessionToken: string
  startTime: number
  expiredTime: number
}

export interface CosUploadOptions {
  /** 上传进度（0-100） */
  onProgress?: (percent: number) => void
  /** 自定义文件名；默认时间戳 + 随机串 + 扩展名 */
  filename?: string
  /** 覆盖 Content-Type */
  contentType?: string
}

export interface FcwCosApi {
  /** 获取并缓存指定类型的 STS 临时凭证 */
  getSts(type?: string): Promise<CosSts>
  /**
   * 直传文件到 COS，返回对象公网地址
   * @param type 上传类型，决定 STS 的类型与对象前缀，默认 avatar
   */
  upload(file: File | Blob, type?: string, options?: CosUploadOptions): Promise<string>
  /** 将对象 key 拼成访问地址；已是完整 URL 时原样返回 */
  getFileUrl(keyOrUrl: string): string
  /** 把 COS 地址换成带签名的临时访问地址 */
  resolveUrl(url: string, expires?: number): Promise<string>
  clearStsCache(): void
  clearUrlCache(): void
}

interface CosInstance {
  putObject(options: Record<string, unknown>, callback: (error: unknown) => void): void
}

type CosConstructor = new (options: Record<string, unknown>) => CosInstance

const DEFAULT_UPLOAD_TYPE = 'avatar'
const STS_SAFETY_WINDOW = 60

let cosConstructorPromise: Promise<CosConstructor> | null = null

async function loadCosConstructor(): Promise<CosConstructor> {
  if (!cosConstructorPromise) {
    cosConstructorPromise = import('cos-js-sdk-v5').then((module) => {
      const candidate =
        (module as unknown as { default?: CosConstructor }).default ??
        (module as unknown as CosConstructor)
      return candidate
    })
  }

  return cosConstructorPromise
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function normalizeSts(payload: unknown): CosSts {
  const data = unwrapData<Record<string, unknown>>(payload)
  const credentials =
    data?.credentials && typeof data.credentials === 'object'
      ? (data.credentials as Record<string, unknown>)
      : undefined

  const bucket = readString(data?.bucket)
  const region = readString(data?.region)
  const key = readString(data?.key) ?? ''
  const tmpSecretId = readString(credentials?.tmpSecretId)
  const tmpSecretKey = readString(credentials?.tmpSecretKey)
  const sessionToken = readString(credentials?.sessionToken)

  if (!bucket || !region || !tmpSecretId || !tmpSecretKey || !sessionToken) {
    throw new FcwRequestError('获取 COS 临时凭证失败：响应字段不完整', { data: payload })
  }

  const now = Math.floor(Date.now() / 1000)

  return {
    bucket,
    region,
    key,
    tmpSecretId,
    tmpSecretKey,
    sessionToken,
    startTime: typeof data?.startTime === 'number' ? data.startTime : now,
    expiredTime: typeof data?.expiredTime === 'number' ? data.expiredTime : now + 3600,
  }
}

function buildFilename(file: File | Blob): string {
  const named = file as File
  if (typeof named.name === 'string' && named.name.includes('.')) {
    const ext = named.name.split('.').pop()
    if (ext) return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext.toLowerCase()}`
  }

  const mimeExtensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
  }

  const ext = mimeExtensions[file.type] ?? 'jpg'
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
}

function joinKey(prefix: string, filename: string): string {
  if (!prefix) return filename
  return `${prefix.replace(/\/+$/, '')}/${filename.replace(/^\/+/, '')}`
}

function extractCosKey(fullUrl: string): string {
  try {
    return new URL(fullUrl).pathname.replace(/^\//, '')
  } catch {
    return fullUrl
  }
}

export function createCosApi(
  options: ResolvedFcwOptions,
  cookies: CookieStore,
  publicHttp: FcwHttpClient,
): FcwCosApi {
  const stsCache = new Map<string, CosSts>()
  const clientCache = new Map<string, Promise<CosInstance>>()
  const signedUrlCache = new Map<string, { url: string; expires: number }>()

  const getSts = async (type = DEFAULT_UPLOAD_TYPE): Promise<CosSts> => {
    const cached = stsCache.get(type)
    if (cached && Date.now() / 1000 < cached.expiredTime - STS_SAFETY_WINDOW) {
      return cached
    }

    const payload = await publicHttp.get<unknown>(options.cosStsPath, { params: { type } })
    const sts = normalizeSts(payload)
    stsCache.set(type, sts)
    return sts
  }

  const getClient = (type: string): Promise<CosInstance> => {
    const cached = clientCache.get(type)
    if (cached) return cached

    const client = loadCosConstructor().then(
      (Cos) =>
        new Cos({
          getAuthorization: (
            _options: unknown,
            callback: (authorization: Record<string, unknown>) => void,
          ) => {
            getSts(type)
              .then((sts) => {
                callback({
                  TmpSecretId: sts.tmpSecretId,
                  TmpSecretKey: sts.tmpSecretKey,
                  XCosSecurityToken: sts.sessionToken,
                  StartTime: sts.startTime,
                  ExpiredTime: sts.expiredTime,
                })
              })
              .catch((error) => {
                console.error('[fcw-vue-lib] 获取 COS STS 凭证失败', error)
                callback({})
              })
          },
        }),
    )

    client.catch(() => {
      clientCache.delete(type)
    })

    clientCache.set(type, client)
    return client
  }

  const upload = async (
    file: File | Blob,
    type = DEFAULT_UPLOAD_TYPE,
    uploadOptions: CosUploadOptions = {},
  ): Promise<string> => {
    const sts = await getSts(type)
    const client = await getClient(type)

    const filename = uploadOptions.filename ?? buildFilename(file)
    const key = joinKey(sts.key, filename)
    const fileUrl = `https://${sts.bucket}.cos.${sts.region}.myqcloud.com/${key}`

    const callbackBase = (options.cosCallbackUrl || options.apiBaseUrl).replace(/\/+$/, '')
    const callbackPath = options.cosUpdatePath.startsWith('/')
      ? options.cosUpdatePath
      : `/${options.cosUpdatePath}`
    const callbackUrl = `${callbackBase}${callbackPath}`
    const token = cookies.get(options.accessTokenCookie) ?? ''

    return new Promise<string>((resolve, reject) => {
      client.putObject(
        {
          Bucket: sts.bucket,
          Region: sts.region,
          Key: key,
          Body: file,
          ContentType: uploadOptions.contentType || file.type || 'application/octet-stream',
          Headers: {
            'x-cos-callback-url': callbackUrl,
            'x-cos-callback-headers': JSON.stringify(
              token ? { Authorization: `Bearer ${token}` } : {},
            ),
            'x-cos-callback-body': JSON.stringify({
              file: fileUrl,
              type,
              time: Math.floor(Date.now() / 1000),
              token,
            }),
          },
          onProgress: (progress: { percent?: number }) => {
            const percent = Math.floor((progress.percent ?? 0) * 100)
            uploadOptions.onProgress?.(Math.min(100, Math.max(0, percent)))
          },
        },
        (error) => {
          if (error) {
            reject(toFcwRequestError(error))
            return
          }
          resolve(fileUrl)
        },
      )
    })
  }

  const getFileUrl = (keyOrUrl: string): string => {
    if (!keyOrUrl) return ''
    if (/^(https?:)?\/\//i.test(keyOrUrl) || keyOrUrl.startsWith('data:') || keyOrUrl.startsWith('blob:')) {
      return keyOrUrl
    }

    const base = options.cosUrl.replace(/\/+$/, '')
    return base ? `${base}/${keyOrUrl.replace(/^\/+/, '')}` : keyOrUrl
  }

  const resolveUrl = async (url: string, expires = 3600): Promise<string> => {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) return url

    const cached = signedUrlCache.get(url)
    if (cached && Date.now() < cached.expires) return cached.url

    const key = extractCosKey(url)

    try {
      const payload = await publicHttp.get<unknown>(options.cosSignedUrlPath, {
        params: { path: key, expires },
      })
      const data = unwrapData<{ url?: unknown }>(payload)
      const signed = readString(data?.url)

      if (signed) {
        signedUrlCache.set(url, {
          url: signed,
          expires: Date.now() + expires * 1000 - 60_000,
        })
        return signed
      }
    } catch {
      // 签名地址获取失败时回退为原地址
    }

    return url
  }

  return {
    getSts,
    upload,
    getFileUrl,
    resolveUrl,
    clearStsCache: () => stsCache.clear(),
    clearUrlCache: () => signedUrlCache.clear(),
  }
}
