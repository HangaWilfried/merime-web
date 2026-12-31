import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminCatalogItemDto,
  AdminCreateMedicineDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import { Select } from '@/shared/ui'
import AdminCatalogCreatePage from './AdminCatalogCreatePage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const createAdminCatalogMedicineMock = vi.hoisted(() =>
  vi.fn<(payload: AdminCreateMedicineDto) => Promise<AdminCatalogItemDto>>(),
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
  createAdminCatalogMedicine: createAdminCatalogMedicineMock,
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

async function mountCreatePage() {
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
        path: '/admin/catalogue/ajouter',
        name: 'admin-catalog-create',
        component: AdminCatalogCreatePage,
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
  await router.push('/admin/catalogue/ajouter')
  await router.isReady()

  const wrapper = mount(AdminCatalogCreatePage, {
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

async function fillValidForm(wrapper: ReturnType<typeof mount>) {
  await wrapper.get('#catalog-brand-name').setValue('Clamoxyl')
  await wrapper.get('#catalog-dci').setValue('Amoxicilline')
  await wrapper.get('#catalog-laboratory').setValue('GSK')
  await wrapper.get('#catalog-dosage').setValue('500')
  await wrapper.get('#catalog-packaging').setValue('Boîte de 12')
  const selects = wrapper.findAllComponents(Select)
  selects[1]?.vm.$emit('update:modelValue', 'Gélule')
  await flushPromises()
  await wrapper.get('#catalog-rx-required').trigger('click')
}

describe('AdminCatalogCreatePage', () => {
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

  it('creates a medicine, hides mobile tab bar, and displays the success summary', async () => {
    createAdminCatalogMedicineMock.mockResolvedValueOnce(sampleMedicine)

    const { wrapper } = await mountCreatePage()
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
    await fillValidForm(wrapper)
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(createAdminCatalogMedicineMock).toHaveBeenCalledWith({
        brandName: 'Clamoxyl',
        dci: 'Amoxicilline',
        dosage: '500 mg',
        form: 'Gélule',
        laboratory: 'GSK',
        packaging: 'Boîte de 12',
        requiresPrescription: true,
      })
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="catalog-create-success"]').text()).toContain(
      'Médicament enregistré',
    )
    expect(wrapper.text()).toContain('Confirmation')
    expect(wrapper.text()).toContain('Clamoxyl 500 mg')
    expect(wrapper.text()).toContain('Gélule · 500 mg')
    expect(wrapper.text()).toContain('Actif')
    wrapper.unmount()
  })

  it('shows validation errors when submitting an empty form', async () => {
    const { wrapper } = await mountCreatePage()
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Ce champ est requis.')
    })
    expect(createAdminCatalogMedicineMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('opens the duplicate alert modal on 409 conflict with Annuler and Voir la fiche', async () => {
    const { AdminError } = await import('../services/admin-api')
    createAdminCatalogMedicineMock.mockRejectedValueOnce(new AdminError('conflict', sampleMedicine))

    const { wrapper } = await mountCreatePage()
    await fillValidForm(wrapper)
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Doublon potentiel détecté')
    })
    expect(document.body.textContent).toContain('Clamoxyl 500 mg')
    expect(document.body.textContent).toContain('Annuler')
    const viewLink = Array.from(document.body.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Voir la fiche'),
    )
    expect(viewLink?.getAttribute('href')).toBe('/admin/catalogue?search=Clamoxyl')

    const cancelButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Annuler'),
    )
    expect(cancelButton).toBeDefined()
    cancelButton?.click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Doublon potentiel détecté')
    wrapper.unmount()
  })

  it('redirects non-ADMIN users back to /profil', async () => {
    getSessionMock.mockResolvedValueOnce({
      id: 'user-1',
      name: 'Patient',
      phone: '+221771112233',
      platformRole: 'USER',
    })

    const { router } = await mountCreatePage()
    expect(router.currentRoute.value.name).toBe('profile')
  })
})
