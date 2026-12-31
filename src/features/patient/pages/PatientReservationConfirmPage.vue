<script setup lang="ts">
import { AlertTriangle, ArrowLeft, Clock, Minus, Plus } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, setPostAuthRedirect } from '@/features/auth'
import { Badge, Button, Card, Input, Label } from '@/shared/ui'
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
const notes = ref('')
const submitError = ref<string | null>(null)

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
      notes: notes.value.trim() || undefined,
    }),
  onSuccess: async (created) => {
    submitError.value = null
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
        submitError.value = t('patient.reserve.insufficientStock')
        return
      }
    }
    submitError.value = t('patient.reserve.unavailableError')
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
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="pharmacyId ? { name: 'patient-pharmacy', params: { pharmacyId } } : { name: 'patient-home' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('patient.reserve.backToPharmacy')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ t('patient.reserve.title') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-4">
      <div v-if="pharmacyQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.pharmacyDetail.loading') }}
      </div>

      <Card v-else-if="!selectedOffer || !pharmacyQuery.data.value" class="p-6 text-center text-sm text-destructive">
        {{ t('patient.pharmacyDetail.notFound') }}
      </Card>

      <template v-else>
        <Card class="p-4 space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <h2 class="font-semibold text-base text-foreground">
                {{ selectedOffer.brandName }}
              </h2>
              <p class="text-xs text-muted-foreground">
                {{ selectedOffer.dci }} · {{ selectedOffer.packaging }}
              </p>
              <p class="text-xs text-muted-foreground">
                {{ pharmacyQuery.data.value.name }} · {{ pharmacyQuery.data.value.neighborhood }}
              </p>
            </div>
            <Badge variant="secondary" class="shrink-0">
              {{ t('patient.reserve.counterPaymentBadge') }}
            </Badge>
          </div>

          <p class="text-xs text-muted-foreground">
            {{ t('patient.reserve.counterPaymentHint') }}
          </p>

          <p class="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Clock class="size-3.5 shrink-0" aria-hidden="true" />
            <span>{{ t('patient.reserve.validityHint') }}</span>
          </p>
        </Card>

        <Card
          v-if="selectedOffer.requiresPrescription"
          class="p-4 border-warning/40 bg-warning/10 flex items-start gap-2.5 text-xs text-foreground"
        >
          <AlertTriangle class="size-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
          <span>{{ t('patient.reserve.prescriptionWarning') }}</span>
        </Card>

        <Card v-if="!isAuthenticated && !sessionQuery.isPending.value" class="p-5 space-y-4">
          <div class="space-y-1">
            <h2 class="font-semibold text-base text-foreground">
              {{ t('patient.reserve.loginRequiredTitle') }}
            </h2>
            <p class="text-sm text-muted-foreground">
              {{ t('patient.reserve.loginRequiredDescription') }}
            </p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" @click="goToRegister">
              {{ t('patient.reserve.registerButton') }}
            </Button>
            <Button type="button" @click="goToLogin">
              {{ t('patient.reserve.loginButton') }}
            </Button>
          </div>
        </Card>

        <Card v-else class="p-4 space-y-4">
          <div class="flex items-center justify-between gap-4">
            <Label>{{ t('patient.reserve.quantityLabel') }}</Label>
            <div class="flex items-center gap-3">
              <Button
                type="button"
                size="icon"
                variant="outline"
                class="size-9 rounded-full"
                :disabled="quantity <= 1"
                @click="quantity = Math.max(1, quantity - 1)"
              >
                <Minus class="size-4" aria-hidden="true" />
              </Button>
              <span class="min-w-6 text-center font-bold tabular-nums">{{ quantity }}</span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                class="size-9 rounded-full"
                :disabled="quantity >= selectedOffer.quantityAvailable"
                @click="quantity = Math.min(selectedOffer.quantityAvailable, quantity + 1)"
              >
                <Plus class="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label for="reserve-notes">{{ t('patient.reserve.notesLabel') }}</Label>
            <Input
              id="reserve-notes"
              v-model="notes"
              type="text"
              :placeholder="t('patient.reserve.notesPlaceholder')"
            />
          </div>

          <div class="pt-3 border-t border-border space-y-1.5 text-sm">
            <div class="flex items-center justify-between">
              <span class="text-muted-foreground">{{ t('patient.reserve.unitPriceLabel') }}</span>
              <span class="tabular-nums">{{ formatPrice(selectedOffer.priceFcfa) }}</span>
            </div>
            <div class="flex items-center justify-between font-bold text-foreground">
              <span>{{ t('patient.reserve.totalLabel') }}</span>
              <span class="text-primary tabular-nums">{{ formatPrice(totalFcfa) }}</span>
            </div>
          </div>

          <p v-if="submitError" class="text-sm text-destructive">
            {{ submitError }}
          </p>
        </Card>
      </template>
    </main>

    <footer v-if="selectedOffer && isAuthenticated" class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <Button
          type="button"
          class="w-full h-11 rounded-xl"
          :disabled="reserveMutation.isPending.value"
          @click="reserveMutation.mutate()"
        >
          {{
            reserveMutation.isPending.value
              ? t('patient.reserve.confirming')
              : t('patient.reserve.confirmButton')
          }}
        </Button>
      </div>
    </footer>
  </div>
</template>
