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
  {
    path: '/admin/pharmacies/:id',
    name: 'admin-pharmacy-detail',
    component: () => import('../pages/AdminPharmacyDetailPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/catalogue',
    name: 'admin-catalog',
    component: () => import('../pages/AdminCatalogPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/catalogue/ajouter',
    name: 'admin-catalog-create',
    component: () => import('../pages/AdminCatalogCreatePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/catalogue/:id',
    name: 'admin-catalog-detail',
    component: () => import('../pages/AdminCatalogDetailPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/catalogue/:id/modifier',
    name: 'admin-catalog-edit',
    component: () => import('../pages/AdminCatalogEditPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/admin/profil',
    name: 'admin-profile',
    component: () => import('../pages/AdminProfilePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
