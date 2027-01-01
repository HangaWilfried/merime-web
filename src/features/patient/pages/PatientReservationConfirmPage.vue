<script setup lang="ts">
import { ArrowLeft, Loader2, Minus, Plus } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, setPostAuthRedirect } from '@/features/auth'
import { Button, Card } from '@/shared/ui'
import {
  createPatientReservation,
  getPublicPharmacyDetail,
  PatientError,
} from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const inventoryItemId = computed(() => String(route.params.inventoryItemId ?? ''))

const quantity = ref(1)
const errorState = ref<'stock' | 'generic' | null>(null)

const sessionQuery = useQuery({
  queryKey: ['auth-session'],
  queryFn: getSession,
  retry: false,
})

const pharmacyQuery = useQuery({
  queryKey: computed(() => ['patient-pharmacy-detail', pharmacyId.value]),
  queryFn: () => getPublicPharmacyDetail(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
})

const selectedOffer = computed(() =>
  pharmacyQuery.data.value?.products.find(
    (item) => item.inventoryItemId === inventoryItemId.value,
  ),
)

const isAuthenticated = computed(() => Boolean(sessionQuery.data.value))

const totalFcfa = computed(() => {
  if (!selectedOffer.value) return 0
  return selectedOffer.value.priceFcfa * quantity.value
})

const reserveMutation = useMutation({
  mutationFn: async () =>
    createPatientReservation({
      pharmacyId: pharmacyId.value,
      inventoryItemId: inventoryItemId.value,
      quantity: quantity.value,
    }),
  onSuccess: async (created) => {
    errorState.value = null
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['patient-reservations'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-medicines'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-pharmacy-detail', pharmacyId.value] }),
    ])
    await router.replace({
      name: 'patient-pickup-code',
      params: { reservationId: created.id },
    })
  },
  onError: (error) => {
    if (error instanceof PatientError) {
      if (error.reason === 'unauthenticated') {
        setPostAuthRedirect(route.fullPath)
        void router.push({ name: 'login' })
        return
      }
      if (error.reason === 'conflict') {
        errorState.value = 'stock'
        return
      }
    }
    errorState.value = 'generic'
  },
})

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function goToLogin() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'login' })
}

function goToRegister() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'register' })
}
</script>

<template>
  <div class="relative mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl">
    <!-- Arrière-plan Fiche Pharmacie -->
    <header class="sticky top-0 z-20 flex items-center gap-2 bg-background px-4 py-2">
      <RouterLink
        :to="pharmacyId ? { name: 'patient-pharmacy', params: { pharmacyId } } : { name: 'patient-home' }"
        :aria-label="t('patient.reserve.backToPharmacy')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-xl font-semibold text-foreground">
        {{ pharmacyQuery.data.value?.name ?? t('patient.reserve.title') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col justify-end px-4 pb-6 pt-4">
      <div v-if="pharmacyQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.pharmacyDetail.loading') }}
      </div>

      <Card
        v-else-if="!selectedOffer || !pharmacyQuery.data.value"
        class="rounded-2xl border border-border bg-card p-6 text-center text-sm text-destructive shadow-none"
      >
        {{ t('patient.pharmacyDetail.notFound') }}
      </Card>

      <!-- Sheet Connexion requise -->
      <section
        v-else-if="!isAuthenticated && !sessionQuery.isPending.value"
        class="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm"
      >
        <div class="flex flex-col gap-2">
          <h2 class="text-xl font-semibold text-foreground">
            {{ t('patient.reserve.loginRequiredTitle') }}
          </h2>
          <p class="text-sm text-muted-foreground">
            {{ t('patient.reserve.loginRequiredDescription') }}
          </p>
        </div>

        <div class="flex flex-col gap-2">
          <Button type="button" class="min-h-12 w-full rounded-full text-sm font-semibold" @click="goToLogin">
            {{ t('patient.reserve.loginButton') }}
          </Button>
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 w-full rounded-full text-sm font-semibold text-primary hover:bg-primary-container"
            @click="goToRegister"
          >
            {{ t('patient.reserve.registerButton') }}
          </Button>
        </div>
      </section>

      <!-- Sheet Confirmer la réservation (Stitch) -->
      <section
        v-else
        class="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm"
      >
        <div v-if="errorState === 'stock'" class="flex flex-col gap-5">
          <h2 class="text-xl font-semibold text-foreground">
            {{ t('patient.reserve.insufficientStock') }}
          </h2>
          <RouterLink
            :to="{ name: 'patient-home' }"
            class="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
          >
            {{ t('patient.reserve.otherPharmacies') }}
          </RouterLink>
        </div>

        <template v-else>
          <h2 class="text-xl font-semibold text-foreground">
            {{ t('patient.reserve.title') }}
          </h2>

          <div class="flex flex-col gap-2 rounded-2xl bg-secondary p-4">
            <p class="text-sm text-foreground tabular-nums">
              {{ selectedOffer.brandName }} · ×{{ quantity }}
            </p>
            <p class="text-sm font-semibold text-foreground tabular-nums">
              {{ t('patient.reserve.dueAtCounterSummary', { amount: formatPrice(totalFcfa) }) }}
            </p>
          </div>

          <div class="flex items-center justify-between gap-3">
            <span class="text-sm font-semibold text-foreground">
              {{ t('patient.reserve.quantityLabel') }}
            </span>
            <div class="inline-flex items-center gap-1 rounded-full bg-secondary p-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                :disabled="quantity <= 1"
                :aria-label="t('patient.pharmacyDetail.decreaseQuantity')"
                class="min-h-10 min-w-10 rounded-full bg-card text-foreground hover:bg-primary-container"
                @click="quantity = Math.max(1, quantity - 1)"
              >
                <Minus class="size-4" aria-hidden="true" />
              </Button>
              <span class="w-8 text-center text-sm font-semibold tabular-nums">{{ quantity }}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                :disabled="quantity >= selectedOffer.quantityAvailable"
                :aria-label="t('patient.pharmacyDetail.increaseQuantity')"
                class="min-h-10 min-w-10 rounded-full bg-card text-foreground hover:bg-primary-container"
                @click="quantity = Math.min(selectedOffer.quantityAvailable, quantity + 1)"
              >
                <Plus class="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <p v-if="errorState === 'generic'" class="text-sm text-destructive" role="alert">
            {{ t('patient.reserve.unavailableError') }}
          </p>

          <div class="grid grid-cols-2 gap-3">
            <RouterLink
              :to="pharmacyId ? { name: 'patient-pharmacy', params: { pharmacyId } } : { name: 'patient-home' }"
              class="inline-flex min-h-12 items-center justify-center rounded-full bg-secondary px-4 text-sm font-semibold text-primary hover:bg-primary-container"
            >
              {{ t('patient.reserve.cancelButton') }}
            </RouterLink>
            <Button
              type="button"
              class="min-h-12 gap-2 rounded-full text-sm font-semibold"
              :disabled="reserveMutation.isPending.value"
              @click="reserveMutation.mutate()"
            >
              <Loader2
                v-if="reserveMutation.isPending.value"
                class="size-4 animate-spin"
                aria-hidden="true"
              />
              <span>{{ t('patient.reserve.confirmButton') }}</span>
            </Button>
          </div>
        </template>
      </section>
    </main>
  </div>
</template>
