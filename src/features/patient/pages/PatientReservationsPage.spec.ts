import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import { listPatientReservations, PatientError } from '../services/patient-api'
import PatientReservationsPage from './PatientReservationsPage.vue'

vi.mock('../services/patient-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/patient-api')>()
  return {
    ...actual,
    listPatientReservations: vi.fn<typeof actual.listPatientReservations>(),
  }
})

const mockedList = vi.mocked(listPatientReservations)

async function mountReservationsPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'patient-home', component: { template: '<div />' } },
      { path: '/pharmacies-de-garde', name: 'patient-guard', component: { template: '<div />' } },
      { path: '/mes-reservations', name: 'patient-reservations', component: PatientReservationsPage },
      {
        path: '/mes-reservations/:reservationId',
        name: 'patient-pickup-code',
        component: { template: '<div />' },
      },
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      { path: '/creer-compte', name: 'register', component: { template: '<div />' } },
      { path: '/session/preparation', name: 'session-preparation', component: { template: '<div />' } },
    ],
  })

  await router.push('/mes-reservations')
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PatientReservationsPage, {
    global: {
      plugins: [router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PatientReservationsPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedList.mockReset()
  })

  it('shows sign-in prompt when unauthenticated', async () => {
    mockedList.mockRejectedValue(new PatientError('unauthenticated'))
    const { wrapper } = await mountReservationsPage()

    expect(wrapper.text()).toContain('Connectez-vous pour voir vos réservations')
    expect(wrapper.text()).toContain('Se connecter')
  })

  it('lists patient reservations with pickup code', async () => {
    mockedList.mockResolvedValue({
      items: [
        {
          id: 'res-1',
          pharmacyId: 'pharma-1',
          pharmacyName: "Pharmacie d'Akwa",
          pharmacyCity: 'Douala',
          pharmacyNeighborhood: 'Akwa',
          pharmacyLandmark: 'Face Total Akwa',
          pharmacyCounterPhone: '+237690000111',
          inventoryItemId: 'item-1',
          medicineName: 'Doliprane 1000 mg',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          pickupCode: '742-910',
          quantity: 1,
          unitPriceFcfa: 1200,
          totalPriceFcfa: 1200,
          status: 'READY',
          expiresAt: '2026-12-31T23:59:00.000Z',
          confirmedAt: '2026-12-31T22:05:00.000Z',
          dispensedAt: null,
          createdAt: '2026-12-31T22:00:00.000Z',
        },
      ],
    })

    const { wrapper } = await mountReservationsPage()
    expect(wrapper.text()).toContain('Doliprane 1000 mg')
    expect(wrapper.text()).toContain('742-910')
    expect(wrapper.text()).toContain('Prête au comptoir')
  })
})
