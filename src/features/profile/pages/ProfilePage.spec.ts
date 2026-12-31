import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type { UserProfileDto } from '@/shared/api/generated/types.gen'
import ProfilePage from './ProfilePage.vue'

const getMyProfileMock = vi.hoisted(() => vi.fn<() => Promise<UserProfileDto>>())
const logoutMock = vi.hoisted(() => vi.fn<() => Promise<void>>(async () => undefined))

vi.mock('../services/profile-api', () => ({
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

async function mountProfilePage(profile: UserProfileDto) {
  getMyProfileMock.mockResolvedValue(profile)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profil', name: 'profile', component: ProfilePage },
      { path: '/profil/modifier', name: 'profile-edit', component: { template: '<div />' } },
      { path: '/pharmacie/enregistrer', name: 'pharmacy-register', component: { template: '<div />' } },
      {
        path: '/pharmacie/:pharmacyId/espace',
        name: 'pharmacy-workspace',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/dossier',
        name: 'pharmacy-dossier',
        component: { template: '<div />' },
      },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div />' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
    ],
  })
  await router.push('/profil')
  await router.isReady()
  const wrapper = mount(ProfilePage, {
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
  return wrapper
}

describe('ProfilePage', () => {
  it('shows user identity, Stitch session, preferences, and pharmacy cards', async () => {
    const wrapper = await mountProfilePage({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: 'patient@example.com',
      city: 'Douala',
      neighborhood: 'Akwa',
      avatarUrl: null,
      pharmacies: [
        {
          id: '00000000-0000-4000-8000-000000000099',
          name: "Pharmacie d'Akwa",
          city: 'Douala',
          neighborhood: 'Akwa',
          status: 'PENDING_VERIFICATION',
          role: 'OWNER',
        },
      ],
    })

    expect(wrapper.text()).toContain('Patient Merime')
    expect(wrapper.text()).toContain('+237 689 00 12 34')
    expect(wrapper.text()).toContain('Douala')
    expect(wrapper.text()).toContain('Akwa')
    expect(wrapper.text()).not.toContain('patient@example.com')
    expect(wrapper.text()).toContain('Session en cours')
    expect(wrapper.text()).toContain('Pass actif')
    expect(wrapper.text()).toContain('Notifications')
    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('En vérification')
    expect(wrapper.text()).toContain('Déconnexion')
    expect(wrapper.find('aside[aria-label="Navigation principale"]').exists()).toBe(true)
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(true)
  })

  it('shows administrator email without pharmacy registration or location fields', async () => {
    const wrapper = await mountProfilePage({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
      email: 'admin@example.com',
      city: null,
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    })

    expect(wrapper.text()).toContain('Profil')
    expect(wrapper.text()).toContain('admin@example.com')
    expect(wrapper.text()).not.toContain('Quartier')
    expect(wrapper.text()).not.toContain('Enregistrer ma pharmacie')
  })

  it('requires confirmation in an alert dialog before logging out', async () => {
    logoutMock.mockClear()
    const wrapper = await mountProfilePage({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
      email: 'patient@example.com',
      city: 'Douala',
      neighborhood: 'Akwa',
      avatarUrl: null,
      pharmacies: [],
    })

    const trigger = wrapper.findAll('button').find((btn) => btn.text().includes('Déconnexion'))
    expect(trigger).toBeDefined()
    await trigger!.trigger('click')
    await flushPromises()

    expect(logoutMock).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Se déconnecter ?')

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Confirmer la déconnexion'),
    )
    expect(confirmBtn).toBeDefined()
    confirmBtn!.click()
    await flushPromises()

    expect(logoutMock).toHaveBeenCalledOnce()
  })

  it('hides the current session card for ADMIN users', async () => {
    const wrapper = await mountProfilePage({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Admin Merime',
      phone: '+237689009999',
      platformRole: 'ADMIN',
      email: 'admin@example.com',
      city: 'Douala',
      neighborhood: null,
      avatarUrl: null,
      pharmacies: [],
    })

    expect(wrapper.text()).toContain('Admin Merime')
    expect(wrapper.find('[aria-label="Session en cours"]').exists()).toBe(false)
  })
})
