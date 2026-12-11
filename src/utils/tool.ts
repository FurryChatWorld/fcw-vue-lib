/**
 * 生成指定长度的随机盐（十六进制字符串）
 * @param len 盐的长度，默认 16
 */
export function generateSalt(len = 16): string {
  const byteLength = Math.ceil(len / 2)
  const cryptoApi = globalThis.crypto
  if (!cryptoApi?.getRandomValues) {
    throw new Error('当前环境不支持 crypto.getRandomValues')
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(byteLength))
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, len)
}

/**
 * 验证邮箱是否有效
 * @returns [是否有效, 错误文案]
 */
export function validateEmail(email: string): [boolean, string] {
  if (!email) return [false, '请输入邮箱地址']
  if (!/^[a-zA-Z0-9_-]+@[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)+$/.test(email)) {
    return [false, '请输入有效的邮箱地址']
  }
  if (email.length > 255) return [false, '邮箱地址过长']
  return [true, '']
}

/**
 * 将字符串或二进制数据转换为十六进制字符串
 */
export function toHex(value: string | ArrayBuffer | Uint8Array): string {
  const bytes =
    value instanceof Uint8Array
      ? value
      : value instanceof ArrayBuffer
        ? new Uint8Array(value)
        : new TextEncoder().encode(value)

  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * 时间格式化：YYYY-M-D
 */
export function formatTimeData(timestamp: number): string {
  return formatDate(timestamp)
}

/**
 * 时间格式化，可自定义分隔符
 * @param timestamp 毫秒时间戳
 * @param separator 分隔符，默认 -
 */
export function formatDate(timestamp: number, separator = '-'): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}${separator}${date.getMonth() + 1}${separator}${date.getDate()}`
}
