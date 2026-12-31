<script setup lang="ts">
import { AlertTriangle, ArrowLeft, Clock } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { Badge, Card } from '@/shared/ui'
import { getPatientReservation, PatientError } from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const reservationId = computed(() => String(route.params.reservationId ?? ''))
const nowMs = ref(Date.now())
let intervalId: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  intervalId = setInterval(() => {
    nowMs.value = Date.now()
  }, 30_000)
})

onBeforeUnmount(() => {
  if (intervalId !== null) {
    clearInterval(intervalId)
  }
})

const reservationQuery = useQuery({
  queryKey: computed(() => ['patient-reservation', reservationId.value]),
  queryFn: async () => {
    try {
      return await getPatientReservation(reservationId.value)
    } catch (error) {
      if (error instanceof PatientError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => reservationId.value.length > 0),
})

const remainingLabel = computed(() => {
  const item = reservationQuery.data.value
  if (!item) return ''
  const diffMs = Math.max(0, new Date(item.expiresAt).getTime() - nowMs.value)
  const totalMinutes = Math.floor(diffMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours}h ${String(minutes).padStart(2, '0')}m`
})

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}
</script>

<template>
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="{ name: 'patient-reservations' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('patient.pickupCode.backToList')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ t('patient.pickupCode.title') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-5 space-y-4">
      <div v-if="reservationQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.pickupCode.loading') }}
      </div>

      <Card v-else-if="reservationQuery.isError.value || !reservationQuery.data.value" class="p-6 text-center text-sm text-destructive">
        {{ t('patient.pickupCode.notFound') }}
      </Card>

      <template v-else>
        <Card class="p-6 text-center space-y-3">
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {{ t('patient.pickupCode.codeTitle') }}
          </p>
          <p class="font-mono text-4xl font-bold tracking-widest text-primary tabular-nums">
            {{ reservationQuery.data.value.pickupCode }}
          </p>

          <div class="flex justify-center">
            <Badge
              v-if="
                reservationQuery.data.value.status === 'PENDING' ||
                reservationQuery.data.value.status === 'READY'
              "
              variant="warning"
              class="gap-1.5"
            >
              <Clock class="size-3.5" aria-hidden="true" />
              <span>{{ t('patient.pickupCode.expiresIn', { remaining: remainingLabel }) }}</span>
            </Badge>
            <Badge
              v-else-if="reservationQuery.data.value.status === 'COMPLETED'"
              variant="success"
            >
              {{ t('patient.pickupCode.completedLabel') }}
            </Badge>
            <Badge
              v-else-if="reservationQuery.data.value.status === 'EXPIRED'"
              variant="destructive"
            >
              {{ t('patient.pickupCode.expiredLabel') }}
            </Badge>
            <Badge v-else variant="secondary">
              {{
                reservationQuery.data.value.status === 'UNAVAILABLE'
                  ? t('patient.pickupCode.unavailableLabel')
                  : t('patient.pickupCode.cancelledLabel')
              }}
            </Badge>
          </div>
        </Card>

        <Card
          v-if="reservationQuery.data.value.requiresPrescription"
          class="p-4 border-warning/40 bg-warning/10 flex items-start gap-2.5 text-xs text-foreground"
        >
          <AlertTriangle class="size-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <span>{{ t('patient.pickupCode.prescriptionAlert') }}</span>
        </Card>

        <Card class="p-4 space-y-3 text-sm">
          <div>
            <h2 class="font-semibold text-base text-foreground">
              {{ reservationQuery.data.value.medicineName }}
            </h2>
            <p class="text-xs text-muted-foreground">
              {{ reservationQuery.data.value.packaging }}
            </p>
          </div>
          <div class="pt-3 border-t border-border space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-muted-foreground">{{ t('patient.pickupCode.pharmacyLabel') }}</span>
              <span class="font-medium text-foreground">
                {{ reservationQuery.data.value.pharmacyName }}
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-muted-foreground">{{ t('patient.pickupCode.quantityLabel') }}</span>
              <span class="font-medium tabular-nums">{{ reservationQuery.data.value.quantity }}</span>
            </div>
            <div class="flex items-center justify-between font-bold">
              <span class="text-muted-foreground">{{ t('patient.pickupCode.totalDueLabel') }}</span>
              <span class="text-primary tabular-nums">
                {{ formatPrice(reservationQuery.data.value.totalPriceFcfa) }}
              </span>
            </div>
          </div>
        </Card>
      </template>
    </main>
  </div>
</template>
