import {
  usersControllerDeleteAvatar,
  usersControllerGetMyProfile,
  usersControllerPresignAvatarUpload,
  usersControllerUpdateMyProfile,
} from '@/shared/api/generated/sdk.gen'
import type {
  PresignedUserAvatarDto,
  PresignUserAvatarDto,
  UpdateMyProfileDto,
  UserProfileDto,
} from '@/shared/api/generated/types.gen'
import { uploadFileToPresignedUrl } from '@/shared/lib/s3-upload'

export const myProfileQueryKey = ['profile', 'me'] as const

export type ProfileFailure =
  | 'unauthenticated'
  | 'phone-conflict'
  | 'avatar-invalid'
  | 'avatar-upload-failed'
  | 'unavailable'

export class ProfileError extends Error {
  constructor(readonly reason: ProfileFailure) {
    super(reason)
    this.name = 'ProfileError'
  }
}

export async function getMyProfile(): Promise<UserProfileDto> {
  const result = await usersControllerGetMyProfile()
  if (result.error !== undefined) {
    throw new ProfileError(result.response?.status === 401 ? 'unauthenticated' : 'unavailable')
  }
  if (!result.data) {
    throw new ProfileError('unavailable')
  }
  return result.data
}

export async function presignAvatarUpload(
  payload: PresignUserAvatarDto,
): Promise<PresignedUserAvatarDto> {
  const result = await usersControllerPresignAvatarUpload({ body: payload })
  if (result.error !== undefined) {
    throw new ProfileError(
      result.response?.status === 401
        ? 'unauthenticated'
        : result.response?.status === 400
          ? 'avatar-invalid'
          : 'avatar-upload-failed',
    )
  }
  if (!result.data) {
    throw new ProfileError('avatar-upload-failed')
  }
  return result.data
}

export async function uploadUserAvatar(file: File): Promise<string> {
  const presigned = await presignAvatarUpload({
    fileName: file.name,
    mimeType: file.type as PresignUserAvatarDto['mimeType'],
    sizeBytes: file.size,
  })

  try {
    await uploadFileToPresignedUrl(presigned.uploadUrl, file, presigned.requiredHeaders)
  } catch {
    throw new ProfileError('avatar-upload-failed')
  }

  return presigned.storageKey
}

export async function deleteUserAvatar(storageKey?: string): Promise<void> {
  const result = await usersControllerDeleteAvatar({
    query: storageKey ? { storageKey } : undefined,
  })
  if (result.error !== undefined) {
    throw new ProfileError(result.response?.status === 401 ? 'unauthenticated' : 'unavailable')
  }
}

export async function updateMyProfile(profile: UpdateMyProfileDto): Promise<UserProfileDto> {
  const result = await usersControllerUpdateMyProfile({ body: profile })
  if (result.error !== undefined) {
    const status = result.response?.status
    throw new ProfileError(
      status === 401
        ? 'unauthenticated'
        : status === 409
          ? 'phone-conflict'
          : status === 403 || status === 422
            ? 'avatar-invalid'
            : 'unavailable',
    )
  }
  if (!result.data) {
    throw new ProfileError('unavailable')
  }
  return result.data
}
