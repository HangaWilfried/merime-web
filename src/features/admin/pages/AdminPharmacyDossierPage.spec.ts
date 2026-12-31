import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminPharmacyDossierDto,
  AdminPharmacyStatusResponseDto,
  AdminRejectPharmacyDto,
  AdminRequestPhotoDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminPharmacyDossierPage from './AdminPharmacyDossierPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const getDossierMock = vi.hoisted(() => vi.fn<(id: string) => Promise<AdminPharmacyDossierDto>>())
const approveMock = vi.hoisted(() =>
  vi.fn<(id: string) => Promise<AdminPharmacyStatusResponseDto>>(),
)
const requestPhotoMock = vi.hoisted(() =>
  vi.fn<(id: string, body: AdminRequestPhotoDto) => Promise<AdminPharmacyStatusResponseDto>>(),
)
const rejectMock = vi.hoisted(() =>
  vi.fn<(id: string, body: AdminRejectPharmacyDto) => Promise<AdminPharmacyStatusResponseDto>>(),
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
  adminPendingPharmaciesQueryKey: ['admin', 'pharmacies', 'pending'],
  adminPharmacyDossierQueryKey: (id: string) => ['admin', 'pharmacies', 'dossier', id],
  getAdminPharmacyDossier: getDossierMock,
  approveAdminPharmacy: approveMock,
  requestAdminPharmacyPhoto: requestPhotoMock,
  rejectAdminPharmacy: rejectMock,
}))

const sampleDossier: AdminPharmacyDossierDto = {
  id: '00000000-0000-4000-8000-000000000011',
  name: 'Pharmacie Saint-Luc',
  city: 'Douala',
  neighborhood: 'Akwa',
  counterPhone: '+237699421805',
  landmark: 'Bd de la Liberté, face Total',
  latitude: 4.0511,
  longitude: 9.7679,
  pharmacistName: 'Dr. Mireille Ngassa',
  onpcNumber: 'ONPC-2023-1104',
  status: 'PENDING_VERIFICATION',
  createdAt: '2026-12-30T20:00:00.000Z',
  documents: [
    {
      id: '00000000-0000-4000-8000-000000000101',
      type: 'EXERCISE_AUTHORIZATION',
      fileName: 'agrement.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245760,
      status: 'PENDING',
      viewUrl: 'https://s3.example.com/agrement.pdf?signed=1',
    },
  ],
}

async function mountDossierPage() {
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
        component: AdminPharmacyDossierPage,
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
  await router.push('/admin/dossiers/00000000-0000-4000-8000-000000000011')
  await router.isReady()

  const wrapper = mount(AdminPharmacyDossierPage, {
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

describe('AdminPharmacyDossierPage', () => {
  it('renders pharmacy info, uploaded documents, and verification actions', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDossierMock.mockResolvedValue(sampleDossier)

    const { wrapper } = await mountDossierPage()

    expect(wrapper.text()).toContain('Pharmacie Saint-Luc')
    expect(wrapper.text()).toContain('Akwa, Douala')
    expect(wrapper.text()).toContain('Bd de la Liberté, face Total')
    expect(wrapper.text()).toContain('+237 6 99 42 18 05')
    expect(wrapper.text()).toContain('Dr. Mireille Ngassa')
    expect(wrapper.text()).toContain('ONPC-2023-1104')
    expect(wrapper.text()).toContain('Pièces téléversées (1)')
    expect(wrapper.text()).toContain("Autorisation d'exercice")
    expect(wrapper.text()).toContain('240 Ko')
    expect(wrapper.text()).not.toContain('agrement.pdf')
    expect(wrapper.text()).toContain("Valider l'officine")
    expect(wrapper.text()).toContain('Demander photo')
    expect(wrapper.text()).toContain('Refuser / Doublon')
  })

  it('approves pharmacy after confirmation and redirects back to pending list', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDossierMock.mockResolvedValue(sampleDossier)
    approveMock.mockResolvedValue({
      id: sampleDossier.id,
      status: 'ACTIVE',
    })

    const { wrapper, router } = await mountDossierPage()

    const validateBtn = wrapper.findAll('button').find((b) => b.text().includes("Valider l'officine"))
    expect(validateBtn).toBeDefined()
    await validateBtn!.trigger('click')
    await flushPromises()

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmer'),
    )
    expect(confirmBtn).toBeDefined()
    confirmBtn!.click()
    await flushPromises()

    expect(approveMock).toHaveBeenCalledWith(sampleDossier.id)
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-pending-pharmacies')
    })
  })

  it('rejects pharmacy using an enum reasonCode', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDossierMock.mockResolvedValue(sampleDossier)
    rejectMock.mockResolvedValue({
      id: sampleDossier.id,
      status: 'REJECTED',
    })

    const { wrapper, router } = await mountDossierPage()

    const rejectBtn = wrapper.findAll('button').find((b) => b.text().includes('Refuser / Doublon'))
    expect(rejectBtn).toBeDefined()
    await rejectBtn!.trigger('click')
    await flushPromises()

    const confirmRejectBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmer le refus'),
    )
    expect(confirmRejectBtn).toBeDefined()
    confirmRejectBtn!.click()
    await flushPromises()

    expect(rejectMock).toHaveBeenCalledWith(sampleDossier.id, {
      reasonCode: 'DUPLICATE_PHARMACY',
    })
    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-pending-pharmacies')
    })
  })

  it('requests a photo with predefined chips and reveals input only when Autre is selected', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDossierMock.mockResolvedValue(sampleDossier)
    requestPhotoMock.mockResolvedValue({
      id: sampleDossier.id,
      status: 'ACTION_REQUIRED',
    })

    const { wrapper } = await mountDossierPage()

    const photoBtn = wrapper.findAll('button').find((b) => b.text().includes('Demander photo'))
    expect(photoBtn).toBeDefined()
    await photoBtn!.trigger('click')
    await flushPromises()

    expect(
      document.body.querySelector('input[placeholder*="Motif court"]'),
    ).toBeNull()

    const otherChip = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Autre',
    )
    expect(otherChip).toBeDefined()
    otherChip!.click()
    await flushPromises()

    const customInput = document.body.querySelector(
      'input[placeholder*="Motif court"]',
    ) as HTMLInputElement
    expect(customInput).not.toBeNull()
    customInput.value = 'Photo de la façade illisible'
    customInput.dispatchEvent(new Event('input'))
    await flushPromises()

    const sendBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Envoyer',
    )
    expect(sendBtn).toBeDefined()
    sendBtn!.click()
    await flushPromises()

    expect(requestPhotoMock).toHaveBeenCalledWith(sampleDossier.id, {
      documentType: 'EXERCISE_AUTHORIZATION',
      message: 'Photo de la façade illisible',
    })
  })

  it('returns to the previous admin page when clicking back', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getDossierMock.mockResolvedValue({ ...sampleDossier, status: 'ACTIVE' })

    const { wrapper, router } = await mountDossierPage()
    await wrapper.get('button[aria-label="Retour"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('admin-pharmacies')
  })

  it('redirects non-ADMIN users to profile', async () => {
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    getDossierMock.mockRejectedValue(new AdminError('forbidden'))

    const { router } = await mountDossierPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })
})
