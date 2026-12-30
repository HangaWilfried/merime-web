import type { RouteRecordRaw } from 'vue-router'

export const authRoutes: RouteRecordRaw[] = [
  {
    path: '/connexion',
    name: 'login',
    component: () => import('../pages/LoginPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
