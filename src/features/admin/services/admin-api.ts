import { adminControllerGetDashboard } from '@/shared/api/generated/sdk.gen'
import type { AdminDashboardDto } from '@/shared/api/generated/types.gen'

export const adminDashboardQueryKey = ['admin', 'dashboard'] as const

export type AdminFailure = 'unauthenticated' | 'forbidden' | 'unavailable'

export class AdminError extends Error {
  constructor(readonly reason: AdminFailure) {
    super(reason)
    this.name = 'AdminError'
  }
}

export async function getAdminDashboard(): Promise<AdminDashboardDto> {
  const result = await adminControllerGetDashboard()
  if (result.error !== undefined) {
    const status = result.response?.status
    throw new AdminError(
      status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : 'unavailable',
    )
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}
