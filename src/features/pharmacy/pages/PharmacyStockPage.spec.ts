import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  adjustPharmacyStock,
  listPharmacyInventory,
} from '../services/pharmacy-api'
import PharmacyStockPage from './PharmacyStockPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    listPharmacyInventory: vi.fn<typeof actual.listPharmacyInventory>(),
    adjustPharmacyStock: vi.fn<typeof actual.adjustPharmacyStock>(),
  }
})

const mockedListPharmacyInventory = vi.mocked(listPharmacyInventory)
const mockedAdjustPharmacyStock = vi.mocked(adjustPharmacyStock)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountStockPage() {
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
        path: '/pharmacie/:pharmacyId/catalogue/ajouter',
        name: 'pharmacy-catalog-add',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/stock',
        name: 'pharmacy-stock',
        component: PharmacyStockPage,
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/stock`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyStockPage, {
    global: {
      plugins: [createPinia(), router, i18n, [VueQueryPlugin, { queryClient }]],
      stubs: {
        AlertDialog: {
          props: ['open'],
          template: '<div v-if="open"><slot /></div>',
        },
        AlertDialogContent: { template: '<div><slot /></div>' },
        AlertDialogHeader: { template: '<div><slot /></div>' },
        AlertDialogTitle: { template: '<div><slot /></div>' },
        AlertDialogFooter: { template: '<div><slot /></div>' },
        AlertDialogCancel: { template: '<button type="button"><slot /></button>' },
        AlertDialogAction: { template: '<button type="button"><slot /></button>' },
      },
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyStockPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedListPharmacyInventory.mockReset()
    mockedAdjustPharmacyStock.mockReset()
  })

  it('opens adjust dialog, enforces reserved minimum, and saves adjusted physical stock', async () => {
    const baseItem = {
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
      quantityOnHand: 5,
      quantityReserved: 4,
      quantityAvailable: 1,
      lowStockThreshold: 5,
      stockStatus: 'LOW' as const,
      updatedAt: '2026-12-31T10:00:00.000Z',
    }

    mockedListPharmacyInventory.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      total: 1,
      lowStockCount: 1,
      outOfStockCount: 0,
      items: [baseItem],
    })
    mockedAdjustPharmacyStock.mockResolvedValue({
      ...baseItem,
      quantityOnHand: 6,
      quantityAvailable: 2,
    })

    const { wrapper } = await mountStockPage()

    const adjustBtn = wrapper.findAll('button').find((b) => b.text().includes('Ajuster'))
    expect(adjustBtn).toBeDefined()
    await adjustBtn?.trigger('click')

    expect(wrapper.text()).toContain('Modifier le stock')
    expect(wrapper.text()).toContain('Minimum autorisé : 4 (stock réservé)')

    const incrementBtn = wrapper.find('button[aria-label="Augmenter le stock physique"]')
    await incrementBtn.trigger('click')

    const saveBtn = wrapper.findAll('button').find((b) => b.text() === 'Enregistrer')
    expect(saveBtn).toBeDefined()
    await saveBtn?.trigger('click')
    await flushPromises()

    expect(mockedAdjustPharmacyStock).toHaveBeenCalledWith(PHARMACY_ID, 'item-1', {
      quantityOnHand: 6,
    })
  })
})
