<script setup lang="ts">
import {
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  Plus,
  QrCode,
  Search,
} from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { PharmacyReservationItemDto } from '@/shared/api/generated/types.gen'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Input,
  Label,
  StatusToast,
} from '@/shared/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  confirmPharmacyReservation,
  createCounterReservation,
  listPharmacyInventory,
  listPharmacyReservations,
  markPharmacyReservationUnavailable,
  PharmacyError,
} from '../services/pharmacy-api'

type FilterKey = 'ALL' | 'PENDING' | 'READY' | 'COMPLETED'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const searchQuery = ref('')
const activeFilter = ref<FilterKey>('ALL')
const actionError = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const counterModalOpen = ref(false)
const selectedInventoryItemId = ref('')
const patientName = ref('')
const patientPhone = ref('')
const quantity = ref('1')
const counterError = ref<string | null>(null)

const reservationsQuery = useQuery({
  queryKey: computed(() => ['pharmacy-reservations', pharmacyId.value]),
  queryFn: async () => {
    try {
      return await listPharmacyReservations(pharmacyId.value)
    } catch (error) {
      if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => pharmacyId.value.length > 0),
})

const inventoryQuery = useQuery({
  queryKey: computed(() => ['pharmacy-inventory', pharmacyId.value]),
  queryFn: async () => listPharmacyInventory(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0 && counterModalOpen.value),
})

const availableInventoryItems = computed(() =>
  (inventoryQuery.data.value?.items ?? []).filter((item) => item.quantityAvailable > 0),
)

const confirmMutation = useMutation({
  mutationFn: async (reservationId: string) =>
    confirmPharmacyReservation(pharmacyId.value, reservationId),
  onSuccess: async () => {
    actionError.value = null
    toastMessage.value = t('pharmacy.reservations.toasts.confirmed')
    await invalidateReservationQueries()
  },
  onError: (error) => {
    if (error instanceof PharmacyError && error.reason === 'reservation-expired') {
      actionError.value = t('pharmacy.reservations.errors.expired')
      void invalidateReservationQueries()
      return
    }
    actionError.value = t('pharmacy.reservations.errors.actionFailed')
  },
})

const unavailableMutation = useMutation({
  mutationFn: async (reservationId: string) =>
    markPharmacyReservationUnavailable(pharmacyId.value, reservationId),
  onSuccess: async () => {
    actionError.value = null
    toastMessage.value = t('pharmacy.reservations.toasts.unavailable')
    await invalidateReservationQueries()
  },
  onError: () => {
    actionError.value = t('pharmacy.reservations.errors.actionFailed')
  },
})

const createCounterMutation = useMutation({
  mutationFn: async () => {
    if (!selectedInventoryItemId.value) {
      throw new Error(t('pharmacy.reservations.errors.selectProduct'))
    }
    const trimmedPatient = patientName.value.trim()
    if (!trimmedPatient) {
      throw new Error(t('pharmacy.reservations.errors.enterPatientName'))
    }
    const parsedQty = Number.parseInt(quantity.value, 10)
    const safeQty = Number.isFinite(parsedQty) && parsedQty >= 1 ? parsedQty : 1

    return createCounterReservation(pharmacyId.value, {
      inventoryItemId: selectedInventoryItemId.value,
      patientName: trimmedPatient,
      patientPhone: patientPhone.value.trim() || undefined,
      quantity: safeQty,
    })
  },
  onSuccess: async (created) => {
    counterModalOpen.value = false
    counterError.value = null
    selectedInventoryItemId.value = ''
    patientName.value = ''
    patientPhone.value = ''
    quantity.value = '1'
    toastMessage.value = t('pharmacy.reservations.toasts.created', {
      code: created.pickupCode,
    })
    await invalidateReservationQueries()
  },
  onError: (error) => {
    if (error instanceof PharmacyError && error.reason === 'conflict') {
      counterError.value = t('pharmacy.reservations.errors.insufficientStock')
      return
    }
    counterError.value =
      error instanceof Error
        ? error.message
        : t('pharmacy.reservations.errors.actionFailed')
  },
})

async function invalidateReservationQueries() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['pharmacy-reservations', pharmacyId.value] }),
    queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
    queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
  ])
}

const filteredItems = computed(() => {
  const items = reservationsQuery.data.value?.items ?? []
  const normalized = searchQuery.value.trim().toLowerCase()

  return items.filter((item) => {
    if (activeFilter.value !== 'ALL' && item.status !== activeFilter.value) {
      return false
    }
    if (!normalized) return true
    return (
      item.patientName.toLowerCase().includes(normalized) ||
      item.pickupCode.toLowerCase().includes(normalized) ||
      item.medicineName.toLowerCase().includes(normalized)
    )
  })
})

const filterOptions = computed<Array<{ key: FilterKey; label: string }>>(() => {
  const data = reservationsQuery.data.value
  return [
    { key: 'ALL', label: t('pharmacy.reservations.filters.all', { count: data?.allCount ?? 0 }) },
    {
      key: 'PENDING',
      label: t('pharmacy.reservations.filters.pending', { count: data?.pendingCount ?? 0 }),
    },
    {
      key: 'READY',
      label: t('pharmacy.reservations.filters.ready', { count: data?.readyCount ?? 0 }),
    },
    {
      key: 'COMPLETED',
      label: t('pharmacy.reservations.filters.completed', { count: data?.completedCount ?? 0 }),
    },
  ]
})

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('pharmacy.reservations.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function statusBadgeVariant(status: PharmacyReservationItemDto['status']) {
  if (status === 'PENDING') return 'warning'
  if (status === 'READY') return 'success'
  if (status === 'UNAVAILABLE' || status === 'EXPIRED') return 'destructive'
  return 'secondary'
}

function statusBadgeLabel(status: PharmacyReservationItemDto['status']) {
  if (status === 'PENDING') return t('pharmacy.reservations.status.pending')
  if (status === 'READY') return t('pharmacy.reservations.status.ready')
  if (status === 'COMPLETED') return t('pharmacy.reservations.status.completed')
  if (status === 'UNAVAILABLE') return t('pharmacy.reservations.status.unavailable')
  if (status === 'EXPIRED') return t('pharmacy.reservations.status.expired')
  return t('pharmacy.reservations.status.cancelled')
}

const errorCode = computed(() => {
  const err = reservationsQuery.error.value
  return err instanceof PharmacyError ? err.reason : null
})
</script>

<template>
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <RouterLink
            :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
            class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
            :aria-label="t('pharmacy.reservations.backToWorkspace')"
          >
            <ArrowLeft class="size-5" aria-hidden="true" />
          </RouterLink>
          <h1 class="font-display text-lg font-bold text-foreground truncate">
            {{ t('pharmacy.reservations.title') }}
          </h1>
        </div>

        <RouterLink
          :to="pharmacyId ? { name: 'pharmacy-pickup', params: { pharmacyId } } : { name: 'profile' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-primary hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('pharmacy.reservations.validatePickupAria')"
        >
          <QrCode class="size-5" aria-hidden="true" />
        </RouterLink>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 pb-24 space-y-4">
      <div v-if="reservationsQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.reservations.loading') }}
      </div>

      <Card v-else-if="reservationsQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">
          {{
            errorCode === 'forbidden'
              ? t('pharmacy.reservations.forbiddenError')
              : t('pharmacy.reservations.unavailableError')
          }}
        </p>
        <Button type="button" variant="outline" @click="reservationsQuery.refetch()">
          {{ t('pharmacy.reservations.retry') }}
        </Button>
      </Card>

      <template v-else>
        <div class="space-y-3">
          <div class="relative">
            <Search
              class="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              v-model="searchQuery"
              type="search"
              class="pl-9"
              :placeholder="t('pharmacy.reservations.searchPlaceholder')"
              :aria-label="t('pharmacy.reservations.searchPlaceholder')"
            />
          </div>

          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            <Button
              v-for="option in filterOptions"
              :key="option.key"
              type="button"
              size="sm"
              :variant="activeFilter === option.key ? 'default' : 'outline'"
              class="shrink-0 rounded-full tabular-nums"
              @click="activeFilter = option.key"
            >
              {{ option.label }}
            </Button>
          </div>
        </div>

        <Card v-if="actionError" class="p-3 border-destructive/40 bg-destructive/5 text-sm text-destructive">
          {{ actionError }}
        </Card>

        <Card v-if="filteredItems.length === 0" class="p-8 text-center space-y-2">
          <ClipboardList class="size-8 mx-auto text-muted-foreground" aria-hidden="true" />
          <p class="font-medium text-foreground">{{ t('pharmacy.reservations.emptyTitle') }}</p>
          <p class="text-sm text-muted-foreground">{{ t('pharmacy.reservations.emptyDescription') }}</p>
        </Card>

        <ul v-else class="space-y-3">
          <li v-for="item in filteredItems" :key="item.id">
            <Card class="p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                  <h2 class="font-semibold text-sm text-foreground truncate">
                    {{ item.medicineName }}
                  </h2>
                  <p class="text-xs text-muted-foreground truncate tabular-nums">
                    {{ item.patientName }} ·
                    {{ t('pharmacy.reservations.quantityLabel', { count: item.quantity }) }}
                    <template v-if="item.status !== 'PENDING'">
                      · {{ t('pharmacy.reservations.codePrefix', { code: item.pickupCode }) }}
                    </template>
                  </p>
                </div>

                <div class="flex flex-col items-end gap-1 shrink-0">
                  <Badge :variant="statusBadgeVariant(item.status)">
                    {{ statusBadgeLabel(item.status) }}
                  </Badge>
                  <span class="text-xs font-semibold text-foreground tabular-nums">
                    {{ formatPrice(item.totalPriceFcfa) }}
                  </span>
                </div>
              </div>

              <div
                v-if="item.status === 'PENDING'"
                class="grid grid-cols-2 gap-2 pt-3 border-t border-border"
              >
                <Button
                  type="button"
                  variant="outline"
                  class="rounded-full"
                  :disabled="unavailableMutation.isPending.value || confirmMutation.isPending.value"
                  @click="unavailableMutation.mutate(item.id)"
                >
                  {{ t('pharmacy.reservations.actions.unavailable') }}
                </Button>
                <Button
                  type="button"
                  class="rounded-full"
                  :disabled="confirmMutation.isPending.value || unavailableMutation.isPending.value"
                  @click="confirmMutation.mutate(item.id)"
                >
                  {{ t('pharmacy.reservations.actions.confirm') }}
                </Button>
              </div>

              <RouterLink
                v-else-if="item.status === 'READY'"
                :to="
                  pharmacyId
                    ? {
                        name: 'pharmacy-pickup',
                        params: { pharmacyId },
                        query: { code: item.pickupCode },
                      }
                    : { name: 'profile' }
                "
                class="pt-3 border-t border-border flex items-center justify-between text-sm font-semibold text-primary hover:opacity-80"
              >
                <span>{{ t('pharmacy.reservations.actions.validatePickup') }}</span>
                <ChevronRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </Card>
          </li>
        </ul>
      </template>
    </main>

    <footer class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <Button
          type="button"
          class="w-full h-11 rounded-xl"
          @click="counterModalOpen = true"
        >
          <Plus class="size-4 mr-2" aria-hidden="true" />
          <span>{{ t('pharmacy.reservations.newCounterBtn') }}</span>
        </Button>
      </div>
    </footer>

    <AlertDialog
      :open="counterModalOpen"
      @update:open="(open) => { counterModalOpen = open }"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ t('pharmacy.reservations.counterModal.title') }}</AlertDialogTitle>
        </AlertDialogHeader>

        <div class="space-y-3 py-1">
          <div class="space-y-1.5">
            <Label>{{ t('pharmacy.reservations.counterModal.productLabel') }}</Label>
            <Select v-model="selectedInventoryItemId">
              <SelectTrigger>
                <SelectValue :placeholder="t('pharmacy.reservations.counterModal.productPlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="inv in availableInventoryItems"
                  :key="inv.id"
                  :value="inv.id"
                >
                  {{ inv.brandName }} ({{ inv.quantityAvailable }})
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="space-y-1.5">
            <Label for="counter-patient">{{ t('pharmacy.reservations.counterModal.patientNameLabel') }}</Label>
            <Input
              id="counter-patient"
              v-model="patientName"
              type="text"
              :placeholder="t('pharmacy.reservations.counterModal.patientNamePlaceholder')"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="counter-phone">{{ t('pharmacy.reservations.counterModal.patientPhoneLabel') }}</Label>
              <Input
                id="counter-phone"
                v-model="patientPhone"
                type="tel"
                :placeholder="t('pharmacy.reservations.counterModal.patientPhonePlaceholder')"
              />
            </div>
            <div class="space-y-1.5">
              <Label for="counter-qty">{{ t('pharmacy.reservations.counterModal.quantityLabel') }}</Label>
              <Input id="counter-qty" v-model="quantity" type="number" min="1" max="50" />
            </div>
          </div>

          <p v-if="counterError" class="text-sm text-destructive">
            {{ counterError }}
          </p>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel :disabled="createCounterMutation.isPending.value">
            {{ t('pharmacy.reservations.counterModal.cancel') }}
          </AlertDialogCancel>
          <AlertDialogAction
            :disabled="createCounterMutation.isPending.value"
            @click.prevent="createCounterMutation.mutate()"
          >
            {{
              createCounterMutation.isPending.value
                ? t('pharmacy.reservations.counterModal.submitting')
                : t('pharmacy.reservations.counterModal.submit')
            }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
