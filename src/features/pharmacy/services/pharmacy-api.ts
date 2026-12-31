import {
  pharmaciesControllerAddPharmacyInventoryItem,
  pharmaciesControllerAddPharmacyMember,
  pharmaciesControllerAdjustPharmacyStock,
  pharmaciesControllerCompletePharmacyPickup,
  pharmaciesControllerConfirmPharmacyReservation,
  pharmaciesControllerCreateCounterReservation,
  pharmaciesControllerCreatePharmacy,
  pharmaciesControllerDeleteOnboardingDocument,
  pharmaciesControllerGetPharmacyDossier,
  pharmaciesControllerGetPharmacyInventoryItem,
  pharmaciesControllerGetPharmacySchedules,
  pharmaciesControllerGetPharmacyTeam,
  pharmaciesControllerGetPharmacyWorkspace,
  pharmaciesControllerListPharmacyInventory,
  pharmaciesControllerListPharmacyReservations,
  pharmaciesControllerLookupPharmacyReservationByCode,
  pharmaciesControllerMarkPharmacyReservationUnavailable,
  pharmaciesControllerPresignDocumentUpload,
  pharmaciesControllerRemovePharmacyInventoryItem,
  pharmaciesControllerRemovePharmacyMember,
  pharmaciesControllerSearchCentralCatalogForPharmacy,
  pharmaciesControllerUpdatePharmacyDocument,
  pharmaciesControllerUpdatePharmacyInventoryItem,
  pharmaciesControllerUpdatePharmacyMemberRole,
  pharmaciesControllerUpdatePharmacySchedules,
} from '@/shared/api/generated/sdk.gen'
import type {
  AddPharmacyInventoryItemDto,
  AddPharmacyMemberDto,
  AdjustPharmacyStockDto,
  CatalogSearchResponseDto,
  CompletePickupDto,
  CreateCounterReservationDto,
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
  PharmacyDossierViewDto,
  PharmacyInventoryItemDto,
  PharmacyInventoryListResponseDto,
  PharmacyReservationItemDto,
  PharmacyReservationListResponseDto,
  PharmacySchedulesResponseDto,
  PharmacyTeamResponseDto,
  PharmacyWorkspaceDto,
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
  UpdatePharmacyInventoryItemDto,
  UpdatePharmacyMemberRoleDto,
  UpdatePharmacySchedulesDto,
} from '@/shared/api/generated/types.gen'
import { uploadFileToPresignedUrl } from '@/shared/lib/s3-upload'

export type PharmacyFailure =
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'onpc-conflict'
  | 'document-invalid'
  | 'stock-below-reserved'
  | 'reservation-expired'
  | 'upload-failed'
  | 'unavailable'

export class PharmacyError extends Error {
  constructor(readonly reason: PharmacyFailure) {
    super(reason)
    this.name = 'PharmacyError'
  }
}

function mapPharmacyError(status: number | undefined): PharmacyError {
  return new PharmacyError(
    status === 401
      ? 'unauthenticated'
      : status === 403
        ? 'forbidden'
        : status === 404
          ? 'not-found'
          : status === 409
            ? 'conflict'
            : status === 400 || status === 422
              ? 'document-invalid'
              : 'unavailable',
  )
}

export async function presignPharmacyDocument(
  payload: PresignPharmacyDocumentDto,
): Promise<PresignedPharmacyDocumentDto> {
  const result = await pharmaciesControllerPresignDocumentUpload({ body: payload })
  if (result.error !== undefined) {
    throw new PharmacyError(
      result.response?.status === 401
        ? 'unauthenticated'
        : result.response?.status === 400
          ? 'document-invalid'
          : 'upload-failed',
    )
  }
  if (!result.data) {
    throw new PharmacyError('upload-failed')
  }
  return result.data
}

export async function uploadPharmacyDocument(
  type: PresignPharmacyDocumentDto['type'],
  file: File,
): Promise<CreatePharmacyDocumentDto> {
  const presigned = await presignPharmacyDocument({
    type,
    fileName: file.name,
    mimeType: file.type as PresignPharmacyDocumentDto['mimeType'],
    sizeBytes: file.size,
  })

  try {
    await uploadFileToPresignedUrl(presigned.uploadUrl, file, presigned.requiredHeaders)
  } catch {
    throw new PharmacyError('upload-failed')
  }

  return {
    type,
    fileName: file.name,
    mimeType: file.type as CreatePharmacyDocumentDto['mimeType'],
    sizeBytes: file.size,
    storageKey: presigned.storageKey,
  }
}

export async function deleteOnboardingDocument(storageKey: string): Promise<void> {
  const result = await pharmaciesControllerDeleteOnboardingDocument({
    query: { storageKey },
  })
  if (result.error !== undefined) {
    throw new PharmacyError(
      result.response?.status === 401 ? 'unauthenticated' : 'unavailable',
    )
  }
}

export async function createPharmacy(payload: CreatePharmacyDto): Promise<void> {
  const result = await pharmaciesControllerCreatePharmacy({ body: payload })
  if (result.error !== undefined) {
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 409
          ? 'onpc-conflict'
          : status === 403 || status === 422
            ? 'document-invalid'
            : 'unavailable',
    )
  }
}

export async function getPharmacyWorkspace(
  pharmacyId: string,
): Promise<PharmacyWorkspaceDto> {
  const result = await pharmaciesControllerGetPharmacyWorkspace({
    path: { pharmacyId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function getPharmacyDossier(
  pharmacyId: string,
): Promise<PharmacyDossierViewDto> {
  const result = await pharmaciesControllerGetPharmacyDossier({
    path: { pharmacyId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function updatePharmacyDocument(
  pharmacyId: string,
  payload: CreatePharmacyDocumentDto,
): Promise<PharmacyDossierViewDto> {
  const result = await pharmaciesControllerUpdatePharmacyDocument({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function getPharmacySchedules(
  pharmacyId: string,
): Promise<PharmacySchedulesResponseDto> {
  const result = await pharmaciesControllerGetPharmacySchedules({
    path: { pharmacyId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function updatePharmacySchedules(
  pharmacyId: string,
  payload: UpdatePharmacySchedulesDto,
): Promise<PharmacySchedulesResponseDto> {
  const result = await pharmaciesControllerUpdatePharmacySchedules({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function getPharmacyTeam(pharmacyId: string): Promise<PharmacyTeamResponseDto> {
  const result = await pharmaciesControllerGetPharmacyTeam({
    path: { pharmacyId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function addPharmacyMember(
  pharmacyId: string,
  payload: AddPharmacyMemberDto,
): Promise<PharmacyTeamResponseDto> {
  const result = await pharmaciesControllerAddPharmacyMember({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function updatePharmacyMemberRole(
  pharmacyId: string,
  memberId: string,
  payload: UpdatePharmacyMemberRoleDto,
): Promise<PharmacyTeamResponseDto> {
  const result = await pharmaciesControllerUpdatePharmacyMemberRole({
    path: { pharmacyId, memberId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function removePharmacyMember(
  pharmacyId: string,
  memberId: string,
): Promise<PharmacyTeamResponseDto> {
  const result = await pharmaciesControllerRemovePharmacyMember({
    path: { pharmacyId, memberId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function listPharmacyInventory(
  pharmacyId: string,
  options?: { search?: string; status?: 'AVAILABLE' | 'LOW' | 'OUT' },
): Promise<PharmacyInventoryListResponseDto> {
  const result = await pharmaciesControllerListPharmacyInventory({
    path: { pharmacyId },
    query: {
      q: options?.search || undefined,
      status: options?.status || undefined,
    },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function searchCentralCatalogForPharmacy(
  pharmacyId: string,
  q: string,
): Promise<CatalogSearchResponseDto> {
  const result = await pharmaciesControllerSearchCentralCatalogForPharmacy({
    path: { pharmacyId },
    query: { q },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function getPharmacyInventoryItem(
  pharmacyId: string,
  itemId: string,
): Promise<PharmacyInventoryItemDto> {
  const result = await pharmaciesControllerGetPharmacyInventoryItem({
    path: { pharmacyId, itemId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function addPharmacyInventoryItem(
  pharmacyId: string,
  payload: AddPharmacyInventoryItemDto,
): Promise<PharmacyInventoryItemDto> {
  const result = await pharmaciesControllerAddPharmacyInventoryItem({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function updatePharmacyInventoryItem(
  pharmacyId: string,
  itemId: string,
  payload: UpdatePharmacyInventoryItemDto,
): Promise<PharmacyInventoryItemDto> {
  const result = await pharmaciesControllerUpdatePharmacyInventoryItem({
    path: { pharmacyId, itemId },
    body: payload,
  })
  if (result.error !== undefined) {
    if (result.response?.status === 422) {
      throw new PharmacyError('stock-below-reserved')
    }
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function adjustPharmacyStock(
  pharmacyId: string,
  itemId: string,
  payload: AdjustPharmacyStockDto,
): Promise<PharmacyInventoryItemDto> {
  const result = await pharmaciesControllerAdjustPharmacyStock({
    path: { pharmacyId, itemId },
    body: payload,
  })
  if (result.error !== undefined) {
    if (result.response?.status === 422) {
      throw new PharmacyError('stock-below-reserved')
    }
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function removePharmacyInventoryItem(
  pharmacyId: string,
  itemId: string,
): Promise<void> {
  const result = await pharmaciesControllerRemovePharmacyInventoryItem({
    path: { pharmacyId, itemId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
}

export async function listPharmacyReservations(
  pharmacyId: string,
  options?: { search?: string; status?: 'PENDING' | 'READY' | 'COMPLETED' },
): Promise<PharmacyReservationListResponseDto> {
  const result = await pharmaciesControllerListPharmacyReservations({
    path: { pharmacyId },
    query: {
      q: options?.search || undefined,
      status: options?.status || undefined,
    },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function createCounterReservation(
  pharmacyId: string,
  payload: CreateCounterReservationDto,
): Promise<PharmacyReservationItemDto> {
  const result = await pharmaciesControllerCreateCounterReservation({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function lookupPharmacyReservationByCode(
  pharmacyId: string,
  pickupCode: string,
): Promise<PharmacyReservationItemDto> {
  const result = await pharmaciesControllerLookupPharmacyReservationByCode({
    path: { pharmacyId, pickupCode },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function confirmPharmacyReservation(
  pharmacyId: string,
  reservationId: string,
): Promise<PharmacyReservationItemDto> {
  const result = await pharmaciesControllerConfirmPharmacyReservation({
    path: { pharmacyId, reservationId },
  })
  if (result.error !== undefined) {
    if (result.response?.status === 422) {
      throw new PharmacyError('reservation-expired')
    }
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function markPharmacyReservationUnavailable(
  pharmacyId: string,
  reservationId: string,
): Promise<PharmacyReservationItemDto> {
  const result = await pharmaciesControllerMarkPharmacyReservationUnavailable({
    path: { pharmacyId, reservationId },
  })
  if (result.error !== undefined) {
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}

export async function completePharmacyPickup(
  pharmacyId: string,
  payload: CompletePickupDto,
): Promise<PharmacyReservationItemDto> {
  const result = await pharmaciesControllerCompletePharmacyPickup({
    path: { pharmacyId },
    body: payload,
  })
  if (result.error !== undefined) {
    if (result.response?.status === 422) {
      throw new PharmacyError('reservation-expired')
    }
    throw mapPharmacyError(result.response?.status)
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}
