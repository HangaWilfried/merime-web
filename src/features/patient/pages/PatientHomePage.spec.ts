import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import { searchPatientMedicines } from '../services/patient-api'
import PatientHomePage from './PatientHomePage.vue'

vi.mock('../services/patient-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/patient-api')>()
  return {
    ...actual,
    searchPatientMedicines: vi.fn<typeof actual.searchPatientMedicines>(),
  }
})

const mockedSearch = vi.mocked(searchPatientMedicines)

async function mountHomePage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'patient-home', component: PatientHomePage },
      { path: '/pharmacies-de-garde', name: 'patient-guard', component: { template: '<div />' } },
      { path: '/mes-reservations', name: 'patient-reservations', component: { template: '<div />' } },
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      { path: '/creer-compte', name: 'register', component: { template: '<div />' } },
      { path: '/officine/:pharmacyId', name: 'patient-pharmacy', component: { template: '<div />' } },
      {
        path: '/deblocage/paiement',
        name: 'patient-unlock-payment',
        component: { template: '<div />' },
      },
      {
        path: '/reserver/:pharmacyId/:inventoryItemId',
        name: 'patient-reserve',
        component: { template: '<div />' },
      },
      { path: '/session/preparation', name: 'session-preparation', component: { template: '<div />' } },
    ],
  })

  await router.push('/')
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PatientHomePage, {
    global: {
      plugins: [router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PatientHomePage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedSearch.mockReset()
  })

  it('shows 100 FCFA unlock prompt when locked and renders offers once unlocked', async () => {
    mockedSearch.mockResolvedValueOnce({
      unlocked: false,
      availableOffersCount: 1,
      cities: ['Douala'],
      neighborhoods: ['Akwa'],
      items: [],
    })

    const { wrapper } = await mountHomePage()
    expect(wrapper.text()).toContain('Médicament disponible')
    expect(wrapper.text()).toContain('Payer 100 FCFA')

    mockedSearch.mockResolvedValueOnce({
      unlocked: true,
      availableOffersCount: 1,
      cities: ['Douala'],
      neighborhoods: ['Akwa'],
      items: [
        {
          inventoryItemId: 'item-1',
          pharmacyId: 'pharma-1',
          pharmacyName: "Pharmacie d'Akwa",
          city: 'Douala',
          neighborhood: 'Akwa',
          landmark: 'Face Total Akwa',
          counterPhone: '+237690000111',
          isOpenNow: true,
          isOnGuardNow: true,
          medicineId: 'med-1',
          brandName: 'Doliprane 1000 mg',
          dci: 'Paracétamol',
          dosage: '1000 mg',
          form: 'Comprimé',
          laboratory: 'Sanofi',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          priceFcfa: 1200,
          quantityAvailable: 14,
        },
      ],
    })

    const openFiltersBtn = wrapper.find('button[aria-label="Ouvrir les filtres"]')
    expect(openFiltersBtn.exists()).toBe(true)
    await openFiltersBtn.trigger('click')
    await flushPromises()

    const guardChip = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'De garde')
    expect(guardChip).toBeDefined()
    await guardChip?.trigger('click')

    const applyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'Appliquer')
    expect(applyBtn).toBeDefined()
    await applyBtn?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Doliprane 1000 mg')
    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('En stock')
    expect(mockedSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({ guardOnly: true }),
    )
  })
})
