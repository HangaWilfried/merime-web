import type { RouteRecordRaw } from 'vue-router'

export const authRoutes: RouteRecordRaw[] = [
  {
    path: '/session/preparation',
    name: 'session-preparation',
    component: () => import('../pages/SessionPreparationPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/connexion',
    name: 'login',
    component: () => import('../pages/LoginPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/creer-compte',
    name: 'register',
    component: () => import('../pages/RegisterPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
