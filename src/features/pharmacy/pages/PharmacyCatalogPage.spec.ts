import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  listPharmacyInventory,
  PharmacyError,
  removePharmacyInventoryItem,
} from '../services/pharmacy-api'
import PharmacyCatalogPage from './PharmacyCatalogPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    listPharmacyInventory: vi.fn<typeof actual.listPharmacyInventory>(),
    removePharmacyInventoryItem: vi.fn<typeof actual.removePharmacyInventoryItem>(),
  }
})

const mockedListPharmacyInventory = vi.mocked(listPharmacyInventory)
const mockedRemovePharmacyInventoryItem = vi.mocked(removePharmacyInventoryItem)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountCatalogPage() {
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
        path: '/pharmacie/:pharmacyId/catalogue',
        name: 'pharmacy-catalog',
        component: PharmacyCatalogPage,
      },
      {
        path: '/pharmacie/:pharmacyId/catalogue/ajouter',
        name: 'pharmacy-catalog-add',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/catalogue/:itemId',
        name: 'pharmacy-catalog-edit',
        component: { template: '<div />' },
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/catalogue`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyCatalogPage, {
    global: {
      plugins: [createPinia(), router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyCatalogPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedListPharmacyInventory.mockReset()
    mockedRemovePharmacyInventoryItem.mockReset()
  })

  it('renders products with physical, reserved, and available stock and filters by status', async () => {
    mockedListPharmacyInventory.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      total: 2,
      lowStockCount: 1,
      outOfStockCount: 0,
      items: [
        {
          id: 'item-1',
          pharmacyId: PHARMACY_ID,
          medicineId: 'med-1',
          brandName: 'Doliprane 1000 mg',
          dci: 'Paracétamol',
          dosage: '1000 mg',
          form: 'Comprimé',
          laboratory: 'Sanofi',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          internalRef: 'ANT-012',
          priceFcfa: 2850,
          quantityOnHand: 24,
          quantityReserved: 2,
          quantityAvailable: 22,
          lowStockThreshold: 5,
          stockStatus: 'AVAILABLE',
          updatedAt: '2026-12-31T10:00:00.000Z',
        },
        {
          id: 'item-2',
          pharmacyId: PHARMACY_ID,
          medicineId: 'med-2',
          brandName: 'Augmentin 1 g',
          dci: 'Amoxicilline / Acide clavulanique',
          dosage: '1 g',
          form: 'Sachet',
          laboratory: 'GSK',
          packaging: 'Boîte de 12 sachets',
          requiresPrescription: true,
          internalRef: 'ATB-004',
          priceFcfa: 6400,
          quantityOnHand: 3,
          quantityReserved: 1,
          quantityAvailable: 2,
          lowStockThreshold: 5,
          stockStatus: 'LOW',
          updatedAt: '2026-12-31T10:00:00.000Z',
        },
      ],
    })

    const { wrapper } = await mountCatalogPage()

    expect(wrapper.text()).toContain('Doliprane 1000 mg')
    expect(wrapper.text()).toContain('Augmentin 1 g')
    expect(wrapper.text()).toContain('22 en stock')
    expect(wrapper.text()).toContain('2 en stock')
    expect(wrapper.text()).toContain('Ordonnance')

    const lowFilterBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Stock faible'))
    expect(lowFilterBtn).toBeDefined()
    await lowFilterBtn?.trigger('click')

    expect(wrapper.text()).not.toContain('Doliprane 1000 mg')
    expect(wrapper.text()).toContain('Augmentin 1 g')
  })

  it('redirects to login on unauthenticated error', async () => {
    mockedListPharmacyInventory.mockRejectedValue(new PharmacyError('unauthenticated'))

    const { router } = await mountCatalogPage()
    expect(router.currentRoute.value.name).toBe('login')
  })
})
