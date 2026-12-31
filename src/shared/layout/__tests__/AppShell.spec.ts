import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { Home, User } from '@lucide/vue'
import i18n from '@/i18n'
import { AppShell } from '@/shared/layout'
import { Button } from '@/shared/ui'

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div />' } },
      { path: '/connexion', name: 'login', component: { template: '<div />' } },
      { path: '/session/preparation', name: 'session-preparation', component: { template: '<div />' } },
      { path: '/profil', name: 'profile', component: { template: '<div />' } },
    ],
  })
}

describe('AppShell', () => {
  it('renders desktop sidebar, persistent header with notifications and userinfo when connected', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const wrapper = mount(AppShell, {
      props: {
        title: 'Tableau de bord',
        user: {
          name: 'Amina Ndiaye',
          subtitle: '+237 691 23 48 12',
        },
        navItems: [
          { id: 'home', label: 'Accueil', to: { name: 'home' }, icon: Home },
          { id: 'profile', label: 'Profil', to: { name: 'profile' }, icon: User },
        ],
      },
      slots: {
        default: '<p data-testid="content">Contenu</p>',
        'header-actions': '<button data-testid="action">Action</button>',
      },
      global: {
        plugins: [router, i18n],
      },
    })

    expect(wrapper.find('aside[aria-label="Navigation principale"]').exists()).toBe(true)
    expect(wrapper.find('nav[aria-label="Navigation mobile"]').exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('Tableau de bord')
    expect(wrapper.find('a[aria-label="Notifications"]').exists()).toBe(true)
    expect(wrapper.find('a[aria-label="Mon profil"]').text()).toBe('AN')
    expect(wrapper.find('header').text()).not.toContain('Amina Ndiaye')
    expect(wrapper.find('header').text()).not.toContain('+237')
    expect(wrapper.text()).not.toContain('Se connecter')
    expect(wrapper.find('[data-testid="content"]').text()).toBe('Contenu')
    expect(wrapper.find('[data-testid="action"]').exists()).toBe(true)
  })

  it('renders register and login links in header when not connected', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const wrapper = mount(AppShell, {
      props: {
        user: null,
        navItems: [{ id: 'home', label: 'Accueil', to: { name: 'home' }, icon: Home }],
      },
      global: {
        plugins: [router, i18n],
      },
    })

    expect(wrapper.find('a[aria-label="Notifications"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Créer un compte')
    expect(wrapper.text()).toContain('Se connecter')
  })

  it('toggles dark theme from the web-only header button', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const wrapper = mount(AppShell, {
      props: {
        navItems: [{ id: 'home', label: 'Accueil', to: { name: 'home' }, icon: Home }],
      },
      global: {
        plugins: [router, i18n],
      },
    })

    const themeButton = wrapper.get('button[aria-label="Activer le thème sombre"]')
    expect(themeButton.classes()).toContain('hidden')
    expect(themeButton.classes()).toContain('lg:inline-flex')

    await themeButton.trigger('click')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(wrapper.get('button[aria-label="Activer le thème clair"]').attributes('aria-pressed')).toBe('true')
  })

  it('fills only the active menu icon in both desktop sidebar and mobile bottom navigation', async () => {
    const router = createTestRouter()
    await router.push('/profil')
    await router.isReady()

    const wrapper = mount(AppShell, {
      props: {
        navItems: [
          { id: 'home', label: 'Accueil', to: { name: 'home' }, icon: Home },
          { id: 'profile', label: 'Profil', to: { name: 'profile' }, icon: User },
        ],
      },
      global: {
        plugins: [router, i18n],
      },
    })

    const desktopIcons = wrapper.findAll('aside nav a svg')
    const mobileIcons = wrapper.findAll('nav[aria-label="Navigation mobile"] a svg')

    expect(desktopIcons).toHaveLength(2)
    expect(desktopIcons[0]!.attributes('fill')).toBe('none')
    expect(desktopIcons[1]!.attributes('fill')).toBe('currentColor')
    expect(desktopIcons[1]!.classes()).toContain('fill-current')

    expect(mobileIcons).toHaveLength(2)
    expect(mobileIcons[0]!.attributes('fill')).toBe('none')
    expect(mobileIcons[1]!.attributes('fill')).toBe('currentColor')
    expect(mobileIcons[1]!.classes()).toContain('fill-current')
  })

  it('uses bold stroke instead of fill when activeStyle is stroke', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const wrapper = mount(AppShell, {
      props: {
        navItems: [
          { id: 'home', label: 'Accueil', to: { name: 'home' }, icon: Home, activeStyle: 'stroke' },
          { id: 'profile', label: 'Profil', to: { name: 'profile' }, icon: User },
        ],
      },
      global: {
        plugins: [router, i18n],
      },
    })

    const desktopIcons = wrapper.findAll('aside nav a svg')
    const mobileIcons = wrapper.findAll('nav[aria-label="Navigation mobile"] a svg')

    expect(desktopIcons[0]!.attributes('fill')).toBe('none')
    expect(desktopIcons[0]!.attributes('stroke-width')).toBe('2.6')
    expect(mobileIcons[0]!.attributes('fill')).toBe('none')
    expect(mobileIcons[0]!.attributes('stroke-width')).toBe('2.6')
  })
})

describe('Button', () => {
  it('renders with shadcn-vue data-slot and variants', () => {
    const wrapper = mount(Button, {
      props: { variant: 'default', size: 'lg' },
      slots: { default: 'Valider' },
    })

    expect(wrapper.attributes('data-slot')).toBe('button')
    expect(wrapper.text()).toBe('Valider')
    expect(wrapper.classes()).toContain('bg-primary')
    expect(wrapper.classes()).toContain('h-12')
  })
})
