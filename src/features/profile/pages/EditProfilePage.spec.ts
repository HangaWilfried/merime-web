import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type { UpdateMyProfileDto, UserProfileDto } from '@/shared/api/generated/types.gen'
import EditProfilePage from './EditProfilePage.vue'

const getMyProfileMock = vi.hoisted(() => vi.fn<() => Promise<UserProfileDto>>())
const updateMyProfileMock = vi.hoisted(() =>
  vi.fn<(update: UpdateMyProfileDto) => Promise<UserProfileDto>>(),
)
const uploadUserAvatarMock = vi.hoisted(() => vi.fn<(file: File) => Promise<string>>())
const deleteUserAvatarMock = vi.hoisted(() => vi.fn<(storageKey?: string) => Promise<void>>())

vi.mock('../services/profile-api', () => ({
  ProfileError: class ProfileError extends Error {
    constructor(
      readonly reason:
        | 'unauthenticated'
        | 'phone-conflict'
        | 'avatar-invalid'
        | 'avatar-upload-failed'
        | 'unavailable',
    ) {
      super(reason)
    }
  },
  getMyProfile: getMyProfileMock,
  myProfileQueryKey: ['profile', 'me'],
  updateMyProfile: updateMyProfileMock,
  uploadUserAvatar: uploadUserAvatarMock,
  deleteUserAvatar: deleteUserAvatarMock,
}))

async function mountEditProfilePage(profile: UserProfileDto) {
  getMyProfileMock.mockResolvedValue(profile)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profil/modifier', name: 'profile-edit', component: EditProfilePage },
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div />' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
    ],
  })
  await router.push('/profil/modifier')
  await router.isReady()
  const wrapper = mount(EditProfilePage, {
    global: {
      plugins: [
        router,
        i18n,
        [
          VueQueryPlugin,
          {
            queryClient: new QueryClient({
              defaultOptions: { queries: { retry: false } },
            }),
          },
        ],
      ],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('EditProfilePage', () => {
  it('submits the edited user profile using the generated API shape', async () => {
    const profile: UserProfileDto = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: 'patient@example.com',
      city: 'Douala',
      neighborhood: 'Akwa',
      avatarUrl: null,
      pharmacies: [],
    }
    updateMyProfileMock.mockResolvedValue({ ...profile, name: 'Nouveau nom' })
    const { wrapper, router } = await mountEditProfilePage(profile)

    await wrapper.get('#profile-name').setValue('Nouveau nom')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(updateMyProfileMock.mock.calls[0]?.[0]).toEqual({
        name: 'Nouveau nom',
        phone: '+237689001234',
        email: 'patient@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
      })
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })

  it('does not submit invalid profile data', async () => {
    updateMyProfileMock.mockClear()
    const profile: UserProfileDto = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: null,
      city: null,
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    }
    const { wrapper } = await mountEditProfilePage(profile)

    await wrapper.get('#profile-phone').setValue('123')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Saisissez un numéro camerounais à 9 chiffres.')
    })
    expect(updateMyProfileMock).not.toHaveBeenCalled()
  })

  it('uploads a valid avatar to S3 and submits avatarStorageKey on save', async () => {
    updateMyProfileMock.mockClear()
    uploadUserAvatarMock.mockResolvedValue('users/avatars/00000000-0000-4000-8000-000000000001/a.jpg')
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar-preview')
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const profile: UserProfileDto = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: null,
      city: null,
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    }
    updateMyProfileMock.mockResolvedValue({
      ...profile,
      avatarUrl: 'https://s3.example.test/avatar.jpg',
    })
    const { wrapper } = await mountEditProfilePage(profile)

    const file = new File(['jpeg-bytes'], 'avatar.jpg', { type: 'image/jpeg' })
    const input = wrapper.get('#profile-avatar-input')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(uploadUserAvatarMock).toHaveBeenCalledWith(file)
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(updateMyProfileMock.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          avatarStorageKey: 'users/avatars/00000000-0000-4000-8000-000000000001/a.jpg',
        }),
      )
    })

    createObjectUrlSpy.mockRestore()
    revokeObjectUrlSpy.mockRestore()
  })

  it('renders inside AppShell with the Profil menu item active', async () => {
    const profile: UserProfileDto = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: null,
      city: null,
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    }
    const { wrapper } = await mountEditProfilePage(profile)

    const sidebar = wrapper.find('aside[aria-label="Navigation principale"]')
    expect(sidebar.exists()).toBe(true)
    const activeProfileLink = sidebar.find('a[href="/profil"]')
    expect(activeProfileLink.classes()).toContain('bg-primary-container')
  })
})
