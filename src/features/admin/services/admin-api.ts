import {
  adminControllerApprovePharmacy,
  adminControllerArchiveCatalogMedicine,
  adminControllerCreateCatalogMedicine,
  adminControllerGetAdminPharmacyDetail,
  adminControllerGetCatalogMedicine,
  adminControllerGetDashboard,
  adminControllerGetPharmacyDossier,
  adminControllerListAdminPharmacies,
  adminControllerListCatalog,
  adminControllerListPendingPharmacies,
  adminControllerReactivateAdminPharmacy,
  adminControllerReactivateCatalogMedicine,
  adminControllerRejectPharmacy,
  adminControllerRequestPharmacyPhoto,
  adminControllerReviewPharmacyDocument,
  adminControllerSuspendAdminPharmacy,
  adminControllerUpdateCatalogMedicine,
} from '@/shared/api/generated/sdk.gen'
import type {
  AdminCatalogItemDto,
  AdminCatalogListResponseDto,
  AdminControllerListAdminPharmaciesData,
  AdminControllerListCatalogData,
  AdminCreateMedicineDto,
  AdminDashboardDto,
  AdminPendingPharmaciesResponseDto,
  AdminPharmaciesListResponseDto,
  AdminPharmacyDetailDto,
  AdminPharmacyDossierDto,
  AdminPharmacyStatusResponseDto,
  AdminReviewPharmacyDocumentDto,
  AdminReviewPharmacyDocumentResponseDto,
  AdminRejectPharmacyDto,
  AdminRequestPhotoDto,
  AdminSuspendPharmacyDto,
  AdminUpdateMedicineDto,
} from '@/shared/api/generated/types.gen'

export type AdminPharmaciesFilterParams = NonNullable<
  AdminControllerListAdminPharmaciesData['query']
>
export type AdminCatalogFilterParams = NonNullable<AdminControllerListCatalogData['query']>

export const adminDashboardQueryKey = ['admin', 'dashboard'] as const
export const adminPendingPharmaciesQueryKey = ['admin', 'pharmacies', 'pending'] as const
export function adminPharmaciesQueryKey(filters: AdminPharmaciesFilterParams) {
  return ['admin', 'pharmacies', 'list', filters] as const
}
export function adminCatalogQueryKey(filters: AdminCatalogFilterParams) {
  return ['admin', 'catalog', 'list', filters] as const
}
export function adminCatalogDetailQueryKey(id: string) {
  return ['admin', 'catalog', 'detail', id] as const
}
export function adminPharmacyDossierQueryKey(id: string) {
  return ['admin', 'pharmacies', 'dossier', id] as const
}
export function adminPharmacyDetailQueryKey(id: string) {
  return ['admin', 'pharmacies', 'detail', id] as const
}

export type AdminFailure = 'unauthenticated' | 'forbidden' | 'not-found' | 'conflict' | 'unavailable'

export class AdminError extends Error {
  constructor(
    readonly reason: AdminFailure,
    readonly duplicate?: AdminCatalogItemDto,
  ) {
    super(reason)
    this.name = 'AdminError'
  }
}

function extractDuplicateMedicine(error: unknown): AdminCatalogItemDto | undefined {
  if (!error || typeof error !== 'object') return undefined
  const details = (error as { details?: unknown }).details
  if (!details || typeof details !== 'object') return undefined
  const duplicate = (details as { duplicate?: unknown }).duplicate
  if (!duplicate || typeof duplicate !== 'object') return undefined
  return duplicate as AdminCatalogItemDto
}

function mapAdminErrorStatus(status?: number): AdminFailure {
  if (status === 401) return 'unauthenticated'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 409) return 'conflict'
  return 'unavailable'
}

function unwrapAdminResult<T>(result: {
  data?: T
  error?: unknown
  response?: { status?: number }
}): T {
  if (result.error !== undefined) {
    throw new AdminError(
      mapAdminErrorStatus(result.response?.status),
      extractDuplicateMedicine(result.error),
    )
  }
  if (!result.data) {
    throw new AdminError('unavailable')
  }
  return result.data
}

export async function getAdminDashboard(): Promise<AdminDashboardDto> {
  return unwrapAdminResult(await adminControllerGetDashboard())
}

export async function listPendingPharmacies(): Promise<AdminPendingPharmaciesResponseDto> {
  return unwrapAdminResult(await adminControllerListPendingPharmacies())
}

export async function listAdminPharmacies(
  query?: AdminPharmaciesFilterParams,
): Promise<AdminPharmaciesListResponseDto> {
  return unwrapAdminResult(await adminControllerListAdminPharmacies({ query }))
}

export async function listAdminCatalog(
  query?: AdminCatalogFilterParams,
): Promise<AdminCatalogListResponseDto> {
  return unwrapAdminResult(await adminControllerListCatalog({ query }))
}

export async function createAdminCatalogMedicine(
  payload: AdminCreateMedicineDto,
): Promise<AdminCatalogItemDto> {
  return unwrapAdminResult(await adminControllerCreateCatalogMedicine({ body: payload }))
}

export async function getAdminCatalogMedicine(id: string): Promise<AdminCatalogItemDto> {
  return unwrapAdminResult(await adminControllerGetCatalogMedicine({ path: { id } }))
}

export async function updateAdminCatalogMedicine(
  id: string,
  payload: AdminUpdateMedicineDto,
): Promise<AdminCatalogItemDto> {
  return unwrapAdminResult(await adminControllerUpdateCatalogMedicine({ path: { id }, body: payload }))
}

export async function archiveAdminCatalogMedicine(id: string): Promise<AdminCatalogItemDto> {
  return unwrapAdminResult(await adminControllerArchiveCatalogMedicine({ path: { id } }))
}

export async function reactivateAdminCatalogMedicine(id: string): Promise<AdminCatalogItemDto> {
  return unwrapAdminResult(await adminControllerReactivateCatalogMedicine({ path: { id } }))
}

export async function getAdminPharmacyDossier(id: string): Promise<AdminPharmacyDossierDto> {
  return unwrapAdminResult(await adminControllerGetPharmacyDossier({ path: { id } }))
}

export async function approveAdminPharmacy(id: string): Promise<AdminPharmacyStatusResponseDto> {
  return unwrapAdminResult(await adminControllerApprovePharmacy({ path: { id } }))
}

export async function requestAdminPharmacyPhoto(
  id: string,
  payload: AdminRequestPhotoDto,
): Promise<AdminPharmacyStatusResponseDto> {
  return unwrapAdminResult(
    await adminControllerRequestPharmacyPhoto({ path: { id }, body: payload }),
  )
}

export async function rejectAdminPharmacy(
  id: string,
  payload: AdminRejectPharmacyDto,
): Promise<AdminPharmacyStatusResponseDto> {
  return unwrapAdminResult(await adminControllerRejectPharmacy({ path: { id }, body: payload }))
}

export async function getAdminPharmacyDetail(id: string): Promise<AdminPharmacyDetailDto> {
  return unwrapAdminResult(await adminControllerGetAdminPharmacyDetail({ path: { id } }))
}

export async function suspendAdminPharmacy(
  id: string,
  payload: AdminSuspendPharmacyDto,
): Promise<AdminPharmacyStatusResponseDto> {
  return unwrapAdminResult(await adminControllerSuspendAdminPharmacy({ path: { id }, body: payload }))
}

export async function reactivateAdminPharmacy(id: string): Promise<AdminPharmacyStatusResponseDto> {
  return unwrapAdminResult(await adminControllerReactivateAdminPharmacy({ path: { id } }))
}

export async function reviewAdminPharmacyDocument(
  pharmacyId: string,
  documentId: string,
  payload: AdminReviewPharmacyDocumentDto,
): Promise<AdminReviewPharmacyDocumentResponseDto> {
  return unwrapAdminResult(
    await adminControllerReviewPharmacyDocument({
      path: { id: pharmacyId, documentId },
      body: payload,
    }),
  )
}
