import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import { getPharmacyWorkspace, PharmacyError } from '../services/pharmacy-api'
import PharmacyWorkspacePage from './PharmacyWorkspacePage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    getPharmacyWorkspace: vi.fn<typeof actual.getPharmacyWorkspace>(),
  }
})

const mockedGetPharmacyWorkspace = vi.mocked(getPharmacyWorkspace)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountWorkspacePage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      {
        path: '/pharmacie/:pharmacyId/espace',
        name: 'pharmacy-workspace',
        component: PharmacyWorkspacePage,
      },
      {
        path: '/pharmacie/:pharmacyId/dossier',
        name: 'pharmacy-dossier',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/horaires',
        name: 'pharmacy-schedules',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/equipe',
        name: 'pharmacy-team',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/catalogue',
        name: 'pharmacy-catalog',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/stock',
        name: 'pharmacy-stock',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/reservations',
        name: 'pharmacy-reservations',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/retrait',
        name: 'pharmacy-pickup',
        component: { template: '<div />' },
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/espace`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyWorkspacePage, {
    global: {
      plugins: [createPinia(), i18n, router, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyWorkspacePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders pharmacy header, KPIs, and management links without mobile tab bar', async () => {
    mockedGetPharmacyWorkspace.mockResolvedValue({
      pharmacy: {
        id: PHARMACY_ID,
        name: "Pharmacie d'Akwa",
        city: 'Douala',
        neighborhood: 'Akwa',
        status: 'ACTIVE',
        role: 'OWNER',
      },
      isOpenNow: true,
      todayScheduleLabel: '08:00–20:00',
      kpis: {
        pendingConfirmationsCount: 4,
        readyPickupsCount: 7,
      },
      modules: {
        productsCount: 142,
        lowStockAlertsCount: 9,
        membersCount: 3,
      },
      pendingReservations: [],
    })

    const { wrapper } = await mountWorkspacePage()

    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('Akwa, Douala')
    expect(wrapper.text()).toContain('Ouverte')
    expect(wrapper.text()).toContain('4')
    expect(wrapper.text()).toContain('7')
    expect(wrapper.text()).toContain('142')
    expect(wrapper.text()).toContain('9 alertes')
    expect(wrapper.text()).toContain('08:00–20:00')
    expect(wrapper.text()).toContain('3')
    expect(wrapper.text()).not.toContain('Réservations à traiter')
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
  })

  it('shows forbidden error when access is denied', async () => {
    mockedGetPharmacyWorkspace.mockRejectedValue(new PharmacyError('forbidden'))

    const { wrapper } = await mountWorkspacePage()

    expect(wrapper.get('[role="alert"]').text()).toContain(
      "Vous n'avez pas accès à cet espace pharmacie",
    )
  })

  it('redirects to login when unauthenticated', async () => {
    mockedGetPharmacyWorkspace.mockRejectedValue(new PharmacyError('unauthenticated'))

    const { router } = await mountWorkspacePage()

    expect(router.currentRoute.value.name).toBe('login')
  })
})
