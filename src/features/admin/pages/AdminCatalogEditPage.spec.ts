import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminCatalogItemDto,
  AdminUpdateMedicineDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminCatalogEditPage from './AdminCatalogEditPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const getAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminCatalogItemDto>>(),
)
const updateAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(id: string, payload: AdminUpdateMedicineDto) => Promise<AdminCatalogItemDto>>(),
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
      readonly duplicate?: AdminCatalogItemDto,
    ) {
      super(reason)
    }
  },
  adminCatalogDetailQueryKey: (id: string) => ['admin', 'catalog', 'detail', id],
  getAdminCatalogMedicine: getAdminCatalogMedicineMock,
  updateAdminCatalogMedicine: updateAdminCatalogMedicineMock,
}))

const sampleMedicine: AdminCatalogItemDto = {
  id: '00000000-0000-4000-8000-000000000201',
  brandName: 'Clamoxyl',
  dci: 'Amoxicilline',
  dosage: '500 mg',
  form: 'Gélule',
  laboratory: 'GSK',
  packaging: 'Boîte de 12',
  requiresPrescription: true,
  isActive: true,
  createdAt: '2026-12-31T00:00:00.000Z',
}

async function mountEditPage(id = sampleMedicine.id) {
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
      {
        path: '/admin/catalogue/:id',
        name: 'admin-catalog-detail',
        component: { template: '<div>Détail</div>' },
      },
      {
        path: '/admin/catalogue/:id/modifier',
        name: 'admin-catalog-edit',
        component: AdminCatalogEditPage,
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
  await router.push(`/admin/catalogue/${id}/modifier`)
  await router.isReady()

  const wrapper = mount(AdminCatalogEditPage, {
    global: {
      plugins: [
        router,
        i18n,
        [
          VueQueryPlugin,
          {
            queryClient: new QueryClient({
              defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
            }),
          },
        ],
      ],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('AdminCatalogEditPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'fr'
    getSessionMock.mockResolvedValue({
      id: 'admin-1',
      name: 'Aminata Admin',
      phone: '+221770000000',
      platformRole: 'ADMIN',
    })
    getAdminCatalogMedicineMock.mockResolvedValue(sampleMedicine)
  })

  it('loads medicine detail, pre-fills fields, and saves changes without status toggle', async () => {
    updateAdminCatalogMedicineMock.mockResolvedValueOnce({
      ...sampleMedicine,
      dosage: '1000 mg',
    })

    const { wrapper } = await mountEditPage()
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
    expect(wrapper.find('#edit-catalog-status-toggle').exists()).toBe(false)
    expect((wrapper.get('#edit-brand-name').element as HTMLInputElement).value).toBe('Clamoxyl')
    expect((wrapper.get('#edit-dosage').element as HTMLInputElement).value).toBe('500')

    await wrapper.get('#edit-dosage').setValue('1000')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(updateAdminCatalogMedicineMock).toHaveBeenCalledWith(sampleMedicine.id, {
        brandName: 'Clamoxyl',
        dci: 'Amoxicilline',
        dosage: '1000 mg',
        form: 'Gélule',
        laboratory: 'GSK',
        packaging: 'Boîte de 12',
        requiresPrescription: true,
      })
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="catalog-edit-success"]').text()).toContain(
      'Modifications enregistrées',
    )
    wrapper.unmount()
  })

  it('opens the duplicate alert modal on 409 conflict with Annuler and Voir la fiche', async () => {
    const { AdminError } = await import('../services/admin-api')
    const duplicateItem: AdminCatalogItemDto = {
      ...sampleMedicine,
      id: '00000000-0000-4000-8000-000000000202',
      brandName: 'Doliprane',
      dci: 'Paracétamol',
    }
    updateAdminCatalogMedicineMock.mockRejectedValueOnce(new AdminError('conflict', duplicateItem))

    const { wrapper } = await mountEditPage()
    await wrapper.get('#edit-brand-name').setValue('Doliprane')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Doublon potentiel détecté')
    })
    const viewLink = Array.from(document.body.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voir la fiche'),
    )
    expect(viewLink?.getAttribute('href')).toBe(`/admin/catalogue/${duplicateItem.id}`)
    wrapper.unmount()
  })

  it('renders not-found message on 404', async () => {
    const { AdminError } = await import('../services/admin-api')
    getAdminCatalogMedicineMock.mockRejectedValueOnce(new AdminError('not-found'))

    const { wrapper } = await mountEditPage('00000000-0000-4000-8000-000000000999')
    expect(wrapper.text()).toContain('Médicament introuvable.')
    wrapper.unmount()
  })

  it('redirects non-ADMIN users back to /profil', async () => {
    getSessionMock.mockResolvedValueOnce({
      id: 'user-1',
      name: 'Patient',
      phone: '+221771112233',
      platformRole: 'USER',
    })

    const { router } = await mountEditPage()
    expect(router.currentRoute.value.name).toBe('profile')
  })
})
