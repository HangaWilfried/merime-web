import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminPharmaciesListResponseDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import type { AdminPharmaciesFilterParams } from '../services/admin-api'
import AdminPharmaciesPage from './AdminPharmaciesPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const listAdminPharmaciesMock = vi.hoisted(() =>
  vi.fn<(query?: AdminPharmaciesFilterParams) => Promise<AdminPharmaciesListResponseDto>>(),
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
    constructor(
      readonly reason: 'unauthenticated' | 'forbidden' | 'not-found' | 'conflict' | 'unavailable',
    ) {
      super(reason)
    }
  },
  adminPharmaciesQueryKey: (filters: AdminPharmaciesFilterParams) => [
    'admin',
    'pharmacies',
    'list',
    filters,
  ],
  listAdminPharmacies: listAdminPharmaciesMock,
}))

const sampleList: AdminPharmaciesListResponseDto = {
  total: 2,
  items: [
    {
      id: '00000000-0000-4000-8000-000000000011',
      name: "Pharmacie d'Akwa",
      city: 'Douala',
      neighborhood: 'Akwa',
      counterPhone: '+237699112233',
      status: 'ACTIVE',
      createdAt: '2026-12-30T20:00:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000012',
      name: 'Pharmacie de Deïdo',
      city: 'Douala',
      neighborhood: 'Deïdo',
      counterPhone: '+237655304412',
      status: 'SUSPENDED',
      createdAt: '2026-12-30T19:00:00.000Z',
    },
  ],
  cities: ['Douala'],
  neighborhoods: ['Akwa', 'Deïdo'],
}

async function mountAdminPharmaciesPage() {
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
        path: '/admin/dossiers/:id',
        name: 'admin-pharmacy-dossier',
        component: { template: '<div>Dossier</div>' },
      },
      {
        path: '/admin/pharmacies',
        name: 'admin-pharmacies',
        component: AdminPharmaciesPage,
      },
      {
        path: '/admin/pharmacies/:id',
        name: 'admin-pharmacy-detail',
        component: { template: '<div>Detail</div>' },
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
  await router.push('/admin/pharmacies')
  await router.isReady()

  const wrapper = mount(AdminPharmaciesPage, {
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

describe('AdminPharmaciesPage', () => {
  beforeEach(() => {
    listAdminPharmaciesMock.mockReset()
  })

  it('renders pharmacies list, stacked status badges, and active Pharmacies nav item', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminPharmaciesMock.mockResolvedValue(sampleList)

    const { wrapper } = await mountAdminPharmaciesPage()

    expect(wrapper.text()).toContain('Pharmacies')
    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('Douala, Akwa · +237 6 99 11 22 33')
    expect(wrapper.text()).toContain('Active')
    expect(wrapper.text()).toContain('Pharmacie de Deïdo')
    expect(wrapper.text()).toContain('Suspendue')

    const activeMobileLink = wrapper.find('nav[aria-label="Navigation mobile"] a[aria-current="page"]')
    expect(activeMobileLink.text()).toContain('Pharmacies')
  })

  it('applies status filter from the bottom sheet', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminPharmaciesMock.mockResolvedValue(sampleList)

    const { wrapper } = await mountAdminPharmaciesPage()

    await wrapper
      .get('button[aria-label="Filtrer par statut, ville et quartier"]')
      .trigger('click')
    await flushPromises()

    const activeChip = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Actives'),
    )
    expect(activeChip).toBeDefined()
    activeChip!.click()

    const applyBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Appliquer'),
    )
    expect(applyBtn).toBeDefined()
    applyBtn!.click()
    await flushPromises()

    expect(listAdminPharmaciesMock).toHaveBeenLastCalledWith({ status: 'ACTIVE' })
  })

  it('redirects non-ADMIN users to profile', async () => {
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    listAdminPharmaciesMock.mockRejectedValue(new AdminError('forbidden'))

    const { router } = await mountAdminPharmaciesPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })
})
