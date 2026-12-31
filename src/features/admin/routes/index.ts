import type { RouteRecordRaw } from 'vue-router'

export const adminRoutes: RouteRecordRaw[] = [
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: () => import('../pages/AdminDashboardPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/dossiers',
    name: 'admin-pending-pharmacies',
    component: () => import('../pages/AdminPendingPharmaciesPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/dossiers/:id',
    name: 'admin-pharmacy-dossier',
    component: () => import('../pages/AdminPharmacyDossierPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/pharmacies',
    name: 'admin-pharmacies',
    component: () => import('../pages/AdminPharmaciesPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
