import type { RouteRecordRaw } from 'vue-router'

export const pharmacyRoutes: RouteRecordRaw[] = [
  {
    path: '/pharmacie/enregistrer',
    name: 'pharmacy-register',
    component: () => import('../pages/RegisterPharmacyPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/espace',
    name: 'pharmacy-workspace',
    component: () => import('../pages/PharmacyWorkspacePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/dossier',
    name: 'pharmacy-dossier',
    component: () => import('../pages/PharmacyDossierPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/horaires',
    name: 'pharmacy-schedules',
    component: () => import('../pages/PharmacySchedulesPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/equipe',
    name: 'pharmacy-team',
    component: () => import('../pages/PharmacyTeamPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/catalogue',
    name: 'pharmacy-catalog',
    component: () => import('../pages/PharmacyCatalogPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/catalogue/ajouter',
    name: 'pharmacy-catalog-add',
    component: () => import('../pages/PharmacyCatalogAddPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/catalogue/:itemId',
    name: 'pharmacy-catalog-edit',
    component: () => import('../pages/PharmacyCatalogEditPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/stock',
    name: 'pharmacy-stock',
    component: () => import('../pages/PharmacyStockPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/reservations',
    name: 'pharmacy-reservations',
    component: () => import('../pages/PharmacyReservationsPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/pharmacie/:pharmacyId/retrait',
    name: 'pharmacy-pickup',
    component: () => import('../pages/PharmacyPickupPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
