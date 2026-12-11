import { describe, expect, it, vi } from 'vitest'

import { createThemeManager } from '@/index'

describe('theme manager', () => {
  it('defaults to dark and persists changes', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))

    const manager = createThemeManager({ storageKey: 'theme-test' })

    expect(manager.init()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem('theme-test')).toBe('dark')

    manager.set('light')
    expect(manager.get()).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem('theme-test')).toBe('light')

    expect(manager.toggle()).toBe('dark')

    vi.unstubAllGlobals()
  })

  it('reads legacy storage keys', () => {
    localStorage.setItem('old-theme-key', 'light')

    const manager = createThemeManager({
      storageKey: 'new-theme-key',
      legacyStorageKeys: ['old-theme-key'],
    })

    expect(manager.init()).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('notifies subscribers', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))

    const manager = createThemeManager({ storageKey: 'theme-sub' })
    const listener = vi.fn()
    const unsubscribe = manager.subscribe(listener)

    manager.init()
    manager.set('light')
    unsubscribe()
    manager.set('dark')

    expect(listener.mock.calls.map((call) => call[0])).toEqual(['dark', 'light'])

    vi.unstubAllGlobals()
  })
})
