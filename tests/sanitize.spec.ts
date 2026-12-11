import { describe, expect, it } from 'vitest'

import { sanitizeHtml } from '@/index'

describe('sanitize', () => {
  it('removes dangerous markup and keeps allowed tags', () => {
    const result = sanitizeHtml(
      '<p>hello <strong>FurCW</strong></p><script>alert(1)</script><img src="x" onerror="alert(1)">',
    )

    expect(result).toContain('<p>')
    expect(result).toContain('<strong>FurCW</strong>')
    expect(result).not.toContain('<script')
    expect(result).not.toContain('onerror')
  })

  it('adds target and rel to links', () => {
    const result = sanitizeHtml('<a href="https://furcw.example">link</a>')

    expect(result).toContain('target="_blank"')
    expect(result).toContain('rel="noopener noreferrer"')
  })

  it('returns empty string for empty content', () => {
    expect(sanitizeHtml('')).toBe('')
  })
})
