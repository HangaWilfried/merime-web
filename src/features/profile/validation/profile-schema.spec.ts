import { describe, expect, it } from 'vitest'
import { profileSchema } from './profile-schema'

describe('profileSchema', () => {
  const validProfile = {
    name: '  Patient Merime  ',
    nationalNumber: '689001234',
    email: '',
    city: ' Douala ',
    neighborhood: ' Akwa ',
  }

  it('trims profile text and accepts an empty optional email', () => {
    expect(profileSchema.validateSync(validProfile)).toEqual({
      name: 'Patient Merime',
      nationalNumber: '689001234',
      email: '',
      city: 'Douala',
      neighborhood: 'Akwa',
    })
  })

  it('rejects invalid phone numbers and malformed email addresses', () => {
    expect(
      profileSchema.isValidSync({
        ...validProfile,
        nationalNumber: '68901',
        email: 'not-an-email',
      }),
    ).toBe(false)
  })
})
