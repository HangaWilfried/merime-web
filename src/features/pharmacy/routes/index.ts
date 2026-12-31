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
]
