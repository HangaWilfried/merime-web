<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, ChevronRight, Minus, Package, Plus, Search } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { PharmacyInventoryItemDto } from '@/shared/api/generated/types.gen'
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
  StatusToast,
} from '@/shared/ui'
import {
  adjustPharmacyStock,
  listPharmacyInventory,
  PharmacyError,
} from '../services/pharmacy-api'

type FilterKey = 'ALL' | 'AVAILABLE' | 'LOW' | 'OUT'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const searchQuery = ref('')
const activeFilter = ref<FilterKey>('ALL')

const editingItem = ref<PharmacyInventoryItemDto | null>(null)
const draftQuantityOnHand = ref(0)
const sheetError = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const stockQuery = useQuery({
  queryKey: computed(() => ['pharmacy-inventory', pharmacyId.value]),
  queryFn: async () => {
    try {
      return await listPharmacyInventory(pharmacyId.value)
    } catch (error) {
      if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => pharmacyId.value.length > 0),
})

const adjustMutation = useMutation({
  mutationFn: async () => {
    if (!editingItem.value) return
    return adjustPharmacyStock(pharmacyId.value, editingItem.value.id, {
      quantityOnHand: draftQuantityOnHand.value,
    })
  },
  onSuccess: async () => {
    editingItem.value = null
    sheetError.value = null
    toastMessage.value = t('pharmacy.stock.toasts.updated')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
    ])
  },
  onError: (error) => {
    if (error instanceof PharmacyError && error.reason === 'stock-below-reserved') {
      sheetError.value = t('pharmacy.stock.errors.belowReserved', {
        reserved: editingItem.value?.quantityReserved ?? 0,
      })
      return
    }
    sheetError.value = t('pharmacy.stock.errors.updateFailed')
  },
})

const filteredItems = computed(() => {
  const items = stockQuery.data.value?.items ?? []
  const normalized = searchQuery.value.trim().toLowerCase()

  return items.filter((item) => {
    if (activeFilter.value !== 'ALL' && item.stockStatus !== activeFilter.value) {
      return false
    }
    if (!normalized) return true
    return (
      item.brandName.toLowerCase().includes(normalized) ||
      item.dci.toLowerCase().includes(normalized) ||
      (item.internalRef?.toLowerCase().includes(normalized) ?? false)
    )
  })
})

const filterOptions = computed<Array<{ key: FilterKey; label: string }>>(() => [
  { key: 'ALL', label: t('pharmacy.catalog.filters.all') },
  { key: 'AVAILABLE', label: t('pharmacy.catalog.filters.available') },
  { key: 'LOW', label: t('pharmacy.catalog.filters.low') },
  { key: 'OUT', label: t('pharmacy.catalog.filters.out') },
])

const draftAvailable = computed(() => {
  if (!editingItem.value) return 0
  return Math.max(0, draftQuantityOnHand.value - editingItem.value.quantityReserved)
})

function openAdjustSheet(item: PharmacyInventoryItemDto) {
  editingItem.value = item
  draftQuantityOnHand.value = item.quantityOnHand
  sheetError.value = null
}

function stepQuantity(delta: number) {
  if (!editingItem.value) return
  const minAllowed = editingItem.value.quantityReserved
  draftQuantityOnHand.value = Math.max(minAllowed, draftQuantityOnHand.value + delta)
  sheetError.value = null
}

function stockBadgeVariant(status: PharmacyInventoryItemDto['stockStatus']) {
  if (status === 'AVAILABLE') return 'success'
  if (status === 'LOW') return 'warning'
  return 'destructive'
}

function stockStatusText(item: PharmacyInventoryItemDto) {
  const statusLabel =
    item.stockStatus === 'AVAILABLE'
      ? t('pharmacy.catalog.stockStatus.available')
      : item.stockStatus === 'LOW'
        ? t('pharmacy.catalog.stockStatus.low')
        : t('pharmacy.catalog.stockStatus.out')
  return t('pharmacy.stock.statusWithCount', {
    status: statusLabel,
    count: item.quantityAvailable,
  })
}

const errorCode = computed(() => {
  const err = stockQuery.error.value
  return err instanceof PharmacyError ? err.reason : null
})
</script>

<template>
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('pharmacy.stock.backToWorkspace')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ t('pharmacy.stock.title') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 pb-24 space-y-4">
      <div v-if="stockQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.stock.loading') }}
      </div>

      <Card v-else-if="stockQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">
          {{
            errorCode === 'forbidden'
              ? t('pharmacy.stock.forbiddenError')
              : t('pharmacy.stock.unavailableError')
          }}
        </p>
        <Button type="button" variant="outline" @click="stockQuery.refetch()">
          {{ t('pharmacy.stock.retry') }}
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
              :placeholder="t('pharmacy.stock.searchPlaceholder')"
              :aria-label="t('pharmacy.stock.searchPlaceholder')"
            />
          </div>

          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            <Button
              v-for="option in filterOptions"
              :key="option.key"
              type="button"
              size="sm"
              :variant="activeFilter === option.key ? 'default' : 'outline'"
              class="shrink-0 rounded-full"
              @click="activeFilter = option.key"
            >
              {{ option.label }}
            </Button>
          </div>
        </div>

        <Card v-if="filteredItems.length === 0" class="p-8 text-center space-y-2">
          <Package class="size-8 mx-auto text-muted-foreground" aria-hidden="true" />
          <p class="font-medium text-foreground">{{ t('pharmacy.stock.emptyTitle') }}</p>
          <p class="text-sm text-muted-foreground">{{ t('pharmacy.stock.emptyDescription') }}</p>
        </Card>

        <Card v-else class="overflow-hidden divide-y divide-border">
          <div
            v-for="item in filteredItems"
            :key="item.id"
            class="p-4 flex items-center justify-between gap-3"
          >
            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-semibold text-sm text-foreground truncate">
                  {{ item.brandName }}
                </h2>
                <Badge :variant="stockBadgeVariant(item.stockStatus)">
                  {{ stockStatusText(item) }}
                </Badge>
              </div>
              <p class="text-xs text-muted-foreground truncate">
                {{ item.packaging }}
              </p>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  {{ t('pharmacy.catalog.quantities.onHand') }}:
                  <strong class="text-foreground tabular-nums">{{ item.quantityOnHand }}</strong>
                </span>
                <span>
                  {{ t('pharmacy.catalog.quantities.reserved') }}:
                  <strong class="text-foreground tabular-nums">{{ item.quantityReserved }}</strong>
                </span>
                <span>
                  {{ t('pharmacy.catalog.quantities.available') }}:
                  <strong class="text-primary tabular-nums">{{ item.quantityAvailable }}</strong>
                </span>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              class="shrink-0"
              @click="openAdjustSheet(item)"
            >
              <span>{{ t('pharmacy.stock.adjustButton') }}</span>
              <ChevronRight class="size-4 ml-1" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      </template>
    </main>

    <RouterLink
      :to="pharmacyId ? { name: 'pharmacy-catalog-add', params: { pharmacyId } } : { name: 'profile' }"
      :aria-label="t('pharmacy.stock.addFabLabel')"
      class="fixed bottom-6 right-6 z-20 inline-flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-colors"
    >
      <Plus class="size-6" aria-hidden="true" />
    </RouterLink>

    <AlertDialog
      :open="editingItem !== null"
      @update:open="(open) => { if (!open) editingItem = null }"
    >
      <AlertDialogContent v-if="editingItem">
        <AlertDialogHeader>
          <AlertDialogTitle>{{ t('pharmacy.stock.sheet.title') }}</AlertDialogTitle>
        </AlertDialogHeader>

        <div class="space-y-4 py-1">
          <div>
            <p class="font-semibold text-foreground">{{ editingItem.brandName }}</p>
            <p class="text-xs text-muted-foreground">{{ editingItem.packaging }}</p>
          </div>

          <div class="grid grid-cols-3 gap-2 rounded-lg bg-secondary/50 px-3 py-2.5 text-xs">
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.stock.sheet.physicalLabel') }}
              </span>
              <span class="font-semibold text-foreground tabular-nums">
                {{ draftQuantityOnHand }}
              </span>
            </div>
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.stock.sheet.reservedLabel') }}
              </span>
              <span class="font-semibold text-foreground tabular-nums">
                {{ editingItem.quantityReserved }}
              </span>
            </div>
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.stock.sheet.availableLabel') }}
              </span>
              <span class="font-semibold text-primary tabular-nums">
                {{ draftAvailable }}
              </span>
            </div>
          </div>

          <div class="flex items-center justify-center gap-4 py-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              class="size-11 rounded-full"
              :disabled="draftQuantityOnHand <= editingItem.quantityReserved"
              :aria-label="t('pharmacy.stock.sheet.decrement')"
              @click="stepQuantity(-1)"
            >
              <Minus class="size-5" aria-hidden="true" />
            </Button>

            <span class="min-w-16 text-center text-2xl font-bold text-foreground tabular-nums">
              {{ draftQuantityOnHand }}
            </span>

            <Button
              type="button"
              size="icon"
              variant="outline"
              class="size-11 rounded-full"
              :aria-label="t('pharmacy.stock.sheet.increment')"
              @click="stepQuantity(1)"
            >
              <Plus class="size-5" aria-hidden="true" />
            </Button>
          </div>

          <p
            v-if="editingItem.quantityReserved > 0"
            class="text-xs text-center text-muted-foreground"
          >
            {{
              t('pharmacy.stock.sheet.minAllowedHint', {
                min: editingItem.quantityReserved,
              })
            }}
          </p>

          <p v-if="sheetError" class="text-sm text-center text-destructive">
            {{ sheetError }}
          </p>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel :disabled="adjustMutation.isPending.value">
            {{ t('pharmacy.stock.sheet.cancel') }}
          </AlertDialogCancel>
          <AlertDialogAction
            :disabled="adjustMutation.isPending.value"
            @click.prevent="adjustMutation.mutate()"
          >
            {{
              adjustMutation.isPending.value
                ? t('pharmacy.stock.sheet.saving')
                : t('pharmacy.stock.sheet.save')
            }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
