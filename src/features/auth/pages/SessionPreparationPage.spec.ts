import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type { AuthControllerGetSessionResponse } from '@/shared/api/generated/types.gen'
import SessionPreparationPage from './SessionPreparationPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())

vi.mock('../services/auth-api', () => ({
  SessionError: class SessionError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'unavailable') {
      super(reason)
    }
  },
  getSession: getSessionMock,
}))

async function mountSessionPreparationPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: SessionPreparationPage,
      },
      { path: '/connexion', name: 'login', component: { template: '<div>Connexion</div>' } },
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
    ],
  })
  await router.push('/session/preparation')
  await router.isReady()

  const wrapper = mount(SessionPreparationPage, {
    global: {
      plugins: [
        router,
        i18n,
        [
          VueQueryPlugin,
          {
            queryClient: new QueryClient({
              defaultOptions: { queries: { retry: false } },
            }),
          },
        ],
      ],
    },
  })

  return { wrapper, router }
}

describe('SessionPreparationPage', () => {
  it('renders the Stitch loading progress and preparation steps while fetching session', async () => {
    let resolveSession: (value: AuthControllerGetSessionResponse) => void = () => undefined
    getSessionMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve
        }),
    )
    const { wrapper } = await mountSessionPreparationPage()

    expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Préparation de votre session')
    expect(wrapper.text()).toContain('Compte vérifié')
    expect(wrapper.text()).toContain('Chargement des réservations')
    expect(wrapper.text()).toContain('Synchronisation des préférences')

    resolveSession({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    await flushPromises()
  })

  it('loads user info and identifies a regular user workspace', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    const { wrapper } = await mountSessionPreparationPage()

    await flushPromises()

    expect(getSessionMock).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('Espace utilisateur')
    expect(wrapper.text()).toContain('Bienvenue, Patient Merime.')
  })

  it('identifies an administrator workspace', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    const { wrapper } = await mountSessionPreparationPage()

    await flushPromises()

    expect(wrapper.text()).toContain('Espace administration')
  })

  it('shows the Stitch error card and retries on click when unavailable', async () => {
    const SessionError = (await import('../services/auth-api')).SessionError
    getSessionMock.mockRejectedValueOnce(new SessionError('unavailable')).mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    const { wrapper } = await mountSessionPreparationPage()

    await flushPromises()

    expect(wrapper.text()).toContain('Connexion impossible')
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Espace utilisateur')
  })

  it('returns to login when the session is unauthenticated', async () => {
    const SessionError = (await import('../services/auth-api')).SessionError
    getSessionMock.mockRejectedValue(new SessionError('unauthenticated'))
    const { router } = await mountSessionPreparationPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('login')
    })
  })
})
