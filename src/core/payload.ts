/** 解开 `{ data: ... }` 形态的后端响应，同时兼容直接返回 */
export function unwrapData<T>(payload: unknown): T {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if ('data' in record && record.data !== undefined) {
      return record.data as T
    }
  }

  return payload as T
}
