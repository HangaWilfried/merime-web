import type { RouteRecordRaw } from 'vue-router'

export const patientRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'patient-home',
    component: () => import('../pages/PatientHomePage.vue'),
  },
  {
    path: '/pharmacies-de-garde',
    name: 'patient-guard',
    component: () => import('../pages/GuardPharmaciesPage.vue'),
  },
  {
    path: '/officine/:pharmacyId',
    name: 'patient-pharmacy',
    component: () => import('../pages/PatientPharmacyDetailPage.vue'),
  },
  {
    path: '/reserver/:pharmacyId/:inventoryItemId',
    name: 'patient-reserve',
    component: () => import('../pages/PatientReservationConfirmPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/mes-reservations',
    name: 'patient-reservations',
    component: () => import('../pages/PatientReservationsPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/mes-reservations/:reservationId',
    name: 'patient-pickup-code',
    component: () => import('../pages/PatientPickupCodePage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/deblocage/paiement',
    name: 'patient-unlock-payment',
    component: () => import('../pages/PatientUnlockPaymentPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
  {
    path: '/deblocage/statut/:paymentId',
    name: 'patient-payment-status',
    component: () => import('../pages/PatientPaymentStatusPage.vue'),
    meta: { robots: 'noindex, nofollow' },
  },
]
