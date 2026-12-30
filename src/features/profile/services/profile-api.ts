import {
  usersControllerGetMyProfile,
  usersControllerUpdateMyProfile,
} from '@/shared/api/generated/sdk.gen'
import type { UpdateMyProfileDto, UserProfileDto } from '@/shared/api/generated/types.gen'

export const myProfileQueryKey = ['profile', 'me'] as const

export type ProfileFailure = 'unauthenticated' | 'phone-conflict' | 'unavailable'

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

export async function updateMyProfile(profile: UpdateMyProfileDto): Promise<UserProfileDto> {
  const result = await usersControllerUpdateMyProfile({ body: profile })
  if (result.error !== undefined) {
    throw new ProfileError(
      result.response?.status === 401
        ? 'unauthenticated'
        : result.response?.status === 409
          ? 'phone-conflict'
          : 'unavailable',
    )
  }
  if (!result.data) {
    throw new ProfileError('unavailable')
  }
  return result.data
}
