import { Bookmark, Compass, Cross, User } from '@lucide/vue'
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AppNavItem } from '@/shared/layout'

export function usePatientNavItems(): ComputedRef<AppNavItem[]> {
  const { t } = useI18n()

  return computed<AppNavItem[]>(() => [
    {
      id: 'explore',
      label: t('profile.nav.explore'),
      to: { name: 'patient-home' },
      icon: Compass,
      activeStyle: 'stroke',
      activeNames: ['patient-home', 'patient-pharmacy'],
    },
    {
      id: 'on-duty',
      label: t('profile.nav.onDuty'),
      to: { name: 'patient-guard' },
      icon: Cross,
      activeNames: ['patient-guard'],
    },
    {
      id: 'reservations',
      label: t('profile.nav.reservations'),
      to: { name: 'patient-reservations' },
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
