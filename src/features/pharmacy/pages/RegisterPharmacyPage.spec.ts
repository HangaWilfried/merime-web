import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
} from '@/shared/api/generated/types.gen'
import RegisterPharmacyPage from './RegisterPharmacyPage.vue'

const uploadPharmacyDocumentMock = vi.hoisted(() =>
  vi.fn<(type: CreatePharmacyDocumentDto['type'], file: File) => Promise<CreatePharmacyDocumentDto>>(),
)
const deleteOnboardingDocumentMock = vi.hoisted(() =>
  vi.fn<(storageKey: string) => Promise<void>>(),
)
const createPharmacyMock = vi.hoisted(() =>
  vi.fn<(payload: CreatePharmacyDto) => Promise<void>>(),
)

vi.mock('../services/pharmacy-api', () => ({
  PharmacyError: class PharmacyError extends Error {
    constructor(
      readonly reason:
        | 'unauthenticated'
        | 'onpc-conflict'
        | 'document-invalid'
        | 'upload-failed'
        | 'unavailable',
    ) {
      super(reason)
    }
  },
  uploadPharmacyDocument: uploadPharmacyDocumentMock,
  deleteOnboardingDocument: deleteOnboardingDocumentMock,
  createPharmacy: createPharmacyMock,
}))

async function mountRegisterPharmacyPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pharmacie/enregistrer', name: 'pharmacy-register', component: RegisterPharmacyPage },
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div />' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
    ],
  })
  await router.push('/pharmacie/enregistrer')
  await router.isReady()

  const wrapper = mount(RegisterPharmacyPage, {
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

describe('RegisterPharmacyPage', () => {
  it('walks through the 3-step flow and submits pharmacy with S3 documents', async () => {
    uploadPharmacyDocumentMock.mockImplementation(async (type, file) => ({
      type,
      fileName: file.name,
      mimeType: file.type as CreatePharmacyDocumentDto['mimeType'],
      sizeBytes: file.size,
      storageKey: `pharmacies/onboarding/user-1/${type}.pdf`,
    }))

    createPharmacyMock.mockResolvedValue(undefined)

    const { wrapper, router } = await mountRegisterPharmacyPage()

    // Step 1/3
    expect(wrapper.text()).toContain('Identité rapide')
    expect(wrapper.text()).toContain('1/3')

    await wrapper.get('#pharmacy-name').setValue('Pharmacie de la Côte')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Sélectionnez un quartier.')
    })

    // Set neighborhood value via Select component model update
    const selectTriggers = wrapper.findAllComponents({ name: 'Select' })
    await selectTriggers[1]!.vm.$emit('update:modelValue', 'Akwa')
    await wrapper.get('#counter-phone').setValue('699421805')
    await wrapper.get('form').trigger('submit')

    // Step 2/3
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Repère, horaires & garde')
      expect(wrapper.text()).toContain('2/3')
    })

    await wrapper.get('#landmark-input').setValue('Près du carrefour Akwa Palace')
    const sundayBtn = wrapper
      .findAll('button')
      .find((btn) => btn.attributes('aria-label') === 'Dimanche')
    expect(sundayBtn?.attributes('aria-pressed')).toBe('false')
    await sundayBtn!.trigger('click')
    expect(sundayBtn?.attributes('aria-pressed')).toBe('true')
    await wrapper.get('form').trigger('submit')

    // Step 3/3
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Pièce & soumission')
      expect(wrapper.text()).toContain('3/3')
    })

    await wrapper.get('#pharmacist-name').setValue('Dr. Jean-Paul Mbarga')
    await wrapper.get('#onpc-number').setValue('ONPC-2024-0842')

    // Upload the 3 mandatory documents
    const addButtons = wrapper.findAll('button').filter((btn) => btn.text().includes('Ajouter'))
    expect(addButtons.length).toBeGreaterThanOrEqual(3)

    const docInput = wrapper.get('#pharmacy-doc-input')
    for (let i = 0; i < 3; i += 1) {
      await addButtons[i]!.trigger('click')
      const file = new File(['%PDF-1.4'], `doc-${i}.pdf`, { type: 'application/pdf' })
      Object.defineProperty(docInput.element, 'files', { value: [file], configurable: true })
      await docInput.trigger('change')
      await flushPromises()
    }

    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => {
      expect(createPharmacyMock).toHaveBeenCalledOnce()
      expect(router.currentRoute.value.name).toBe('profile')
    })

    const submitted = createPharmacyMock.mock.calls[0]?.[0]
    expect(submitted?.name).toBe('Pharmacie de la Côte')
    expect(submitted?.counterPhone).toBe('+237699421805')
    expect(submitted?.schedules).toHaveLength(9)
    expect(submitted?.documents).toHaveLength(3)
  })
})
