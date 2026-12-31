import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  completePharmacyPickup,
  lookupPharmacyReservationByCode,
} from '../services/pharmacy-api'
import PharmacyPickupPage from './PharmacyPickupPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    lookupPharmacyReservationByCode: vi.fn<typeof actual.lookupPharmacyReservationByCode>(),
    completePharmacyPickup: vi.fn<typeof actual.completePharmacyPickup>(),
  }
})

const mockedLookup = vi.mocked(lookupPharmacyReservationByCode)
const mockedComplete = vi.mocked(completePharmacyPickup)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountPickupPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      {
        path: '/pharmacie/:pharmacyId/reservations',
        name: 'pharmacy-reservations',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/retrait',
        name: 'pharmacy-pickup',
        component: PharmacyPickupPage,
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/retrait?code=742-910`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyPickupPage, {
    global: {
      plugins: [createPinia(), router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyPickupPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedLookup.mockReset()
    mockedComplete.mockReset()
  })

  it('loads reservation by code query param and confirms handover', async () => {
    const readyItem = {
      id: 'res-1',
      pharmacyId: PHARMACY_ID,
      inventoryItemId: 'item-1',
      medicineName: 'Paracétamol 1000 mg',
      packaging: 'Boîte de 8 comprimés',
      requiresPrescription: false,
      patientName: 'Clarisse Fotso',
      patientPhone: '+237691234812',
      pickupCode: '742-910',
      quantity: 1,
      unitPriceFcfa: 1200,
      totalPriceFcfa: 1200,
      status: 'READY' as const,
      expiresAt: '2026-12-31T23:59:00.000Z',
      confirmedAt: '2026-12-31T22:05:00.000Z',
      dispensedAt: null,
      createdAt: '2026-12-31T22:00:00.000Z',
    }

    mockedLookup.mockResolvedValue(readyItem)
    mockedComplete.mockResolvedValue({
      ...readyItem,
      status: 'COMPLETED',
      dispensedAt: '2026-12-31T22:15:00.000Z',
    })

    const { wrapper } = await mountPickupPage()

    expect(mockedLookup).toHaveBeenCalledWith(PHARMACY_ID, '742-910')
    expect(wrapper.text()).toContain('Clarisse Fotso')
    expect(wrapper.text()).toContain('Paracétamol 1000 mg')

    const confirmBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Confirmer la remise'))
    expect(confirmBtn).toBeDefined()
    await confirmBtn?.trigger('click')
    await flushPromises()

    expect(mockedComplete).toHaveBeenCalledWith(PHARMACY_ID, {
      pickupCode: '742-910',
    })
  })
})
