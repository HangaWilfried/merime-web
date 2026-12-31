import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import type {
  AdminDashboardDto,
  AuthControllerGetSessionResponse,
} from '@/shared/api/generated/types.gen'
import AdminDashboardPage from './AdminDashboardPage.vue'

const getSessionMock = vi.hoisted(() => vi.fn<() => Promise<AuthControllerGetSessionResponse>>())
const getAdminDashboardMock = vi.hoisted(() => vi.fn<() => Promise<AdminDashboardDto>>())

vi.mock('@/features/auth', () => ({
  SessionError: class SessionError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'unavailable') {
      super(reason)
    }
  },
  getSession: getSessionMock,
  setPostAuthRedirect: vi.fn<(path: string) => void>(),
}))

vi.mock('../services/admin-api', () => ({
  AdminError: class AdminError extends Error {
    constructor(readonly reason: 'unauthenticated' | 'forbidden' | 'unavailable') {
      super(reason)
    }
  },
  adminDashboardQueryKey: ['admin', 'dashboard'],
  getAdminDashboard: getAdminDashboardMock,
}))

const sampleDashboard: AdminDashboardDto = {
  pendingApplicationsCount: 3,
  activePharmaciesCount: 12,
  suspendedPharmaciesCount: 1,
  searches7d: 0,
  reservations7d: 0,
  reservationsByDay: [
    { date: '2026-12-24', count: 0 },
    { date: '2026-12-25', count: 0 },
    { date: '2026-12-26', count: 0 },
    { date: '2026-12-27', count: 0 },
    { date: '2026-12-28', count: 0 },
    { date: '2026-12-29', count: 0 },
    { date: '2026-12-30', count: 0 },
  ],
  recentPendingPharmacies: [
    {
      id: '00000000-0000-4000-8000-000000000010',
      name: 'Pharmacie Centrale',
      city: 'Douala',
      neighborhood: 'Akwa',
      status: 'PENDING_VERIFICATION',
      createdAt: '2026-12-30T20:00:00.000Z',
    },
  ],
  unreadNotificationsCount: 0,
}

async function mountAdminDashboardPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin-dashboard', component: AdminDashboardPage },
      {
        path: '/admin/dossiers',
        name: 'admin-pending-pharmacies',
        component: { template: '<div>Dossiers</div>' },
      },
      {
        path: '/admin/dossiers/:id',
        name: 'admin-pharmacy-dossier',
        component: { template: '<div>Dossier</div>' },
      },
      {
        path: '/admin/pharmacies',
        name: 'admin-pharmacies',
        component: { template: '<div>Pharmacies</div>' },
      },
      {
        path: '/admin/catalogue',
        name: 'admin-catalog',
        component: { template: '<div>Catalogue</div>' },
      },
      { path: '/profil', name: 'profile', component: { template: '<div>Profil</div>' } },
      {
        path: '/admin/profil',
        name: 'admin-profile',
        component: { template: '<div>Admin Profil</div>' },
      },
      {
        path: '/session/preparation',
        name: 'session-preparation',
        component: { template: '<div>Session</div>' },
      },
      { path: '/connexion', name: 'login', component: { template: '<div>Connexion</div>' } },
    ],
  })
  await router.push('/admin')
  await router.isReady()

  const wrapper = mount(AdminDashboardPage, {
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

  await flushPromises()
  return { wrapper, router }
}

describe('AdminDashboardPage', () => {
  it('renders KPIs, recent pending pharmacies, and Admin AppShell navigation', async () => {
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Administrateur Merime',
      phone: '+237000000003',
      platformRole: 'ADMIN',
    })
    getAdminDashboardMock.mockResolvedValue(sampleDashboard)

    const { wrapper } = await mountAdminDashboardPage()

    expect(wrapper.text()).toContain('Tableau de bord')
    expect(wrapper.text()).toContain('3')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('Dossiers en attente')
    expect(wrapper.text()).toContain('Officines actives')
    expect(wrapper.text()).toContain('Pharmacie Centrale')
    expect(wrapper.text()).toContain('Douala')
    expect(wrapper.text()).toContain('Akwa')
    expect(wrapper.text()).toContain('Administrateur Merime')

    expect(wrapper.find('aside[aria-label="Navigation principale"]').exists()).toBe(true)
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Accueil')
    expect(wrapper.text()).toContain('Dossiers')
    expect(wrapper.text()).toContain('Pharmacies')
    expect(wrapper.text()).toContain('Catalogue')
  })

  it('redirects non-ADMIN users to profile', async () => {
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Patient Merime',
      phone: '+237689001234',
      platformRole: 'USER',
    })
    getAdminDashboardMock.mockRejectedValue(new AdminError('forbidden'))

    const { router } = await mountAdminDashboardPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('profile')
    })
  })

  it('redirects unauthenticated requests to login', async () => {
    const SessionError = (await import('@/features/auth')).SessionError
    const AdminError = (await import('../services/admin-api')).AdminError
    getSessionMock.mockRejectedValue(new SessionError('unauthenticated'))
    getAdminDashboardMock.mockRejectedValue(new AdminError('unauthenticated'))

    const { router } = await mountAdminDashboardPage()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.name).toBe('login')
    })
  })
})
