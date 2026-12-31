import {
  authControllerGetSession,
  authControllerLogin,
  authControllerLogout,
  authControllerRegister,
} from '@/shared/api/generated/sdk.gen'
import type {
  AuthControllerGetSessionResponse,
  AuthControllerLoginResponse,
  LoginDto,
  RegisterDto,
} from '@/shared/api/generated/types.gen'

export type LoginFailure = 'invalid-credentials' | 'unavailable'
export type RegisterFailure = 'phone-conflict' | 'unavailable'
export type SessionFailure = 'unauthenticated' | 'unavailable'

export class LoginError extends Error {
  constructor(readonly reason: LoginFailure) {
    super(reason)
    this.name = 'LoginError'
  }
}

export class RegisterError extends Error {
  constructor(readonly reason: RegisterFailure) {
    super(reason)
    this.name = 'RegisterError'
  }
}

export class SessionError extends Error {
  constructor(readonly reason: SessionFailure) {
    super(reason)
    this.name = 'SessionError'
  }
}

export async function login(credentials: LoginDto) {
  const result = await authControllerLogin({ body: credentials })

  if (result.error !== undefined) {
    throw new LoginError(result.response?.status === 401 ? 'invalid-credentials' : 'unavailable')
  }

  if (!result.data) {
    throw new LoginError('unavailable')
  }

  return result.data
}

export async function register(payload: RegisterDto): Promise<AuthControllerLoginResponse> {
  const result = await authControllerRegister({ body: payload })

  if (result.error !== undefined) {
    throw new RegisterError(result.response?.status === 409 ? 'phone-conflict' : 'unavailable')
  }

  if (!result.data) {
    throw new RegisterError('unavailable')
  }

  return result.data
}

export async function getSession(): Promise<AuthControllerGetSessionResponse> {
  const result = await authControllerGetSession()

  if (result.error !== undefined) {
    throw new SessionError(result.response?.status === 401 ? 'unauthenticated' : 'unavailable')
  }

  if (!result.data) {
    throw new SessionError('unavailable')
  }

  return result.data
}

export async function logout(): Promise<void> {
  const result = await authControllerLogout()
  if (result.error !== undefined) {
    throw new SessionError('unavailable')
  }
}

export function redirectToSessionPreparation(result: AuthControllerLoginResponse): void {
  window.location.assign(result.redirectUrl)
}
