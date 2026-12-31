import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminPharmacyDetailDto,
  AdminPharmacyStatusResponseDto,
  AdminSuspendPharmacyDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminPharmacyDetailPage from './AdminPharmacyDetailPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const getDetailMock = vi.hoisted(() => vi.fn<(id: string) => Promise<AdminPharmacyDetailDto>>())
const suspendMock = vi.hoisted(() =>
  vi.fn<(id: string, payload: AdminSuspendPharmacyDto) => Promise<AdminPharmacyStatusResponseDto>>(),
)
const reactivateMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminPharmacyStatusResponseDto>>(),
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
  adminDashboardQueryKey: ['admin', 'dashboard'],
  adminPharmaciesQueryKey: () => ['admin', 'pharmacies', 'list', {}],
  adminPharmacyDetailQueryKey: (id: string) => ['admin', 'pharmacies', 'detail', id],
  getAdminPharmacyDetail: getDetailMock,
  suspendAdminPharmacy: suspendMock,
  reactivateAdminPharmacy: reactivateMock,
}))

const activePharmacyDetail: AdminPharmacyDetailDto = {
  id: '00000000-0000-4000-8000-000000000011',
  name: "Pharmacie d'Akwa",
  city: 'Douala',
  neighborhood: 'Akwa',
  landmark: 'Rue Joss',
  counterPhone: '+237699112233',
  pharmacistName: 'Dr. Jean-Paul Mbarga',
  onpcNumber: 'ONPC-DLA-0412',
  status: 'ACTIVE',
  createdAt: '2024-03-12T10:00:00.000Z',
  productsCount: 0,
  reservations30d: 0,
  membersCount: 3,
  verifiedAt: '2024-03-12T12:00:00.000Z',
  suspendedAt: null,
  suspensionReasonCode: undefined,
  suspensionCustomReason: null,
}

async function mountDetailPage() {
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
        path: '/admin/pharmacies/:id',
        name: 'admin-pharmacy-detail',
        component: AdminPharmacyDetailPage,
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
  await router.push('/admin/pharmacies/00000000-0000-4000-8000-000000000011')
  await router.isReady()

  const wrapper = mount(AdminPharmacyDetailPage, {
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

describe('AdminPharmacyDetailPage', () => {
  beforeEach(() => {
    getDetailMock.mockReset()
    suspendMock.mockReset()
    reactivateMock.mockReset()
  })

  it('renders active pharmacy detail and opens suspend bottom sheet', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDetailMock.mockResolvedValue(activePharmacyDetail)
    suspendMock.mockResolvedValue({ id: activePharmacyDetail.id, status: 'SUSPENDED' })

    const { wrapper } = await mountDetailPage()

    expect(wrapper.text()).toContain('Détail pharmacie')
    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('ONPC-DLA-0412')
    expect(wrapper.text()).toContain('Titulaire : Dr. Jean-Paul Mbarga')
    expect(wrapper.text()).toContain('Douala · Akwa, Rue Joss')
    expect(wrapper.text()).toContain('+237 6 99 11 22 33')
    expect(wrapper.text()).toContain('3 membres actifs')
    expect(wrapper.text()).toContain('Suspendre la pharmacie')

    const suspendBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Suspendre la pharmacie'))
    await suspendBtn!.trigger('click')
    await flushPromises()

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Suspendre',
    )
    expect(confirmBtn).toBeDefined()
    confirmBtn!.click()
    await flushPromises()

    expect(suspendMock).toHaveBeenCalledWith(activePharmacyDetail.id, {
      reasonCode: 'EXPIRED_LICENSE',
    })
  })

  it('renders suspended banner and reactivates suspended pharmacy', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDetailMock.mockResolvedValue({
      ...activePharmacyDetail,
      status: 'SUSPENDED',
      suspendedAt: '2026-12-26T10:00:00.000Z',
      suspensionReasonCode: 'EXPIRED_LICENSE',
    })
    reactivateMock.mockResolvedValue({ id: activePharmacyDetail.id, status: 'ACTIVE' })

    const { wrapper } = await mountDetailPage()

    expect(wrapper.text()).toContain('Suspendue le')
    expect(wrapper.text()).toContain('Motif : Agrément expiré.')
    expect(wrapper.text()).toContain('Réactiver la pharmacie')

    const reactivateBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Réactiver la pharmacie'))
    await reactivateBtn!.trigger('click')
    await flushPromises()

    const confirmReactivateBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Réactiver',
    )
    expect(confirmReactivateBtn).toBeDefined()
    confirmReactivateBtn!.click()
    await flushPromises()

    expect(reactivateMock).toHaveBeenCalledWith(activePharmacyDetail.id)
  })
})
