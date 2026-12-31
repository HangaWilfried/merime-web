import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  getPharmacySchedules,
  PharmacyError,
  updatePharmacySchedules,
} from '../services/pharmacy-api'
import PharmacySchedulesPage from './PharmacySchedulesPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    getPharmacySchedules: vi.fn<typeof actual.getPharmacySchedules>(),
    updatePharmacySchedules: vi.fn<typeof actual.updatePharmacySchedules>(),
  }
})

const mockedGetSchedules = vi.mocked(getPharmacySchedules)
const mockedUpdateSchedules = vi.mocked(updatePharmacySchedules)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountSchedulesPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
      {
        path: '/pharmacie/:pharmacyId/espace',
        name: 'pharmacy-workspace',
        component: { template: '<div />' },
      },
      {
        path: '/pharmacie/:pharmacyId/horaires',
        name: 'pharmacy-schedules',
        component: PharmacySchedulesPage,
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/horaires`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacySchedulesPage, {
    global: {
      plugins: [createPinia(), i18n, router, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacySchedulesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders guard duty switch and all 7 days with existing schedules', async () => {
    mockedGetSchedules.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      schedules: [
        {
          id: '00000000-0000-4000-8000-000000000031',
          type: 'REGULAR',
          dayOfWeek: 'MONDAY',
          openTime: '08:00',
          closeTime: '20:00',
        },
        {
          id: '00000000-0000-4000-8000-000000000032',
          type: 'GUARD',
          dayOfWeek: 'FRIDAY',
          openTime: '20:00',
          closeTime: '08:00',
        },
      ],
    })

    const { wrapper } = await mountSchedulesPage()

    expect(wrapper.text()).toContain('Horaires & garde')
    expect(wrapper.text()).toContain('Service de garde')
    expect(wrapper.text()).toContain('20:00 – 08:00')
    expect(wrapper.text()).toContain('Lundi')
    expect(wrapper.text()).toContain('08:00 – 20:00')
    expect(wrapper.text()).toContain('Vendredi')
    expect(wrapper.text()).toContain('Garde')
    expect(wrapper.text()).toContain('Dimanche')
    expect(wrapper.text()).toContain('Fermée')
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
  })

  it('saves updated schedules and shows toast feedback', async () => {
    mockedGetSchedules.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      schedules: [
        {
          id: '00000000-0000-4000-8000-000000000031',
          type: 'REGULAR',
          dayOfWeek: 'MONDAY',
          openTime: '08:00',
          closeTime: '20:00',
        },
      ],
    })
    mockedUpdateSchedules.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      schedules: [
        {
          id: '00000000-0000-4000-8000-000000000031',
          type: 'REGULAR',
          dayOfWeek: 'MONDAY',
          openTime: '08:00',
          closeTime: '20:00',
        },
      ],
    })

    const { wrapper } = await mountSchedulesPage()

    const saveBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().trim() === 'Enregistrer')
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(mockedUpdateSchedules).toHaveBeenCalledWith(PHARMACY_ID, {
      schedules: [
        {
          type: 'REGULAR',
          dayOfWeek: 'MONDAY',
          openTime: '08:00',
          closeTime: '20:00',
        },
      ],
    })
    expect(wrapper.text()).toContain('Horaires enregistrés avec succès.')
  })

  it('redirects to login when unauthenticated', async () => {
    mockedGetSchedules.mockRejectedValue(new PharmacyError('unauthenticated'))

    const { router } = await mountSchedulesPage()

    expect(router.currentRoute.value.name).toBe('login')
  })
})
