import { describe, expect, it } from 'vitest'
import { formatCameroonNationalNumber, formatCameroonPhone } from './phone-format'

describe('Cameroon phone formatting', () => {
  it('formats a complete international number for profile display', () => {
    expect(formatCameroonPhone('+237691234812')).toBe('+237 691 23 48 12')
  })

  it('groups partial national numbers without changing their digits', () => {
    expect(formatCameroonNationalNumber('691234')).toBe('691 23 4')
  })

  it('leaves other or invalid international numbers unchanged', () => {
    expect(formatCameroonPhone('+237123')).toBe('+237123')
    expect(formatCameroonPhone('+33612345678')).toBe('+33612345678')
  })
})
