import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminCatalogItemDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminCatalogDetailPage from './AdminCatalogDetailPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const getAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminCatalogItemDto>>(),
)
const archiveAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminCatalogItemDto>>(),
)
const reactivateAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminCatalogItemDto>>(),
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
  adminCatalogDetailQueryKey: (id: string) => ['admin', 'catalog', 'detail', id],
  getAdminCatalogMedicine: getAdminCatalogMedicineMock,
  archiveAdminCatalogMedicine: archiveAdminCatalogMedicineMock,
  reactivateAdminCatalogMedicine: reactivateAdminCatalogMedicineMock,
}))

const activeMedicine: AdminCatalogItemDto = {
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

async function mountDetailPage(id = activeMedicine.id) {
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
        component: AdminCatalogDetailPage,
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
  await router.push(`/admin/catalogue/${id}`)
  await router.isReady()

  const wrapper = mount(AdminCatalogDetailPage, {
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

describe('AdminCatalogDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'fr'
    getSessionMock.mockResolvedValue({
      id: 'admin-1',
      name: 'Aminata Admin',
      phone: '+221770000000',
      platformRole: 'ADMIN',
    })
  })

  it('renders active medicine detail, edit link, and archives via bottom sheet', async () => {
    getAdminCatalogMedicineMock.mockResolvedValueOnce(activeMedicine)
    archiveAdminCatalogMedicineMock.mockResolvedValueOnce({ ...activeMedicine, isActive: false })

    const { wrapper } = await mountDetailPage()
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="medicine-status-pill"]').text()).toBe('Actif')
    expect(wrapper.get('[data-testid="medicine-stats-grid"]').text()).toContain('Officines')
    expect(wrapper.get('[data-testid="medicine-stats-grid"]').text()).toContain('Résa (30j)')
    expect(wrapper.get('[data-testid="medicine-stats-grid"]').text()).toContain('Ajouté le')
    expect(wrapper.text()).toContain('Clamoxyl 500 mg')
    expect(wrapper.get(`a[href="/admin/catalogue/${activeMedicine.id}/modifier"]`).text()).toContain(
      'Modifier le médicament',
    )

    const archiveButton = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Archiver du catalogue'))
    expect(archiveButton).toBeDefined()
    await archiveButton?.trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('Archiver Clamoxyl 500 mg ?')
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Archiver',
    )
    confirmBtn?.click()
    await flushPromises()

    expect(archiveAdminCatalogMedicineMock).toHaveBeenCalledWith(activeMedicine.id)
    expect(wrapper.get('[data-testid="medicine-status-pill"]').text()).toBe('Archivé')
    expect(wrapper.get('[data-testid="medicine-archived-banner"]').text()).toContain(
      'Médicament archivé',
    )
    wrapper.unmount()
  })

  it('renders archived medicine detail and reactivates directly', async () => {
    getAdminCatalogMedicineMock.mockResolvedValueOnce({ ...activeMedicine, isActive: false })
    reactivateAdminCatalogMedicineMock.mockResolvedValueOnce(activeMedicine)

    const { wrapper } = await mountDetailPage()
    expect(wrapper.get('[data-testid="medicine-status-pill"]').text()).toBe('Archivé')
    expect(wrapper.find('[data-testid="medicine-archived-banner"]').exists()).toBe(true)

    const restoreBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Réactiver dans le catalogue'))
    expect(restoreBtn).toBeDefined()
    await restoreBtn?.trigger('click')
    await flushPromises()

    expect(reactivateAdminCatalogMedicineMock).toHaveBeenCalledWith(activeMedicine.id)
    expect(wrapper.get('[data-testid="medicine-status-pill"]').text()).toBe('Actif')
    expect(wrapper.find('[data-testid="medicine-archived-banner"]').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toContain(
      'Médicament réactivé dans le catalogue',
    )

    vi.useFakeTimers()
    // Trigger toast dismissal by waiting past default 3500ms duration
    reactivateAdminCatalogMedicineMock.mockResolvedValueOnce(activeMedicine)
    const restoreBtnAgain = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Réactiver dans le catalogue'))
    expect(restoreBtnAgain).toBeUndefined()
    vi.useRealTimers()
    wrapper.unmount()
  })

  it('renders not-found state on 404', async () => {
    const { AdminError } = await import('../services/admin-api')
    getAdminCatalogMedicineMock.mockRejectedValueOnce(new AdminError('not-found'))

    const { wrapper } = await mountDetailPage('00000000-0000-4000-8000-000000000999')
    expect(wrapper.text()).toContain('Médicament introuvable.')
    wrapper.unmount()
  })
})
