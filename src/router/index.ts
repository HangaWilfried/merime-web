import { createRouter, createWebHistory } from 'vue-router'
import { authRoutes } from '@/features/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: { name: 'login' } },
    ...authRoutes,
    { path: '/:pathMatch(.*)*', redirect: { name: 'login' } },
  ],
})

export default router
