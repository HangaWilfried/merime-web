import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import { initiateUnlockPayment } from '../services/patient-api'
import PatientUnlockPaymentPage from './PatientUnlockPaymentPage.vue'

vi.mock('../services/patient-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/patient-api')>()
  return {
    ...actual,
    initiateUnlockPayment: vi.fn<typeof actual.initiateUnlockPayment>(),
  }
})

const mockedInitiate = vi.mocked(initiateUnlockPayment)

async function mountUnlockPaymentPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'patient-home', component: { template: '<div />' } },
      { path: '/deblocage/paiement', name: 'patient-unlock-payment', component: PatientUnlockPaymentPage },
      {
        path: '/deblocage/statut/:paymentId',
        name: 'patient-payment-status',
        component: { template: '<div />' },
      },
    ],
  })

  await router.push('/deblocage/paiement?q=Doliprane')
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })

  const wrapper = mount(PatientUnlockPaymentPage, {
    global: {
      plugins: [router, i18n, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PatientUnlockPaymentPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedInitiate.mockReset()
  })

  it('initiates a 100 FCFA CamPay payment and navigates to status page', async () => {
    mockedInitiate.mockResolvedValue({
      paymentId: 'pay-1',
      status: 'PENDING',
      method: 'ORANGE_MONEY',
      payerPhone: '+237689001234',
      amountFcfa: 100,
      currency: 'XAF',
      externalReference: 'campay-ref-1',
      ussdCode: '#150#',
      unlockToken: null,
      unlockExpiresAt: null,
      createdAt: '2027-01-01T00:00:00.000Z',
    })

    const { wrapper, router } = await mountUnlockPaymentPage()

    const orangeRadio = wrapper
      .findAll('button[role="radio"]')
      .find((b) => b.text().includes('Orange Money'))
    expect(orangeRadio).toBeDefined()
    await orangeRadio?.trigger('click')

    await wrapper.get('#payment-phone').setValue('689001234')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mockedInitiate).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'ORANGE_MONEY',
        phone: '+237689001234',
        searchContext: expect.objectContaining({ q: 'Doliprane' }),
      }),
    )
    expect(router.currentRoute.value.name).toBe('patient-payment-status')
    expect(router.currentRoute.value.params.paymentId).toBe('pay-1')
  })
})
