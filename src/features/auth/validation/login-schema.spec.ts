import { describe, expect, it } from 'vitest'
import { loginSchema } from './login-schema'

describe('loginSchema', () => {
  it('accepts a nine-digit Cameroonian number and a non-empty password', () => {
    expect(loginSchema.safeParse({ nationalNumber: '689001234', password: 'secret' }).success).toBe(
      true,
    )
  })

  it('rejects malformed phone numbers and empty passwords', () => {
    expect(loginSchema.safeParse({ nationalNumber: '68901234', password: 'secret' }).success).toBe(
      false,
    )
    expect(loginSchema.safeParse({ nationalNumber: '689001234', password: '' }).success).toBe(false)
  })
})
