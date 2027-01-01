<script setup lang="ts">
import { ArrowLeft, Check, Clock, Copy, FileText, Navigation } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  StatusToast,
} from '@/shared/ui'
import {
  cancelPatientReservation,
  getPatientReservation,
  PatientError,
} from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const reservationId = computed(() => String(route.params.reservationId ?? ''))
const nowMs = ref(Date.now())
const copied = ref(false)
const confirmCancelOpen = ref(false)
const toastMessage = ref<string | null>(null)
let intervalId: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  intervalId = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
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

const cancelMutation = useMutation({
  mutationFn: async () => cancelPatientReservation(reservationId.value),
  onSuccess: async () => {
    confirmCancelOpen.value = false
    toastMessage.value = t('patient.reservations.cancelledToast')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['patient-reservation', reservationId.value] }),
      queryClient.invalidateQueries({ queryKey: ['patient-reservations'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-medicines'] }),
    ])
  },
})

const isActive = computed(() => {
  const status = reservationQuery.data.value?.status
  return status === 'PENDING' || status === 'READY'
})

const remainingLabel = computed(() => {
  const item = reservationQuery.data.value
  if (!item) return '00:00:00'
  const diffSec = Math.max(0, Math.floor((new Date(item.expiresAt).getTime() - nowMs.value) / 1000))
  const hours = Math.floor(diffSec / 3600)
  const minutes = Math.floor((diffSec % 3600) / 60)
  const seconds = diffSec % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
})

// Deterministic 21x21 QR-style matrix modules derived from pickupCode
const qrModules = computed(() => {
  const code = reservationQuery.data.value?.pickupCode ?? 'MRM'
  let seed = 0
  for (let i = 0; i < code.length; i += 1) {
    seed = (seed * 31 + code.charCodeAt(i)) >>> 0
  }
  const modules: Array<{ x: number; y: number }> = []
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      const inTopLeft = x < 8 && y < 8
      const inTopRight = x >= 13 && y < 8
      const inBottomLeft = x < 8 && y >= 13
      if (inTopLeft || inTopRight || inBottomLeft) continue
      seed = (seed * 1664525 + 1013904223) >>> 0
      if ((seed >>> 24) % 2 === 0) {
        modules.push({ x, y })
      }
    }
  }
  return modules
})

async function copyCode() {
  const code = reservationQuery.data.value?.pickupCode
  if (!code) return
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(code).catch(() => {})
  }
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2500)
}

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function buildDirectionsUrl(pharmacyName: string, neighborhood: string, city: string): string {
  const query = encodeURIComponent(`${pharmacyName}, ${neighborhood}, ${city}`)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl">
    <!-- Header contextuel Stitch (sans Bottom Nav) -->
    <header class="sticky top-0 z-20 flex items-center gap-1 bg-background/95 px-4 py-2">
      <RouterLink
        :to="{ name: 'patient-reservations' }"
        :aria-label="t('patient.pickupCode.backToList')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-xl font-semibold text-foreground">
        {{ t('patient.pickupCode.title') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 pb-8 pt-2">
      <div v-if="reservationQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.pickupCode.loading') }}
      </div>

      <Card
        v-else-if="reservationQuery.isError.value || !reservationQuery.data.value"
        class="rounded-2xl border border-border bg-card p-6 text-center text-sm text-destructive shadow-none"
      >
        {{ t('patient.pickupCode.notFound') }}
      </Card>

      <template v-else>
        <!-- Contenu nominal Stitch -->
        <div class="flex flex-col gap-5">
          <!-- Badge timeout unique -->
          <div class="flex items-center justify-center">
            <span
              v-if="isActive"
              class="inline-flex items-center gap-1.5 rounded-full bg-success-container px-3 py-1 text-xs font-semibold text-on-success-container tabular-nums"
            >
              <Clock class="size-4" aria-hidden="true" />
              <span>{{ t('patient.pickupCode.reservedFor', { remaining: remainingLabel }) }}</span>
            </span>
            <span
              v-else-if="reservationQuery.data.value.status === 'COMPLETED'"
              class="inline-flex items-center rounded-full bg-success-container px-3 py-1 text-xs font-semibold text-on-success-container"
            >
              {{ t('patient.pickupCode.completedLabel') }}
            </span>
            <span
              v-else-if="reservationQuery.data.value.status === 'EXPIRED'"
              class="inline-flex items-center rounded-full bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive"
            >
              {{ t('patient.pickupCode.expiredLabel') }}
            </span>
            <span
              v-else
              class="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground"
            >
              {{
                reservationQuery.data.value.status === 'UNAVAILABLE'
                  ? t('patient.pickupCode.unavailableLabel')
                  : t('patient.pickupCode.cancelledLabel')
              }}
            </span>
          </div>

          <!-- Carte QR + Code + Médicament + Ordonnance + Pharmacie/Prix -->
          <section
            :aria-label="t('patient.pickupCode.title')"
            class="flex flex-col items-center gap-5 rounded-2xl border border-border bg-card p-6 text-center"
          >
            <!-- QR Code vectoriel inline -->
            <div
              class="rounded-2xl border border-border bg-background p-3"
              :aria-label="`QR ${reservationQuery.data.value.pickupCode}`"
            >
              <svg
                width="160"
                height="160"
                viewBox="0 0 21 21"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                :aria-label="`QR ${reservationQuery.data.value.pickupCode}`"
                class="text-foreground"
              >
                <rect x="0" y="0" width="7" height="7" rx="1" fill="currentColor" />
                <rect x="1" y="1" width="5" height="5" fill="var(--background)" />
                <rect x="2" y="2" width="3" height="3" fill="currentColor" />
                <rect x="14" y="0" width="7" height="7" rx="1" fill="currentColor" />
                <rect x="15" y="1" width="5" height="5" fill="var(--background)" />
                <rect x="16" y="2" width="3" height="3" fill="currentColor" />
                <rect x="0" y="14" width="7" height="7" rx="1" fill="currentColor" />
                <rect x="1" y="15" width="5" height="5" fill="var(--background)" />
                <rect x="2" y="16" width="3" height="3" fill="currentColor" />
                <rect
                  v-for="(mod, idx) in qrModules"
                  :key="idx"
                  :x="mod.x"
                  :y="mod.y"
                  width="1"
                  height="1"
                  fill="currentColor"
                />
              </svg>
            </div>

            <!-- Code + Copier -->
            <div class="flex items-center justify-center gap-2">
              <span class="text-xl font-semibold tracking-wide text-foreground tabular-nums">
                {{ reservationQuery.data.value.pickupCode }}
              </span>
              <Button
                type="button"
                variant="secondary"
                class="min-h-12 gap-1.5 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-container"
                @click="copyCode"
              >
                <Check v-if="copied" class="size-4" aria-hidden="true" />
                <Copy v-else class="size-4" aria-hidden="true" />
                <span>
                  {{ copied ? t('patient.pickupCode.copiedButton') : t('patient.pickupCode.copyButton') }}
                </span>
              </Button>
            </div>

            <!-- Détails médicament + badge ordonnance + pharmacie/prix -->
            <div class="flex flex-col items-center gap-2">
              <p class="text-base font-semibold text-foreground tabular-nums">
                {{ reservationQuery.data.value.medicineName }} · ×{{ reservationQuery.data.value.quantity }}
              </p>

              <span
                v-if="reservationQuery.data.value.requiresPrescription"
                class="inline-flex items-center gap-1.5 rounded-full bg-warning-container px-3 py-1 text-xs font-semibold text-on-warning-container"
              >
                <FileText class="size-4" aria-hidden="true" />
                <span>{{ t('patient.pickupCode.prescriptionBadge') }}</span>
              </span>

              <p class="text-sm text-muted-foreground tabular-nums">
                {{
                  t('patient.pickupCode.dueAtPharmacy', {
                    pharmacy: reservationQuery.data.value.pharmacyName,
                    amount: formatPrice(reservationQuery.data.value.totalPriceFcfa),
                  })
                }}
              </p>
            </div>
          </section>
        </div>

        <!-- 1 action principale + lien Mes réservations -->
        <div class="flex flex-col items-center gap-2">
          <a
            :href="
              buildDirectionsUrl(
                reservationQuery.data.value.pharmacyName,
                reservationQuery.data.value.pharmacyNeighborhood,
                reservationQuery.data.value.pharmacyCity,
              )
            "
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-[52px] min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Navigation class="size-5" aria-hidden="true" />
            <span>{{ t('patient.pickupCode.directionsButton') }}</span>
          </a>

          <RouterLink
            :to="{ name: 'patient-reservations' }"
            class="inline-flex min-h-12 items-center justify-center rounded-full px-4 text-sm font-semibold text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {{ t('patient.pickupCode.myReservationsLink') }}
          </RouterLink>

          <Button
            v-if="isActive"
            type="button"
            variant="ghost"
            class="min-h-10 rounded-full px-4 text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
            @click="confirmCancelOpen = true"
          >
            {{ t('patient.reservations.cancelAction') }}
          </Button>
        </div>
      </template>
    </main>

    <AlertDialog v-model:open="confirmCancelOpen">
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
            @click="cancelMutation.mutate()"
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
  </div>
</template>
