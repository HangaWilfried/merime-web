import {
  adminControllerApprovePharmacy,
  adminControllerGetDashboard,
  adminControllerGetPharmacyDossier,
  adminControllerListAdminPharmacies,
  adminControllerListPendingPharmacies,
  adminControllerRejectPharmacy,
  adminControllerRequestPharmacyPhoto,
} from '@/shared/api/generated/sdk.gen'
import type {
  AdminControllerListAdminPharmaciesData,
  AdminDashboardDto,
  AdminPendingPharmaciesResponseDto,
  AdminPharmaciesListResponseDto,
  AdminPharmacyDossierDto,
  AdminPharmacyStatusResponseDto,
  AdminRejectPharmacyDto,
  AdminRequestPhotoDto,
} from '@/shared/api/generated/types.gen'

export type AdminPharmaciesFilterParams = NonNullable<
  AdminControllerListAdminPharmaciesData['query']
>

export const adminDashboardQueryKey = ['admin', 'dashboard'] as const
export const adminPendingPharmaciesQueryKey = ['admin', 'pharmacies', 'pending'] as const
export function adminPharmaciesQueryKey(filters: AdminPharmaciesFilterParams) {
  return ['admin', 'pharmacies', 'list', filters] as const
}
export function adminPharmacyDossierQueryKey(id: string) {
  return ['admin', 'pharmacies', 'dossier', id] as const
}

export type AdminFailure = 'unauthenticated' | 'forbidden' | 'not-found' | 'conflict' | 'unavailable'

export class AdminError extends Error {
  constructor(readonly reason: AdminFailure) {
    super(reason)
    this.name = 'AdminError'
  }
}

function mapAdminErrorStatus(status?: number): AdminFailure {
  if (status === 401) return 'unauthenticated'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 409) return 'conflict'
  return 'unavailable'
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

export async function listAdminPharmacies(
  query?: AdminPharmaciesFilterParams,
): Promise<AdminPharmaciesListResponseDto> {
  const result = await adminControllerListAdminPharmacies({ query })
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function getAdminPharmacyDossier(id: string): Promise<AdminPharmacyDossierDto> {
  const result = await adminControllerGetPharmacyDossier({ path: { id } })
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function approveAdminPharmacy(id: string): Promise<AdminPharmacyStatusResponseDto> {
  const result = await adminControllerApprovePharmacy({ path: { id } })
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function requestAdminPharmacyPhoto(
  id: string,
  payload: AdminRequestPhotoDto,
): Promise<AdminPharmacyStatusResponseDto> {
  const result = await adminControllerRequestPharmacyPhoto({ path: { id }, body: payload })
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function rejectAdminPharmacy(
  id: string,
  payload: AdminRejectPharmacyDto,
): Promise<AdminPharmacyStatusResponseDto> {
  const result = await adminControllerRejectPharmacy({ path: { id }, body: payload })
  if (result.error !== undefined) {
    throw new AdminError(mapAdminErrorStatus(result.response?.status))
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}
