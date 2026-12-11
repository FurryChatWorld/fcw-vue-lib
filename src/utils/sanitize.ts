import DOMPurify from 'dompurify'

const globalHooks = globalThis as typeof globalThis & {
  __fcwDomPurifyAnchorHookRegistered?: boolean
}

const defaultAllowedTags = [
  'a',
  'b',
  'i',
  'em',
  'strong',
  'p',
  'br',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'img',
  'span',
  'div',
  'blockquote',
  'code',
  'pre',
]

const defaultAllowedAttrs = ['href', 'target', 'rel', 'src', 'alt', 'title', 'class', 'style']

export interface SanitizeOptions {
  /** 允许的标签，默认覆盖常用富文本标签 */
  allowedTags?: string[]
  /** 允许的属性 */
  allowedAttrs?: string[]
  /** 额外允许的属性 */
  addAttrs?: string[]
  /** 是否给 <a> 自动加 target=_blank / rel=noopener noreferrer，默认 true */
  anchorBlank?: boolean
}

function registerAnchorHookOnce() {
  if (globalHooks.__fcwDomPurifyAnchorHookRegistered) return

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' && node.hasAttribute('href')) {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }
  })

  globalHooks.__fcwDomPurifyAnchorHookRegistered = true
}

/** 净化富文本 HTML，默认只保留常用标签和属性 */
export function sanitizeHtml(content: string, options: SanitizeOptions = {}): string {
  if (!content) return ''

  if (options.anchorBlank !== false) {
    registerAnchorHookOnce()
  }

  return DOMPurify.sanitize(content, {
    ALLOWED_TAGS: options.allowedTags ?? defaultAllowedTags,
    ALLOWED_ATTR: options.allowedAttrs ?? defaultAllowedAttrs,
    ADD_ATTR: options.anchorBlank === false ? options.addAttrs : ['target', ...(options.addAttrs ?? [])],
  })
}

/** 兼容模板旧命名 */
export const sanitizeInformContent = sanitizeHtml
