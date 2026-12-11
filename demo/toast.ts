import { ref } from 'vue'

export type ToastType = 'info' | 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  type: ToastType
}

export const toasts = ref<ToastItem[]>([])

let seed = 0

export function toast(message: string, type: ToastType = 'info'): void {
  const id = ++seed
  toasts.value.push({ id, message, type })

  setTimeout(() => {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }, 3200)
}
