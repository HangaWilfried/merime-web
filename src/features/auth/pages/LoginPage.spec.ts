import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AuthControllerLoginResponse,
  LoginDto,
} from '@/shared/api/generated/types.gen'
import LoginPage from './LoginPage.vue'

const authMocks = vi.hoisted(() => ({
  login: vi.fn<(credentials: LoginDto) => Promise<AuthControllerLoginResponse>>(),
  redirect: vi.fn<(response: AuthControllerLoginResponse) => void>(),
}))

vi.mock('../services/auth-api', () => ({
  LoginError: class LoginError extends Error {
    constructor(readonly reason: 'invalid-credentials' | 'unavailable') {
      super(reason)
    }
  },
  login: authMocks.login,
  redirectToSessionPreparation: authMocks.redirect,
}))

async function mountLoginPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/connexion', component: LoginPage },
      { path: '/creer-compte', name: 'register', component: { template: '<div />' } },
    ],
  })
  await router.push('/connexion')
  await router.isReady()

  const wrapper = mount(LoginPage, {
    global: {
      plugins: [
        router,
        i18n,
        [VueQueryPlugin, { queryClient: new QueryClient() }],
      ],
    },
  })

  return wrapper
}

describe('LoginPage', () => {
  it('submits credentials and redirects to session preparation after success', async () => {
    const loginResponse: AuthControllerLoginResponse = {
      user: {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Patient Merime',
        phone: '+237689001234',
        platformRole: 'USER',
      },
      redirectUrl: 'http://localhost:5173/session/preparation',
    }
    authMocks.login.mockResolvedValue(loginResponse)
    authMocks.redirect.mockClear()
    const wrapper = await mountLoginPage()
    await wrapper.get('#national-number').setValue('689 00 12 34')
    await wrapper.get('#password').setValue('secret-pass')
    await wrapper.find('form').trigger('submit')

    await vi.waitFor(() => {
      expect(authMocks.login.mock.calls[0]?.[0]).toEqual({
        phone: '+237689001234',
        password: 'secret-pass',
      })
      expect(authMocks.redirect.mock.calls[0]?.[0]).toEqual(loginResponse)
    })
  })

  it('shows local field errors without sending a login request', async () => {
    authMocks.login.mockClear()
    const wrapper = await mountLoginPage()
    await wrapper.find('form').trigger('submit')

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Saisissez un numéro camerounais à 9 chiffres.')
      expect(wrapper.text()).toContain('Saisissez votre mot de passe.')
    })
    expect(authMocks.login).not.toHaveBeenCalled()
  })

  it('toggles password visibility accessibly', async () => {
    const wrapper = await mountLoginPage()
    const password = wrapper.get('#password')
    const toggle = wrapper.get('button[aria-label="Afficher le mot de passe"]')

    expect(password.attributes('type')).toBe('password')
    await toggle.trigger('click')

    expect(password.attributes('type')).toBe('text')
    expect(wrapper.get('button[aria-label="Masquer le mot de passe"]').attributes('aria-pressed')).toBe(
      'true',
    )
  })
})
