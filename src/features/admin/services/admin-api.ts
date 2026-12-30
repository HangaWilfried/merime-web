import {
  adminControllerGetDashboard,
  adminControllerListPendingPharmacies,
} from '@/shared/api/generated/sdk.gen'
import type {
  AdminDashboardDto,
  AdminPendingPharmaciesResponseDto,
} from '@/shared/api/generated/types.gen'

export const adminDashboardQueryKey = ['admin', 'dashboard'] as const
export const adminPendingPharmaciesQueryKey = ['admin', 'pharmacies', 'pending'] as const

export type AdminFailure = 'unauthenticated' | 'forbidden' | 'unavailable'

export class AdminError extends Error {
  constructor(readonly reason: AdminFailure) {
    super(reason)
    this.name = 'AdminError'
  }
}

function mapAdminErrorStatus(status?: number): AdminFailure {
  return status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : 'unavailable'
}

export async function getAdminDashboard(): Promise<AdminDashboardDto> {
  const result = await adminControllerGetDashboard()
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function listPendingPharmacies(): Promise<AdminPendingPharmaciesResponseDto> {
  const result = await adminControllerListPendingPharmacies()
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}
