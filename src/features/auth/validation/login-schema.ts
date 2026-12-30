import { z } from 'zod'

export const loginSchema = z.object({
  nationalNumber: z.string().regex(/^\d{9}$/),
  password: z.string().min(1).max(128),
})

export type LoginForm = z.infer<typeof loginSchema>
