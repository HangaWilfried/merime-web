import { Bookmark, Compass, Cross, User } from '@lucide/vue'
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { AppNavItem } from '@/shared/layout'

export function useProfileNavItems(): ComputedRef<AppNavItem[]> {
  const { t } = useI18n()
  const router = useRouter()

  return computed<AppNavItem[]>(() => [
    {
      id: 'explore',
      label: t('profile.nav.explore'),
      to: router.hasRoute('patient-home') ? { name: 'patient-home' } : { name: 'session-preparation' },
      icon: Compass,
      activeStyle: 'stroke',
      activeNames: ['patient-home', 'patient-pharmacy'],
    },
    {
      id: 'on-duty',
      label: t('profile.nav.onDuty'),
      to: router.hasRoute('patient-guard') ? { name: 'patient-guard' } : { name: 'session-preparation' },
      icon: Cross,
      activeNames: ['patient-guard'],
    },
    {
      id: 'reservations',
      label: t('profile.nav.reservations'),
      to: router.hasRoute('patient-reservations') ? { name: 'patient-reservations' } : { name: 'session-preparation' },
      icon: Bookmark,
      activeNames: ['patient-reservations', 'patient-pickup-code', 'patient-reserve'],
    },
    {
      id: 'profile',
      label: t('profile.nav.profile'),
      to: { name: 'profile' },
      icon: User,
      activeNames: ['profile', 'profile-edit'],
    },
  ])
}
