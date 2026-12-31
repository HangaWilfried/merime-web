import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import i18n from '@/i18n'
import {
  addPharmacyMember,
  getPharmacyTeam,
  PharmacyError,
  removePharmacyMember,
  updatePharmacyMemberRole,
} from '../services/pharmacy-api'
import PharmacyTeamPage from './PharmacyTeamPage.vue'

vi.mock('../services/pharmacy-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/pharmacy-api')>()
  return {
    ...actual,
    getPharmacyTeam: vi.fn<typeof actual.getPharmacyTeam>(),
    addPharmacyMember: vi.fn<typeof actual.addPharmacyMember>(),
    updatePharmacyMemberRole: vi.fn<typeof actual.updatePharmacyMemberRole>(),
    removePharmacyMember: vi.fn<typeof actual.removePharmacyMember>(),
  }
})

const mockedGetTeam = vi.mocked(getPharmacyTeam)
const mockedAddMember = vi.mocked(addPharmacyMember)
const mockedUpdateRole = vi.mocked(updatePharmacyMemberRole)
const mockedRemoveMember = vi.mocked(removePharmacyMember)

const PHARMACY_ID = '00000000-0000-4000-8000-000000000010'

async function mountTeamPage() {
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
        path: '/pharmacie/:pharmacyId/equipe',
        name: 'pharmacy-team',
        component: PharmacyTeamPage,
      },
    ],
  })

  await router.push(`/pharmacie/${PHARMACY_ID}/equipe`)
  await router.isReady()

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  const wrapper = mount(PharmacyTeamPage, {
    global: {
      plugins: [createPinia(), i18n, router, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  return { wrapper, router }
}

describe('PharmacyTeamPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders team members, roles, and invite button for OWNER', async () => {
    mockedGetTeam.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [
        {
          id: '00000000-0000-4000-8000-000000000051',
          userId: '00000000-0000-4000-8000-000000000001',
          name: 'Amina Ndiaye',
          phone: '+237691234812',
          role: 'OWNER',
          isCurrentUser: true,
          createdAt: '2026-12-30T10:00:00.000Z',
        },
        {
          id: '00000000-0000-4000-8000-000000000052',
          userId: '00000000-0000-4000-8000-000000000002',
          name: 'Rodrigue Tchoumba',
          phone: '+237699810435',
          role: 'PHARMACIST',
          isCurrentUser: false,
          createdAt: '2026-12-30T11:00:00.000Z',
        },
      ],
    })

    const { wrapper } = await mountTeamPage()

    expect(wrapper.text()).toContain('Équipe')
    expect(wrapper.text()).toContain("Pharmacie d'Akwa")
    expect(wrapper.text()).toContain('Membres (2)')
    expect(wrapper.text()).toContain('Amina Ndiaye')
    expect(wrapper.text()).toContain('Propriétaire')
    expect(wrapper.text()).toContain('Vous')
    expect(wrapper.text()).toContain('Rodrigue Tchoumba')
    expect(wrapper.text()).toContain('Gérant')
    expect(wrapper.text()).toContain('Inviter un membre')
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(false)
  })

  it('adds a new member via invite sheet and shows toast', async () => {
    mockedGetTeam.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [
        {
          id: '00000000-0000-4000-8000-000000000051',
          userId: '00000000-0000-4000-8000-000000000001',
          name: 'Amina Ndiaye',
          phone: '+237691234812',
          role: 'OWNER',
          isCurrentUser: true,
          createdAt: '2026-12-30T10:00:00.000Z',
        },
      ],
    })
    mockedAddMember.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [
        {
          id: '00000000-0000-4000-8000-000000000051',
          userId: '00000000-0000-4000-8000-000000000001',
          name: 'Amina Ndiaye',
          phone: '+237691234812',
          role: 'OWNER',
          isCurrentUser: true,
          createdAt: '2026-12-30T10:00:00.000Z',
        },
        {
          id: '00000000-0000-4000-8000-000000000053',
          userId: '00000000-0000-4000-8000-000000000003',
          name: 'Nadine Kouam',
          phone: '+237655197240',
          role: 'STAFF',
          isCurrentUser: false,
          createdAt: '2026-12-31T10:00:00.000Z',
        },
      ],
    })

    const { wrapper } = await mountTeamPage()

    const inviteBtn = wrapper.findAll('button').find((b) => b.text().includes('Inviter un membre'))
    expect(inviteBtn).toBeDefined()
    await inviteBtn!.trigger('click')
    await flushPromises()

    const phoneInput = document.body.querySelector('#invite-member-phone') as HTMLInputElement
    expect(phoneInput).toBeTruthy()
    phoneInput.value = '655197240'
    phoneInput.dispatchEvent(new Event('input'))
    await flushPromises()

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ajouter le membre'),
    )
    expect(submitBtn).toBeTruthy()
    submitBtn!.click()
    await flushPromises()

    expect(mockedAddMember).toHaveBeenCalledWith(PHARMACY_ID, {
      phone: '+237655197240',
      role: 'STAFF',
    })
    expect(wrapper.text()).toContain('Membre ajouté à l’équipe.')
  })

  it('allows OWNER to update role or remove a member', async () => {
    mockedGetTeam.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [
        {
          id: '00000000-0000-4000-8000-000000000052',
          userId: '00000000-0000-4000-8000-000000000002',
          name: 'Rodrigue Tchoumba',
          phone: '+237699810435',
          role: 'STAFF',
          isCurrentUser: false,
          createdAt: '2026-12-30T11:00:00.000Z',
        },
      ],
    })
    mockedUpdateRole.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [],
    })
    mockedRemoveMember.mockResolvedValue({
      pharmacyId: PHARMACY_ID,
      pharmacyName: "Pharmacie d'Akwa",
      currentUserRole: 'OWNER',
      members: [],
    })

    const { wrapper } = await mountTeamPage()

    const memberBtn = wrapper.findAll('button').find((b) => b.text().includes('Rodrigue Tchoumba'))
    expect(memberBtn).toBeDefined()
    await memberBtn!.trigger('click')
    await flushPromises()

    const managerChip = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.getAttribute('role') === 'radio' && b.textContent?.includes('Gérant'),
    )
    expect(managerChip).toBeTruthy()
    managerChip!.click()
    await flushPromises()

    const saveBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Enregistrer',
    )
    expect(saveBtn).toBeTruthy()
    saveBtn!.click()
    await flushPromises()

    expect(mockedUpdateRole).toHaveBeenCalledWith(
      PHARMACY_ID,
      '00000000-0000-4000-8000-000000000052',
      { role: 'PHARMACIST' },
    )
    expect(wrapper.text()).toContain('Rôle du membre mis à jour.')
  })

  it('redirects to login when unauthenticated', async () => {
    mockedGetTeam.mockRejectedValue(new PharmacyError('unauthenticated'))

    const { router } = await mountTeamPage()

    expect(router.currentRoute.value.name).toBe('login')
  })
})
