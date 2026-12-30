import { createRouter, createWebHistory } from 'vue-router'
import { authRoutes } from '@/features/auth'
import { profileRoutes } from '@/features/profile'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: { name: 'login' } },
    ...authRoutes,
    ...profileRoutes,
    { path: '/:pathMatch(.*)*', redirect: { name: 'login' } },
  ],
})

export default router
