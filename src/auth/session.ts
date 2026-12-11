const AUTH_SESSION_KEY = 'fcw_sso_auth_session'

export interface AuthSession {
  sid: string
  account: string
  srpSessionId: string
}

function storageAvailable(): boolean {
  return typeof sessionStorage !== 'undefined'
}

export function saveAuthSession(session: AuthSession, storageKey = AUTH_SESSION_KEY): void {
  if (!storageAvailable()) return
  sessionStorage.setItem(storageKey, JSON.stringify(session))
}

export function getAuthSession(storageKey = AUTH_SESSION_KEY): AuthSession | null {
  if (!storageAvailable()) return null

  const raw = sessionStorage.getItem(storageKey)
  if (!raw) return null

  try {
    const session = JSON.parse(raw) as Partial<AuthSession>
    if (!session.sid || !session.account || !session.srpSessionId) return null

    return {
      sid: session.sid,
      account: session.account,
      srpSessionId: session.srpSessionId,
    }
  } catch {
    clearAuthSession(storageKey)
    return null
  }
}

export function clearAuthSession(storageKey = AUTH_SESSION_KEY): void {
  if (!storageAvailable()) return
  sessionStorage.removeItem(storageKey)
}

export { AUTH_SESSION_KEY }
