import * as yup from 'yup'

export interface LoginSchemaMessages {
  requiredPhone?: string
  requiredPassword?: string
}

export function createLoginSchema(messages: LoginSchemaMessages = {}) {
  return yup.object({
    nationalNumber: yup
      .string()
      .default('')
      .transform((value) => (typeof value === 'string' ? value.replace(/\s/g, '') : ''))
      .required(messages.requiredPhone ?? 'Invalid phone number')
      .matches(/^\d{9}$/, messages.requiredPhone ?? 'Invalid phone number'),
    password: yup
      .string()
      .default('')
      .required(messages.requiredPassword ?? 'Password is required')
      .min(1, messages.requiredPassword ?? 'Password is required')
      .max(128, messages.requiredPassword ?? 'Password is required'),
  })
}

export const loginSchema = createLoginSchema()

export type LoginForm = yup.InferType<typeof loginSchema>
