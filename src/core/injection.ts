import type { InjectionKey } from 'vue'

import type { FcwLib } from './instance'

export const FCW_INJECTION_KEY: InjectionKey<FcwLib> = Symbol('fcw-vue-lib')
