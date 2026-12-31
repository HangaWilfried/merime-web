import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type { AuthControllerGetSessionResponse } from '@/shared/api/generated/types.gen'
import { clearPostAuthRedirect, setPostAuthRedirect } from '../lib/post-auth-redirect'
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
      { path: '/admin', name: 'admin-dashboard', component: { template: '<div>Admin</div>' } },
      {
        path: '/pharmacie/enregistrer',
        name: 'pharmacy-register',
        component: { template: '<div>Pharmacie</div>' },
      },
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
  beforeEach(() => {
    clearPostAuthRedirect()
  })

  it('renders the Stitch brand, M3 progressbar, and preparation steps while loading', async () => {
    let resolveSession: (value: AuthControllerGetSessionResponse) => void = () => undefined
    getSessionMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve
        }),
    )
    const { wrapper } = await mountSessionPreparationPage()

    expect(wrapper.find('[aria-label="Merime"]').exists()).toBe(true)
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Préparation de votre session')
    expect(wrapper.text()).toContain('Un instant, nous configurons votre espace.')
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

  it('automatically redirects a regular user to profile when no route is cached', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    const { router } = await mountSessionPreparationPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })

  it('automatically redirects an administrator to admin-dashboard when no route is cached', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    const { router } = await mountSessionPreparationPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('admin-dashboard')
    })
  })

  it('automatically redirects to the cached route and clears it after session setup', async () => {
    setPostAuthRedirect('/pharmacie/enregistrer')
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    const { router } = await mountSessionPreparationPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/pharmacie/enregistrer')
    })
    expect(window.sessionStorage.getItem('merime:post-auth-redirect')).toBeNull()
  })

  it('shows the Stitch error card and retries on click when unavailable', async () => {
    const SessionError = (await import('../services/auth-api')).SessionError
    getSessionMock.mockRejectedValueOnce(new SessionError('unavailable')).mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    const { wrapper, router } = await mountSessionPreparationPage()

    await flushPromises()

    expect(wrapper.text()).toContain('Connexion impossible')
    await wrapper.find('button').trigger('click')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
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
