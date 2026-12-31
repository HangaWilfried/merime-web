<script setup lang="ts">
import { Bookmark, ChevronRight } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import type { PatientReservationDto } from '@/shared/api/generated/types.gen'
import { AppShell } from '@/shared/layout'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  StatusToast,
} from '@/shared/ui'
import { usePatientNavItems } from '../lib/patient-nav'
import {
  cancelPatientReservation,
  listPatientReservations,
  PatientError,
} from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = usePatientNavItems()

const pendingCancelId = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const reservationsQuery = useQuery({
  queryKey: ['patient-reservations'],
  queryFn: listPatientReservations,
  retry: false,
})

const cancelMutation = useMutation({
  mutationFn: async (reservationId: string) => cancelPatientReservation(reservationId),
  onSuccess: async () => {
    pendingCancelId.value = null
    toastMessage.value = t('patient.reservations.cancelledToast')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['patient-reservations'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-medicines'] }),
    ])
  },
})

const isUnauthenticated = computed(
  () =>
    reservationsQuery.error.value instanceof PatientError &&
    reservationsQuery.error.value.reason === 'unauthenticated',
)

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function statusVariant(status: PatientReservationDto['status']) {
  if (status === 'READY' || status === 'COMPLETED') return 'success'
  if (status === 'PENDING') return 'warning'
  if (status === 'EXPIRED' || status === 'UNAVAILABLE') return 'destructive'
  return 'secondary'
}

function statusLabel(status: PatientReservationDto['status']) {
  if (status === 'PENDING') return t('patient.reservations.status.pending')
  if (status === 'READY') return t('patient.reservations.status.ready')
  if (status === 'COMPLETED') return t('patient.reservations.status.completed')
  if (status === 'UNAVAILABLE') return t('patient.reservations.status.unavailable')
  if (status === 'EXPIRED') return t('patient.reservations.status.expired')
  return t('patient.reservations.status.cancelled')
}

function goToLogin() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'login' })
}
</script>

<template>
  <AppShell :title="t('patient.reservations.title')" :nav-items="navItems">
    <div class="mx-auto w-full max-w-2xl space-y-5 px-4 py-5">
      <h1 class="font-display text-2xl font-bold text-foreground">
        {{ t('patient.reservations.title') }}
      </h1>

      <div v-if="reservationsQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.reservations.loading') }}
      </div>

      <Card v-else-if="isUnauthenticated" class="p-6 text-center space-y-4">
        <Bookmark class="size-8 mx-auto text-primary" aria-hidden="true" />
        <div class="space-y-1">
          <h2 class="font-semibold text-base text-foreground">
            {{ t('patient.reservations.loginRequiredTitle') }}
          </h2>
          <p class="text-sm text-muted-foreground">
            {{ t('patient.reservations.loginRequiredDescription') }}
          </p>
        </div>
        <Button type="button" class="rounded-full px-6" @click="goToLogin">
          {{ t('patient.reservations.loginButton') }}
        </Button>
      </Card>

      <Card v-else-if="reservationsQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">{{ t('patient.reservations.unavailableError') }}</p>
        <Button type="button" variant="outline" @click="reservationsQuery.refetch()">
          {{ t('patient.reservations.retry') }}
        </Button>
      </Card>

      <Card v-else-if="(reservationsQuery.data.value?.items.length ?? 0) === 0" class="p-8 text-center space-y-3">
        <Bookmark class="size-8 mx-auto text-muted-foreground" aria-hidden="true" />
        <p class="font-semibold text-foreground">{{ t('patient.reservations.emptyTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ t('patient.reservations.emptyDescription') }}</p>
        <RouterLink
          :to="{ name: 'patient-home' }"
          class="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground"
        >
          {{ t('patient.reservations.exploreButton') }}
        </RouterLink>
      </Card>

      <ul v-else class="space-y-3">
        <li v-for="item in reservationsQuery.data.value?.items ?? []" :key="item.id">
          <Card class="p-4 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <h2 class="font-semibold text-base text-foreground truncate">
                  {{ item.medicineName }}
                </h2>
                <p class="text-xs text-muted-foreground truncate">
                  {{ item.pharmacyName }} · {{ item.pharmacyNeighborhood }}
                </p>
                <p class="text-xs text-muted-foreground tabular-nums">
                  {{ formatPrice(item.totalPriceFcfa) }} · {{ item.pickupCode }}
                </p>
              </div>
              <Badge :variant="statusVariant(item.status)" class="shrink-0">
                {{ statusLabel(item.status) }}
              </Badge>
            </div>

            <div class="flex items-center justify-between gap-3 pt-2 border-t border-border">
              <Button
                v-if="item.status === 'PENDING' || item.status === 'READY'"
                type="button"
                size="sm"
                variant="ghost"
                class="text-destructive hover:text-destructive"
                @click="pendingCancelId = item.id"
              >
                {{ t('patient.reservations.cancelAction') }}
              </Button>
              <span v-else />

              <RouterLink
                :to="{ name: 'patient-pickup-code', params: { reservationId: item.id } }"
                class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>{{ t('patient.reservations.viewCode') }}</span>
                <ChevronRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </div>
          </Card>
        </li>
      </ul>
    </div>

    <AlertDialog
      :open="pendingCancelId !== null"
      @update:open="(open) => { if (!open) pendingCancelId = null }"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ t('patient.reservations.cancelConfirmTitle') }}</AlertDialogTitle>
          <AlertDialogDescription>
            {{ t('patient.reservations.cancelConfirmDescription') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel :disabled="cancelMutation.isPending.value">
            {{ t('patient.reservations.cancelConfirmNo') }}
          </AlertDialogCancel>
          <AlertDialogAction
            class="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            :disabled="cancelMutation.isPending.value"
            @click="pendingCancelId && cancelMutation.mutate(pendingCancelId)"
          >
            {{
              cancelMutation.isPending.value
                ? t('patient.reservations.cancelling')
                : t('patient.reservations.cancelConfirmYes')
            }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <StatusToast v-model="toastMessage" />
  </AppShell>
</template>
