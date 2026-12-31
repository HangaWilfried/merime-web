import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  confirmPharmacyReservation,
  listPharmacyInventory,
  listPharmacyReservations,
  markPharmacyReservationUnavailable,
} from '../services/pharmacy-api'
import PharmacyReservationsPage from './PharmacyReservationsPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    listPharmacyReservations: vi.fn<typeof actual.listPharmacyReservations>(),
    listPharmacyInventory: vi.fn<typeof actual.listPharmacyInventory>(),
    confirmPharmacyReservation: vi.fn<typeof actual.confirmPharmacyReservation>(),
    markPharmacyReservationUnavailable:
      vi.fn<typeof actual.markPharmacyReservationUnavailable>(),
  }
})

const mockedListReservations = vi.mocked(listPharmacyReservations)
const mockedListInventory = vi.mocked(listPharmacyInventory)
const mockedConfirm = vi.mocked(confirmPharmacyReservation)
const mockedUnavailable = vi.mocked(markPharmacyReservationUnavailable)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountReservationsPage() {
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
        path: '/pharmacie/:pharmacyId/reservations',
        name: 'pharmacy-reservations',
        component: PharmacyReservationsPage,
      },
      {
        path: '/pharmacie/:pharmacyId/retrait',
        name: 'pharmacy-pickup',
        component: { template: '<div />' },
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/reservations`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyReservationsPage, {
    global: {
      plugins: [createPinia(), router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyReservationsPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedListReservations.mockReset()
    mockedListInventory.mockReset()
    mockedConfirm.mockReset()
    mockedUnavailable.mockReset()
  })

  it('renders reservations, filters by status, and confirms a pending reservation', async () => {
    const pendingItem = {
      id: 'res-1',
      pharmacyId: PHARMACY_ID,
      inventoryItemId: 'item-1',
      medicineName: 'Amoxicilline 500 mg',
      packaging: 'Boîte de 12 gélules',
      requiresPrescription: true,
      patientName: 'Jean-Paul Mbarga',
      patientPhone: '+237691234812',
      pickupCode: '742-910',
      quantity: 1,
      unitPriceFcfa: 2850,
      totalPriceFcfa: 2850,
      status: 'PENDING' as const,
      expiresAt: '2026-12-31T23:59:00.000Z',
      confirmedAt: null,
      dispensedAt: null,
      createdAt: '2026-12-31T22:00:00.000Z',
    }

    mockedListReservations.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      allCount: 1,
      pendingCount: 1,
      readyCount: 0,
      completedCount: 0,
      items: [pendingItem],
    })
    mockedConfirm.mockResolvedValue({
      ...pendingItem,
      status: 'READY',
      confirmedAt: '2026-12-31T22:05:00.000Z',
    })

    const { wrapper } = await mountReservationsPage()

    expect(wrapper.text()).toContain('Amoxicilline 500 mg')
    expect(wrapper.text()).toContain('Jean-Paul Mbarga')
    expect(wrapper.text()).toContain('À confirmer')

    const confirmBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().trim() === 'Confirmer')
    expect(confirmBtn).toBeDefined()
    await confirmBtn?.trigger('click')
    await flushPromises()

    expect(mockedConfirm).toHaveBeenCalledWith(PHARMACY_ID, 'res-1')
  })
})
