import { ClipboardCheck, Cross, LayoutDashboard, Pill } from '@lucide/vue'
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AppNavItem } from '@/shared/layout'

export function useAdminNavItems(): ComputedRef<AppNavItem[]> {
  const { t } = useI18n()

  return computed<AppNavItem[]>(() => [
    {
      id: 'admin-home',
      label: t('admin.nav.home'),
      to: { name: 'admin-dashboard' },
      icon: LayoutDashboard,
      activeNames: ['admin-dashboard'],
    },
    {
      id: 'admin-applications',
      label: t('admin.nav.applications'),
      to: { name: 'admin-pending-pharmacies' },
      icon: ClipboardCheck,
      activeStyle: 'stroke',
      activeNames: ['admin-pending-pharmacies', 'admin-pharmacy-dossier'],
    },
    {
      id: 'admin-pharmacies',
      label: t('admin.nav.pharmacies'),
      to: { name: 'admin-pharmacies' },
      icon: Cross,
      activeNames: ['admin-pharmacies', 'admin-pharmacy-detail'],
    },
    {
      id: 'admin-catalog',
      label: t('admin.nav.catalog'),
      to: { name: 'admin-catalog' },
      icon: Pill,
      activeStyle: 'stroke',
      activeNames: ['admin-catalog', 'admin-catalog-create', 'admin-catalog-detail', 'admin-catalog-edit'],
    },
  ])
}
