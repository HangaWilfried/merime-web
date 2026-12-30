import type { RouteRecordRaw } from 'vue-router'

export const pharmacyRoutes: RouteRecordRaw[] = [
  {
    path: '/pharmacie/enregistrer',
    name: 'pharmacy-register',
    component: () => import('../pages/RegisterPharmacyPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
