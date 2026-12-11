import { isAxiosError } from 'axios'

export interface FcwRequestErrorInit {
  status?: number
  code?: string
  detail?: string
  data?: unknown
  raw?: unknown
}

/** 统一的请求错误对象，保留后端 detail / HTTP 状态码 / 原始错误 */
export class FcwRequestError extends Error {
  readonly status?: number
  readonly code?: string
  readonly detail?: string
  readonly data?: unknown
  readonly raw: unknown

  constructor(message: string, init: FcwRequestErrorInit = {}) {
    super(message)
    this.name = 'FcwRequestError'
    this.status = init.status
    this.code = init.code
    this.detail = init.detail
    this.data = init.data
    this.raw = init.raw
  }
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** 把 Axios / 未知异常统一转换成 FcwRequestError */
export function toFcwRequestError(error: unknown): FcwRequestError {
  if (error instanceof FcwRequestError) return error

  if (isAxiosError(error)) {
    const data = error.response?.data
    const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : undefined
    const envelope =
      record?.data && typeof record.data === 'object' ? (record.data as Record<string, unknown>) : undefined

    const detail =
      readString(record?.detail) ??
      readString(record?.message) ??
      readString(envelope?.detail) ??
      readString(envelope?.message)

    const code = readString(record?.code) ?? readString(envelope?.code) ?? error.code

    return new FcwRequestError(detail ?? error.message ?? '请求失败', {
      status: error.response?.status,
      code,
      detail,
      data,
      raw: error,
    })
  }

  if (error instanceof Error) {
    return new FcwRequestError(error.message, { raw: error })
  }

  if (typeof error === 'string') {
    return new FcwRequestError(error, { raw: error })
  }

  return new FcwRequestError('请求失败', { raw: error })
}

export function isFcwRequestError(error: unknown): error is FcwRequestError {
  return error instanceof FcwRequestError
}

/** 提取适合展示给用户的错误文案 */
export function getErrorMessage(error: unknown, fallback = '操作失败，请稍后重试'): string {
  const normalized = toFcwRequestError(error)
  return normalized.message || fallback
}
