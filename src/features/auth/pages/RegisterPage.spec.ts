import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  redirectToSessionPreparation,
  register,
  RegisterError,
} from '../services/auth-api'
import RegisterPage from './RegisterPage.vue'

vi.mock('../services/auth-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/auth-api')>()
  return {
    ...actual,
    register: vi.fn<typeof actual.register>(),
    redirectToSessionPreparation: vi.fn<typeof actual.redirectToSessionPreparation>(),
  }
})

const mockedRegister = vi.mocked(register)
const mockedRedirect = vi.mocked(redirectToSessionPreparation)

async function mountRegisterPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      { path: '/creer-compte', name: 'register', component: RegisterPage },
    ],
  })

  await router.push('/creer-compte')
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })

  const wrapper = mount(RegisterPage, {
    global: {
      plugins: [router, i18n, [VueQueryPlugin, { queryClient }]],
      stubs: {
        Select: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><slot /></select>',
        },
        SelectTrigger: { template: '<div />' },
        SelectValue: { template: '<span />' },
        SelectContent: { template: '<optgroup><slot /></optgroup>' },
        SelectItem: {
          props: ['value'],
          template: '<option :value="value"><slot /></option>',
        },
      },
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('RegisterPage', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fr'
    mockedRegister.mockReset()
    mockedRedirect.mockReset()
  })

  it('submits registration payload and redirects to session preparation', async () => {
    mockedRegister.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Amina Ndiaye',
        phone: '+237689001234',
        platformRole: 'USER',
      },
      redirectUrl: 'http://localhost:5173/session/preparation',
    })

    const { wrapper } = await mountRegisterPage()

    await wrapper.get('#full-name').setValue('Amina Ndiaye')
    await wrapper.get('#national-number').setValue('689001234')
    const selects = wrapper.findAll('select')
    await selects[0]?.setValue('Douala')
    await flushPromises()
    await selects[1]?.setValue('Akwa')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(mockedRegister.mock.calls[0]?.[0]).toEqual({
        name: 'Amina Ndiaye',
        phone: '+237689001234',
        city: 'Douala',
        neighborhood: 'Akwa',
        password: 'password123',
      })
      expect(mockedRedirect).toHaveBeenCalled()
    })
  })

  it('shows phone conflict error on 409', async () => {
    mockedRegister.mockRejectedValue(new RegisterError('phone-conflict'))

    const { wrapper } = await mountRegisterPage()

    await wrapper.get('#full-name').setValue('Amina Ndiaye')
    await wrapper.get('#national-number').setValue('689001234')
    const selects = wrapper.findAll('select')
    await selects[0]?.setValue('Douala')
    await flushPromises()
    await selects[1]?.setValue('Akwa')
    await wrapper.get('#password').setValue('password123')
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(wrapper.get('[role="alert"]').text()).toContain(
        'Ce numéro de téléphone est déjà associé à un compte.',
      )
    })
  })
})
