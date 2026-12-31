import {
  pharmaciesControllerCreatePharmacy,
  pharmaciesControllerDeleteOnboardingDocument,
  pharmaciesControllerGetPharmacyDossier,
  pharmaciesControllerGetPharmacySchedules,
  pharmaciesControllerGetPharmacyWorkspace,
  pharmaciesControllerPresignDocumentUpload,
  pharmaciesControllerUpdatePharmacyDocument,
  pharmaciesControllerUpdatePharmacySchedules,
} from '@/shared/api/generated/sdk.gen'
import type {
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
  PharmacyDossierViewDto,
  PharmacySchedulesResponseDto,
  PharmacyWorkspaceDto,
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
  UpdatePharmacySchedulesDto,
} from '@/shared/api/generated/types.gen'
import { uploadFileToPresignedUrl } from '@/shared/lib/s3-upload'

export type PharmacyFailure =
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'onpc-conflict'
  | 'document-invalid'
  | 'upload-failed'
  | 'unavailable'

export class PharmacyError extends Error {
  constructor(readonly reason: PharmacyFailure) {
    super(reason)
    this.name = 'PharmacyError'
  }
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
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 400 || status === 404
            ? 'not-found'
            : 'unavailable',
    )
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
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 400 || status === 404
            ? 'not-found'
            : 'unavailable',
    )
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
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 400 || status === 422
            ? 'document-invalid'
            : 'unavailable',
    )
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
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 400 || status === 404
            ? 'not-found'
            : 'unavailable',
    )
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
    const status = result.response?.status
    throw new PharmacyError(
      status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : status === 400
            ? 'document-invalid'
            : 'unavailable',
    )
  }
  if (!result.data) {
    throw new PharmacyError('unavailable')
  }
  return result.data
}
