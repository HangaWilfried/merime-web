import { Bookmark, Compass, Cross, User } from '@lucide/vue'
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AppNavItem } from '@/shared/layout'

export function useProfileNavItems(): ComputedRef<AppNavItem[]> {
  const { t } = useI18n()

  return computed<AppNavItem[]>(() => [
    {
      id: 'explore',
      label: t('profile.nav.explore'),
      to: { name: 'session-preparation' },
      icon: Compass,
      activeStyle: 'stroke',
    },
    {
      id: 'on-duty',
      label: t('profile.nav.onDuty'),
      to: { name: 'session-preparation' },
      icon: Cross,
    },
    {
      id: 'reservations',
      label: t('profile.nav.reservations'),
      to: { name: 'session-preparation' },
      icon: Bookmark,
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
