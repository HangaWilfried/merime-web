import { createRouter, createWebHistory } from 'vue-router'
import { adminRoutes } from '@/features/admin'
import { authRoutes } from '@/features/auth'
import { patientRoutes } from '@/features/patient'
import { pharmacyRoutes } from '@/features/pharmacy'
import { profileRoutes } from '@/features/profile'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    ...patientRoutes,
    ...authRoutes,
    ...profileRoutes,
    ...pharmacyRoutes,
    ...adminRoutes,
    { path: '/:pathMatch(.*)*', redirect: { name: 'patient-home' } },
  ],
})

export default router
