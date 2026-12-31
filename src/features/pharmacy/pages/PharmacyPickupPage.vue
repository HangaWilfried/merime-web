<script setup lang="ts">
import { ArrowLeft, QrCode, Search } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { PharmacyReservationItemDto } from '@/shared/api/generated/types.gen'
import { Badge, Button, Card, Input, Label, StatusToast } from '@/shared/ui'
import {
  completePharmacyPickup,
  lookupPharmacyReservationByCode,
  PharmacyError,
} from '../services/pharmacy-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const initialCode = typeof route.query.code === 'string' ? route.query.code : ''
const codeInput = ref(initialCode)
const activeLookupCode = ref(initialCode.trim())
const actionError = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const lookupQuery = useQuery({
  queryKey: computed(() => ['pharmacy-pickup-lookup', pharmacyId.value, activeLookupCode.value]),
  queryFn: async () => {
    try {
      return await lookupPharmacyReservationByCode(pharmacyId.value, activeLookupCode.value)
    } catch (error) {
      if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => pharmacyId.value.length > 0 && activeLookupCode.value.length > 0),
  retry: false,
})

const dispenseMutation = useMutation({
  mutationFn: async (pickupCode: string) =>
    completePharmacyPickup(pharmacyId.value, { pickupCode }),
  onSuccess: async () => {
    actionError.value = null
    toastMessage.value = t('pharmacy.pickup.toasts.dispensed')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pharmacy-pickup-lookup', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-reservations', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
    ])
  },
  onError: (error) => {
    if (error instanceof PharmacyError) {
      if (error.reason === 'reservation-expired') {
        actionError.value = t('pharmacy.pickup.errors.expired')
        return
      }
      if (error.reason === 'conflict') {
        actionError.value = t('pharmacy.pickup.errors.alreadyCompleted')
        return
      }
      if (error.reason === 'not-found') {
        actionError.value = t('pharmacy.pickup.notFound')
        return
      }
    }
    actionError.value = t('pharmacy.pickup.errors.failed')
  },
})

function triggerLookup() {
  actionError.value = null
  activeLookupCode.value = codeInput.value.trim()
}

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('pharmacy.reservations.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function statusBadgeVariant(status: PharmacyReservationItemDto['status']) {
  if (status === 'READY' || status === 'COMPLETED') return 'success'
  if (status === 'PENDING') return 'warning'
  return 'destructive'
}

function statusBadgeLabel(status: PharmacyReservationItemDto['status']) {
  if (status === 'PENDING') return t('pharmacy.reservations.status.pending')
  if (status === 'READY') return t('pharmacy.reservations.status.ready')
  if (status === 'COMPLETED') return t('pharmacy.pickup.completedBadge')
  if (status === 'EXPIRED') return t('pharmacy.reservations.status.expired')
  if (status === 'UNAVAILABLE') return t('pharmacy.reservations.status.unavailable')
  return t('pharmacy.reservations.status.cancelled')
}

const canConfirmHandover = computed(() => {
  const item = lookupQuery.data.value
  return item !== undefined && (item.status === 'READY' || item.status === 'PENDING')
})
</script>

<template>
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="pharmacyId ? { name: 'pharmacy-reservations', params: { pharmacyId } } : { name: 'profile' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('pharmacy.pickup.backToReservations')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ t('pharmacy.pickup.title') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-5">
      <section class="space-y-2">
        <Label for="pickup-code">{{ t('pharmacy.pickup.codeLabel') }}</Label>
        <div class="flex items-center gap-2">
          <div class="relative flex-1">
            <QrCode
              class="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              id="pickup-code"
              v-model="codeInput"
              type="text"
              inputmode="numeric"
              class="pl-9 font-mono text-base tracking-wider"
              :placeholder="t('pharmacy.pickup.codePlaceholder')"
              @keyup.enter="triggerLookup"
            />
          </div>
          <Button type="button" variant="outline" @click="triggerLookup">
            <Search class="size-4 mr-1.5" aria-hidden="true" />
            <span>{{ t('pharmacy.pickup.lookupButton') }}</span>
          </Button>
        </div>
      </section>

      <p v-if="!activeLookupCode" class="text-sm text-muted-foreground">
        {{ t('pharmacy.pickup.emptyPrompt') }}
      </p>

      <p v-else-if="lookupQuery.isPending.value" class="text-sm text-muted-foreground">
        {{ t('pharmacy.pickup.lookingUp') }}
      </p>

      <Card v-else-if="lookupQuery.isError.value" class="p-4 text-sm text-destructive">
        {{ t('pharmacy.pickup.notFound') }}
      </Card>

      <Card v-else-if="lookupQuery.data.value" class="p-4 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <h2 class="font-semibold text-base text-foreground">
              {{ lookupQuery.data.value.medicineName }}
            </h2>
            <p class="text-xs text-muted-foreground">
              {{ lookupQuery.data.value.packaging }} ·
              {{
                t('pharmacy.reservations.quantityLabel', {
                  count: lookupQuery.data.value.quantity,
                })
              }}
            </p>
          </div>
          <Badge :variant="statusBadgeVariant(lookupQuery.data.value.status)">
            {{ statusBadgeLabel(lookupQuery.data.value.status) }}
          </Badge>
        </div>

        <div class="pt-3 border-t border-border space-y-2 text-sm">
          <div class="flex items-center justify-between gap-4">
            <span class="text-muted-foreground">{{ t('pharmacy.pickup.patientLabel') }}</span>
            <span class="font-semibold text-foreground">{{ lookupQuery.data.value.patientName }}</span>
          </div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-muted-foreground">{{ t('pharmacy.pickup.codeValueLabel') }}</span>
            <span class="font-mono font-semibold text-foreground tabular-nums">
              {{ lookupQuery.data.value.pickupCode }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-muted-foreground">{{ t('pharmacy.pickup.amountDueLabel') }}</span>
            <span class="font-bold text-foreground tabular-nums">
              {{ formatPrice(lookupQuery.data.value.totalPriceFcfa) }}
            </span>
          </div>
        </div>

        <p v-if="actionError" class="text-sm text-destructive">
          {{ actionError }}
        </p>
      </Card>
    </main>

    <footer class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <Button
          type="button"
          class="w-full h-11 rounded-xl"
          :disabled="!canConfirmHandover || dispenseMutation.isPending.value"
          @click="lookupQuery.data.value && dispenseMutation.mutate(lookupQuery.data.value.pickupCode)"
        >
          {{
            dispenseMutation.isPending.value
              ? t('pharmacy.pickup.confirming')
              : t('pharmacy.pickup.confirmButton')
          }}
        </Button>
      </div>
    </footer>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
