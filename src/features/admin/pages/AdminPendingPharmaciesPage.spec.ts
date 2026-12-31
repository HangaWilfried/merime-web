import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminPendingPharmaciesResponseDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminPendingPharmaciesPage from './AdminPendingPharmaciesPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const listPendingPharmaciesMock = vi.hoisted(() =>
  vi.fn<() => Promise<AdminPendingPharmaciesResponseDto>>(),
)

vi.mock('@/features/auth', () => ({
  SessionError: class SessionError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'unavailable') {
      super(reason)
    }
  },
  getSession: getSessionMock,
  setPostAuthRedirect: vi.fn<(path: string) => void>(),
}))

vi.mock('../services/admin-api', () => ({
  AdminError: class AdminError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'forbidden' | 'unavailable') {
      super(reason)
    }
  },
  adminPendingPharmaciesQueryKey: ['admin', 'pharmacies', 'pending'],
  listPendingPharmacies: listPendingPharmaciesMock,
}))

const samplePendingList: AdminPendingPharmaciesResponseDto = {
  total: 2,
  items: [
    {
      id: '00000000-0000-4000-8000-000000000011',
      name: 'Pharmacie Saint-Luc',
      city: 'Douala',
      neighborhood: 'Akwa',
      counterPhone: '+237699421805',
      status: 'PENDING_VERIFICATION',
      createdAt: '2026-12-30T20:00:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000012',
      name: 'Pharmacie du Rond-Point',
      city: 'Douala',
      neighborhood: 'Deïdo',
      counterPhone: '+237677153092',
      status: 'ACTION_REQUIRED',
      createdAt: '2026-12-30T19:00:00.000Z',
    },
  ],
}

async function mountPendingPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin-dashboard', component: { template: '<div>Admin</div>' } },
      {
        path: '/admin/dossiers',
        name: 'admin-pending-pharmacies',
        component: AdminPendingPharmaciesPage,
      },
      {
        path: '/admin/dossiers/:id',
        name: 'admin-pharmacy-dossier',
        component: { template: '<div>Dossier</div>' },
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
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div>Session</div>' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div>Connexion</div>' } },
    ],
  })
  await router.push('/admin/dossiers')
  await router.isReady()

  const wrapper = mount(AdminPendingPharmaciesPage, {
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

describe('AdminPendingPharmaciesPage', () => {
  it('renders pending pharmacies list, queue count, and active Dossiers nav item', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listPendingPharmaciesMock.mockResolvedValue(samplePendingList)

    const { wrapper } = await mountPendingPage()

    expect(wrapper.text()).toContain('Dossiers en attente')
    expect(wrapper.text()).toContain('2 à traiter')
    expect(wrapper.text()).toContain('Pharmacie Saint-Luc')
    expect(wrapper.text()).toContain('Akwa · +237 6 99 42 18 05')
    expect(wrapper.text()).toContain('En attente')
    expect(wrapper.text()).toContain('Pharmacie du Rond-Point')
    expect(wrapper.text()).toContain('Action requise')

    const activeMobileLink = wrapper.find('nav[aria-label="Navigation mobile"] a[aria-current="page"]')
    expect(activeMobileLink.text()).toContain('Dossiers')
  })

  it('renders empty state when there are no pending pharmacies', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listPendingPharmaciesMock.mockResolvedValue({ total: 0, items: [] })

    const { wrapper } = await mountPendingPage()

    expect(wrapper.text()).not.toContain('0 à traiter')
    expect(wrapper.text()).toContain('Aucun dossier en attente')
  })

  it('redirects non-ADMIN users to profile', async () => {
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    listPendingPharmaciesMock.mockRejectedValue(new AdminError('forbidden'))

    const { router } = await mountPendingPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })

  it('redirects unauthenticated requests to login', async () => {
    const SessionError = (await import('@/features/auth')).SessionError
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockRejectedValue(new SessionError('unauthenticated'))
    listPendingPharmaciesMock.mockRejectedValue(new AdminError('unauthenticated'))

    const { router } = await mountPendingPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('login')
    })
  })
})
