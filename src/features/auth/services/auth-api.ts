import { authControllerLogin } from '@/shared/api/generated/sdk.gen'
import type { LoginDto } from '@/shared/api/generated/types.gen'

export type LoginFailure = 'invalid-credentials' | 'unavailable'

export class LoginError extends Error {
  constructor(readonly reason: LoginFailure) {
    super(reason)
    this.name = 'LoginError'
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
