import { describe, expect, it } from 'vitest'
import { loginSchema } from './login-schema'

describe('loginSchema', () => {
  it('accepts a nine-digit Cameroonian number and a non-empty password', () => {
    expect(loginSchema.isValidSync({ nationalNumber: '689001234', password: 'secret' })).toBe(true)
    expect(loginSchema.validateSync({ nationalNumber: '689 00 12 34', password: 'secret' })).toEqual(
      {
        nationalNumber: '689001234',
        password: 'secret',
      },
    )
  })

  it('rejects malformed phone numbers and empty passwords', () => {
    expect(loginSchema.isValidSync({ nationalNumber: '68901234', password: 'secret' })).toBe(false)
    expect(loginSchema.isValidSync({ nationalNumber: '689001234', password: '' })).toBe(false)
  })
})
