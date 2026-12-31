import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type { UserProfileDto } from '@/shared/api/generated/types.gen'
import AdminProfilePage from './AdminProfilePage.vue'

const getMyProfileMock = vi.hoisted(() => vi.fn<() => Promise<UserProfileDto>>())
const logoutMock = vi.hoisted(() => vi.fn<() => Promise<void>>(async () => undefined))

vi.mock('@/features/profile/services/profile-api', () => ({
  ProfileError: class ProfileError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'phone-conflict' | 'unavailable') {
      super(reason)
    }
  },
  getMyProfile: getMyProfileMock,
  myProfileQueryKey: ['profile', 'me'],
}))

vi.mock('@/features/auth', () => ({
  clearPostAuthRedirect: vi.fn<() => void>(),
  logout: logoutMock,
  setPostAuthRedirect: vi.fn<(path: string) => void>(),
}))

async function mountAdminProfilePage(profile: UserProfileDto) {
  getMyProfileMock.mockResolvedValueOnce(profile)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin-dashboard', component: { template: '<div>Admin</div>' } },
      {
        path: '/admin/dossiers',
        name: 'admin-pending-pharmacies',
        component: { template: '<div>Dossiers</div>' },
      },
      {
        path: '/admin/pharmacies',
        name: 'admin-pharmacies',
        component: { template: '<div>Pharmacies</div>' },
      },
      {
        path: '/admin/catalogue',
        name: 'admin-catalog',
        component: { template: '<div>Catalogue</div>' },
      },
      { path: '/admin/profil', name: 'admin-profile', component: AdminProfilePage },
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
      { path: '/profil/modifier', name: 'profile-edit', component: { template: '<div>Edit</div>' } },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div>Session</div>' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div>Connexion</div>' } },
    ],
  })
  await router.push('/admin/profil')
  await router.isReady()

  const wrapper = mount(AdminProfilePage, {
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

describe('AdminProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'fr'
  })

  it('renders admin profile, hides mobile tab bar, and links back to admin dashboard', async () => {
    const { wrapper } = await mountAdminProfilePage({
      id: 'admin-1',
      name: 'Marc Kouam',
      phone: '+237670112233',
      platformRole: 'ADMIN',
      email: 'm.kouam@merime.cm',
      city: 'Douala',
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    })

    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
    expect(wrapper.get('a[aria-label="Retour au tableau de bord"]').attributes('href')).toBe(
      '/admin',
    )
    expect(wrapper.text()).toContain('Marc Kouam')
    expect(wrapper.text()).toContain('m.kouam@merime.cm')
    expect(wrapper.text()).toContain('Déconnexion')
    wrapper.unmount()
  })

  it('redirects non-ADMIN users to /profil', async () => {
    const { router } = await mountAdminProfilePage({
      id: 'user-1',
      name: 'Patient',
      phone: '+237689001234',
      platformRole: 'USER',
      email: null,
      city: null,
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    })

    expect(router.currentRoute.value.name).toBe('profile')
  })
})
