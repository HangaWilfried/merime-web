import {
  pharmaciesControllerCreatePharmacy,
  pharmaciesControllerDeleteOnboardingDocument,
  pharmaciesControllerPresignDocumentUpload,
} from '@/shared/api/generated/sdk.gen'
import type {
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '@/shared/api/generated/types.gen'
import { uploadFileToPresignedUrl } from '@/shared/lib/s3-upload'

export type PharmacyFailure =
  | 'unauthenticated'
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
