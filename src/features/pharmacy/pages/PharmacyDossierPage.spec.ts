import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  getPharmacyDossier,
  PharmacyError,
  updatePharmacyDocument,
  uploadPharmacyDocument,
} from '../services/pharmacy-api'
import PharmacyDossierPage from './PharmacyDossierPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    getPharmacyDossier: vi.fn<typeof actual.getPharmacyDossier>(),
    uploadPharmacyDocument: vi.fn<typeof actual.uploadPharmacyDocument>(),
    updatePharmacyDocument: vi.fn<typeof actual.updatePharmacyDocument>(),
  }
})

const mockedGetDossier = vi.mocked(getPharmacyDossier)
const mockedUploadDoc = vi.mocked(uploadPharmacyDocument)
const mockedUpdateDoc = vi.mocked(updatePharmacyDocument)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountDossierPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      {
        path: '/pharmacie/:pharmacyId/espace',
        name: 'pharmacy-workspace',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/dossier',
        name: 'pharmacy-dossier',
        component: PharmacyDossierPage,
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/dossier`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyDossierPage, {
    global: {
      plugins: [createPinia(), i18n, router, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyDossierPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders dossier status, responsible pharmacist, and mandatory/optional documents', async () => {
    mockedGetDossier.mockResolvedValue({
      id: PHARMACY_ID,
      name: "Pharmacie d'Akwa",
      city: 'Douala',
      neighborhood: 'Akwa',
      pharmacistName: 'Dr. Jean-Paul Mbarga',
      onpcNumber: 'ONPC-2024-0842',
      status: 'ACTION_REQUIRED',
      createdAt: '2026-12-30T10:00:00.000Z',
      verifiedAt: null,
      actionRequiredMessage: 'Merci de renvoyer une photo plus nette.',
      documents: [
        {
          id: '00000000-0000-4000-8000-000000000020',
          type: 'EXERCISE_AUTHORIZATION',
          fileName: 'autorisation-exercice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1228800,
          status: 'REJECTED',
        },
        {
          id: '00000000-0000-4000-8000-000000000021',
          type: 'ONPC_ATTESTATION',
          fileName: 'attestation-onpc.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 860160,
          status: 'APPROVED',
        },
      ],
    })

    const { wrapper } = await mountDossierPage()

    expect(wrapper.text()).toContain('Dossier & agrément')
    expect(wrapper.text()).toContain('Action requise')
    expect(wrapper.text()).toContain('Merci de renvoyer une photo plus nette.')
    expect(wrapper.text()).toContain('Dr. Jean-Paul Mbarga')
    expect(wrapper.text()).toContain('ONPC-2024-0842')
    expect(wrapper.text()).toContain('autorisation-exercice.pdf')
    expect(wrapper.text()).toContain('Refusée')
    expect(wrapper.text()).toContain('Valide')
    expect(wrapper.text()).toContain('Non fournie')
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
  })

  it('opens update sheet and submits a new document', async () => {
    mockedGetDossier.mockResolvedValue({
      id: PHARMACY_ID,
      name: "Pharmacie d'Akwa",
      city: 'Douala',
      neighborhood: 'Akwa',
      pharmacistName: 'Dr. Jean-Paul Mbarga',
      onpcNumber: 'ONPC-2024-0842',
      status: 'ACTION_REQUIRED',
      createdAt: '2026-12-30T10:00:00.000Z',
      verifiedAt: null,
      actionRequiredMessage: null,
      documents: [
        {
          id: '00000000-0000-4000-8000-000000000020',
          type: 'EXERCISE_AUTHORIZATION',
          fileName: 'autorisation-exercice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1228800,
          status: 'REJECTED',
        },
      ],
    })
    mockedUploadDoc.mockResolvedValue({
      type: 'EXERCISE_AUTHORIZATION',
      fileName: 'nouvelle-autorisation.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 512000,
      storageKey: 'pharmacies/onboarding/user-1/nouvelle-autorisation.pdf',
    })
    mockedUpdateDoc.mockResolvedValue({
      id: PHARMACY_ID,
      name: "Pharmacie d'Akwa",
      city: 'Douala',
      neighborhood: 'Akwa',
      pharmacistName: 'Dr. Jean-Paul Mbarga',
      onpcNumber: 'ONPC-2024-0842',
      status: 'PENDING_VERIFICATION',
      createdAt: '2026-12-30T10:00:00.000Z',
      verifiedAt: null,
      actionRequiredMessage: null,
      documents: [
        {
          id: '00000000-0000-4000-8000-000000000020',
          type: 'EXERCISE_AUTHORIZATION',
          fileName: 'nouvelle-autorisation.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 512000,
          status: 'PENDING',
        },
      ],
    })

    const { wrapper } = await mountDossierPage()

    const updateButton = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Mettre à jour un document'))
    expect(updateButton).toBeDefined()
    await updateButton!.trigger('click')
    await flushPromises()

    const fileInput = document.body.querySelector(
      '#dossier-doc-file-input',
    ) as HTMLInputElement
    expect(fileInput).toBeTruthy()
    const file = new File(['%PDF-1.4'], 'nouvelle-autorisation.pdf', {
      type: 'application/pdf',
    })
    Object.defineProperty(fileInput, 'files', { value: [file], configurable: true })
    fileInput.dispatchEvent(new Event('change'))
    await flushPromises()

    const submitButton = Array.from(document.body.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Envoyer'),
    )
    expect(submitButton).toBeTruthy()
    submitButton!.click()
    await flushPromises()

    expect(mockedUploadDoc).toHaveBeenCalledWith('EXERCISE_AUTHORIZATION', file)
    expect(mockedUpdateDoc).toHaveBeenCalledWith(PHARMACY_ID, {
      type: 'EXERCISE_AUTHORIZATION',
      fileName: 'nouvelle-autorisation.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 512000,
      storageKey: 'pharmacies/onboarding/user-1/nouvelle-autorisation.pdf',
    })
    expect(wrapper.text()).toContain('Document mis à jour avec succès.')
  })

  it('redirects to login when unauthenticated', async () => {
    mockedGetDossier.mockRejectedValue(new PharmacyError('unauthenticated'))

    const { router } = await mountDossierPage()

    expect(router.currentRoute.value.name).toBe('login')
  })
})
