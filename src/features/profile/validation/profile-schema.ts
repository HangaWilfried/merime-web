import * as yup from 'yup'

export interface ProfileSchemaMessages {
  nameRequired?: string
  phoneRequired?: string
  emailInvalid?: string
  fieldTooLong?: string
}

export function createProfileSchema(messages: ProfileSchemaMessages = {}) {
  return yup.object({
    name: yup
      .string()
      .default('')
      .trim()
      .required(messages.nameRequired ?? 'Name is required')
      .min(2, messages.nameRequired ?? 'Name is required')
      .max(100, messages.fieldTooLong ?? 'Too long'),
    nationalNumber: yup
      .string()
      .default('')
      .transform((value) => (typeof value === 'string' ? value.replace(/\s/g, '') : ''))
      .required(messages.phoneRequired ?? 'Invalid phone number')
      .matches(/^\d{9}$/, messages.phoneRequired ?? 'Invalid phone number'),
    email: yup
      .string()
      .default('')
      .trim()
      .max(254, messages.emailInvalid ?? 'Invalid email')
      .test(
        'optional-email',
        messages.emailInvalid ?? 'Invalid email',
        (value) => !value || yup.string().email().isValidSync(value),
      ),
    city: yup
      .string()
      .default('')
      .trim()
      .max(100, messages.fieldTooLong ?? 'Too long'),
    neighborhood: yup
      .string()
      .default('')
      .trim()
      .max(100, messages.fieldTooLong ?? 'Too long'),
  })
}

export const profileSchema = createProfileSchema()

export type ProfileForm = yup.InferType<typeof profileSchema>
