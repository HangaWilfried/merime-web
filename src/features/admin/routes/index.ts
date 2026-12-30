import type { RouteRecordRaw } from 'vue-router'

export const adminRoutes: RouteRecordRaw[] = [
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: () => import('../pages/AdminDashboardPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
