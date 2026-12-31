import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminCatalogListResponseDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import type { AdminCatalogFilterParams } from '../services/admin-api'
import AdminCatalogPage from './AdminCatalogPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const listAdminCatalogMock = vi.hoisted(() =>
  vi.fn<(query?: AdminCatalogFilterParams) => Promise<AdminCatalogListResponseDto>>(),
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
  adminCatalogQueryKey: (filters: AdminCatalogFilterParams) => ['admin', 'catalog', 'list', filters],
  listAdminCatalog: listAdminCatalogMock,
}))

const sampleCatalog: AdminCatalogListResponseDto = {
  total: 2,
  items: [
    {
      id: '00000000-0000-4000-8000-000000000201',
      brandName: 'Clamoxyl',
      dci: 'Amoxicilline',
      dosage: '500 mg',
      form: 'Gélule',
      laboratory: 'GSK',
      packaging: 'Boîte de 12',
      requiresPrescription: true,
      isActive: true,
      createdAt: '2026-12-30T20:00:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000202',
      brandName: 'Doliprane',
      dci: 'Paracétamol',
      dosage: '1 000 mg',
      form: 'Comprimé',
      laboratory: 'Sanofi',
      packaging: 'Boîte de 8',
      requiresPrescription: false,
      isActive: true,
      createdAt: '2026-12-30T19:00:00.000Z',
    },
  ],
}

async function mountCatalogPage() {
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
        component: AdminCatalogPage,
      },
      {
        path: '/admin/catalogue/ajouter',
        name: 'admin-catalog-create',
        component: { template: '<div>Ajouter</div>' },
      },
      {
        path: '/admin/catalogue/:id',
        name: 'admin-catalog-detail',
        component: { template: '<div>Détail</div>' },
      },
      {
        path: '/admin/catalogue/:id/modifier',
        name: 'admin-catalog-edit',
        component: { template: '<div>Modifier</div>' },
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
  await router.push('/admin/catalogue')
  await router.isReady()

  const wrapper = mount(AdminCatalogPage, {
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

describe('AdminCatalogPage', () => {
  beforeEach(() => {
    listAdminCatalogMock.mockReset()
  })

  it('renders central catalog medicines, prescription badges, and active Catalogue nav item', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminCatalogMock.mockResolvedValue(sampleCatalog)

    const { wrapper } = await mountCatalogPage()

    expect(wrapper.text()).toContain('Catalogue central')
    expect(wrapper.text()).toContain('Clamoxyl 500 mg')
    expect(wrapper.text()).toContain('DCI : Amoxicilline')
    expect(wrapper.text()).toContain('Ordonnance')
    expect(wrapper.text()).toContain('GSK · Gélule · Boîte de 12')
    expect(wrapper.text()).toContain('Doliprane 1 000 mg')

    const activeMobileLink = wrapper.find('nav[aria-label="Navigation mobile"] a[aria-current="page"]')
    expect(activeMobileLink.text()).toContain('Catalogue')
  })

  it('filters catalog by prescription chip', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminCatalogMock.mockResolvedValue(sampleCatalog)

    const { wrapper } = await mountCatalogPage()

    const rxChip = wrapper.findAll('button').find((b) => b.text().includes('Avec ordonnance'))
    expect(rxChip).toBeDefined()
    await rxChip!.trigger('click')
    await flushPromises()

    expect(listAdminCatalogMock).toHaveBeenLastCalledWith({ prescription: 'rx' })
  })

  it('renders empty state when catalog has no medicines', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminCatalogMock.mockResolvedValue({ total: 0, items: [] })

    const { wrapper } = await mountCatalogPage()

    expect(wrapper.text()).toContain('Aucun médicament dans le catalogue')
  })

  it('opens the add method bottom sheet from the + FAB with manual creation link', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    listAdminCatalogMock.mockResolvedValue(sampleCatalog)

    const { wrapper } = await mountCatalogPage()
    await wrapper.get('button[aria-label="Ajouter au catalogue"]').trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('Créer manuellement')
    expect(document.body.textContent).toContain('Importer un fichier')
    const manualLink = document.body.querySelector('a[href="/admin/catalogue/ajouter"]')
    expect(manualLink).not.toBeNull()
    wrapper.unmount()
  })

  it('redirects non-ADMIN users to profile', async () => {
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    listAdminCatalogMock.mockRejectedValue(new AdminError('forbidden'))

    const { router } = await mountCatalogPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })
})
