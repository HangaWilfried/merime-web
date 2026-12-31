import type { AuthControllerGetSessionResponse } from '@/shared/api/generated/types.gen'

const POST_AUTH_REDIRECT_KEY = 'merime:post-auth-redirect'
const EXCLUDED_PATHS = new Set(['/connexion', '/session/preparation'])

function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//')) {
    return false
  }
  const pathname = path.split('?')[0]?.split('#')[0] ?? ''
  return !EXCLUDED_PATHS.has(pathname)
}

export function setPostAuthRedirect(path: string): void {
  if (typeof window === 'undefined' || !isSafeInternalPath(path)) {
    return
  }
  try {
    window.sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, path)
  } catch {
    // Ignore storage failures in restricted browser modes.
  }
}

export function consumePostAuthRedirect(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.sessionStorage.getItem(POST_AUTH_REDIRECT_KEY)
    window.sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
    if (raw && isSafeInternalPath(raw)) {
      return raw
    }
    return null
  } catch {
    return null
  }
}

export function clearPostAuthRedirect(): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
  } catch {
    // Ignore storage failures in restricted browser modes.
  }
}

export function resolvePostAuthTarget(
  user: Pick<AuthControllerGetSessionResponse, 'platformRole'>,
): string | { name: 'admin-dashboard' | 'profile' } {
  const cachedPath = consumePostAuthRedirect()
  if (cachedPath) {
    return cachedPath
  }
  return user.platformRole === 'ADMIN' ? { name: 'admin-dashboard' } : { name: 'profile' }
}
