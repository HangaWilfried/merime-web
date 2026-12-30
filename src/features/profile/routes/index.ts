import type { RouteRecordRaw } from 'vue-router'

export const profileRoutes: RouteRecordRaw[] = [
  {
    path: '/profil',
    name: 'profile',
    component: () => import('../pages/ProfilePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/profil/modifier',
    name: 'profile-edit',
    component: () => import('../pages/EditProfilePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
