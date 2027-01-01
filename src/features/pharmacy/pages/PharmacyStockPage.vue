<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { PharmacyInventoryItemDto } from '@/shared/api/generated/types.gen'
import { Button, Card, Input, StatusToast } from '@/shared/ui'
import {
  adjustPharmacyStock,
  listPharmacyInventory,
  PharmacyError,
} from '../services/pharmacy-api'

type FilterKey = 'ALL' | 'AVAILABLE' | 'LOW' | 'OUT'
type SortKey = 'name' | 'stock-asc' | 'price'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const searchQuery = ref('')
const activeFilter = ref<FilterKey>('ALL')
const activeSort = ref<SortKey>('name')

const isFiltersOpen = ref(false)
const draftFilter = ref<FilterKey>('ALL')
const draftSort = ref<SortKey>('name')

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

const allItems = computed(() => stockQuery.data.value?.items ?? [])

const statusCounts = computed(() => {
  const items = allItems.value
  return {
    ALL: items.length,
    AVAILABLE: items.filter((item) => item.stockStatus === 'AVAILABLE').length,
    LOW: items.filter((item) => item.stockStatus === 'LOW').length,
    OUT: items.filter((item) => item.stockStatus === 'OUT').length,
  }
})

const activeFiltersCount = computed(() => (activeFilter.value !== 'ALL' ? 1 : 0))

const filteredItems = computed(() => {
  const normalized = searchQuery.value.trim().toLowerCase()
  const filtered = allItems.value.filter((item) => {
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

  return [...filtered].sort((a, b) => {
    if (activeSort.value === 'stock-asc') {
      return a.quantityAvailable - b.quantityAvailable
    }
    if (activeSort.value === 'price') {
      return a.priceFcfa - b.priceFcfa
    }
    return a.brandName.localeCompare(b.brandName)
  })
})

function openFiltersSheet() {
  draftFilter.value = activeFilter.value
  draftSort.value = activeSort.value
  isFiltersOpen.value = true
}

function closeFiltersSheet() {
  isFiltersOpen.value = false
}

function resetDraftFilters() {
  draftFilter.value = 'ALL'
  draftSort.value = 'name'
}

function applyFilters() {
  activeFilter.value = draftFilter.value
  activeSort.value = draftSort.value
  isFiltersOpen.value = false
}

function openAdjustSheet(item: PharmacyInventoryItemDto) {
  editingItem.value = item
  draftQuantityOnHand.value = item.quantityOnHand
  sheetError.value = null
}

function closeAdjustSheet() {
  editingItem.value = null
  sheetError.value = null
}

function stepQuantity(delta: number) {
  if (!editingItem.value) return
  const minAllowed = editingItem.value.quantityReserved
  draftQuantityOnHand.value = Math.max(minAllowed, draftQuantityOnHand.value + delta)
  sheetError.value = null
}

function stockPillClasses(status: PharmacyInventoryItemDto['stockStatus']): string {
  if (status === 'AVAILABLE') {
    return 'bg-success-container text-success'
  }
  if (status === 'LOW') {
    return 'bg-warning-container text-on-warning-container'
  }
  return 'bg-destructive/15 text-destructive'
}

function stockStatusText(item: PharmacyInventoryItemDto): string {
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
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl">
    <!-- Top App Bar Stitch -->
    <header class="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/95 px-4 py-3">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.stock.backToWorkspace')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-base font-semibold text-foreground">
        {{ t('pharmacy.stock.title') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col gap-3 px-4 py-4">
      <div v-if="stockQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.stock.loading') }}
      </div>

      <Card
        v-else-if="stockQuery.isError.value"
        class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <p class="text-sm text-destructive">
          {{
            errorCode === 'forbidden'
              ? t('pharmacy.stock.forbiddenError')
              : t('pharmacy.stock.unavailableError')
          }}
        </p>
        <Button type="button" variant="outline" class="min-h-12 rounded-full px-6" @click="stockQuery.refetch()">
          {{ t('pharmacy.stock.retry') }}
        </Button>
      </Card>

      <template v-else>
        <!-- Recherche pilule avec icône filtre intégrée (Stitch Gestion du stock) -->
        <form
          role="search"
          class="flex min-h-[56px] w-full items-center rounded-full border border-border bg-card pl-4 pr-1 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          @submit.prevent
        >
          <Search class="mr-2 size-5 shrink-0 text-primary" aria-hidden="true" />
          <Input
            id="stock-search"
            v-model="searchQuery"
            type="search"
            class="h-auto w-full min-w-0 border-0 bg-transparent p-0 pr-2 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
            :placeholder="t('pharmacy.stock.searchPlaceholder')"
            :aria-label="t('pharmacy.stock.searchPlaceholder')"
          />
          <span class="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden="true" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="t('pharmacy.stock.openFiltersLabel')"
            :aria-expanded="isFiltersOpen"
            aria-haspopup="dialog"
            :class="[
              'relative min-h-12 min-w-12 shrink-0 rounded-full hover:bg-secondary',
              activeFiltersCount > 0 ? 'bg-primary-container text-on-primary-container' : 'text-primary',
            ]"
            @click="openFiltersSheet"
          >
            <SlidersHorizontal class="size-5" aria-hidden="true" />
            <span
              v-if="activeFiltersCount > 0"
              class="absolute right-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground tabular-nums"
            >
              {{ activeFiltersCount }}
            </span>
          </Button>
        </form>

        <!-- État vide -->
        <Card
          v-if="filteredItems.length === 0"
          class="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-8 text-center shadow-none"
        >
          <Package class="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p class="font-semibold text-foreground">{{ t('pharmacy.stock.emptyTitle') }}</p>
          <p class="text-sm text-muted-foreground">{{ t('pharmacy.stock.emptyDescription') }}</p>
        </Card>

        <!-- Liste des stocks (uniquement quantités et états, Stitch) -->
        <section v-else :aria-label="t('pharmacy.stock.title')" class="flex flex-col gap-2.5">
          <Button
            v-for="item in filteredItems"
            :key="item.id"
            type="button"
            variant="outline"
            class="h-auto w-full items-center justify-between gap-2 whitespace-normal rounded-2xl border-border bg-card p-4 text-left hover:border-primary hover:bg-card"
            @click="openAdjustSheet(item)"
          >
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <span class="break-words text-sm font-semibold text-foreground">
                {{ item.brandName }}
              </span>
              <span class="break-words text-xs font-normal text-muted-foreground">
                {{ item.packaging }}
              </span>
              <span
                :class="[
                  'mt-0.5 inline-flex self-start items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                  stockPillClasses(item.stockStatus),
                ]"
              >
                {{ stockStatusText(item) }}
              </span>
            </div>

            <span class="inline-flex shrink-0 items-center gap-0.5 text-primary">
              <span class="text-xs font-semibold">{{ t('pharmacy.stock.adjustButton') }}</span>
              <ChevronRight class="size-4" aria-hidden="true" />
            </span>
          </Button>
        </section>
      </template>
    </main>

    <!-- FAB M3 en bas à droite (rounded-2xl, Stitch) -->
    <div class="pointer-events-none sticky bottom-0 z-20 flex w-full justify-end px-4 pb-4">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-catalog-add', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.stock.addFabLabel')"
        class="pointer-events-auto inline-flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Plus class="size-6" aria-hidden="true" />
      </RouterLink>
    </div>

    <!-- Bottom Sheet : Filtres du catalogue (Stitch) -->
    <div
      v-if="isFiltersOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="closeFiltersSheet"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-filters-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-2 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div class="flex items-center justify-between gap-3">
          <h2 id="stock-filters-title" class="text-xl font-semibold text-foreground">
            {{ t('pharmacy.stock.filtersTitle') }}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="t('pharmacy.stock.closeFiltersLabel')"
            class="min-h-12 min-w-12 rounded-full text-muted-foreground hover:bg-secondary"
            @click="closeFiltersSheet"
          >
            <X class="size-6" aria-hidden="true" />
          </Button>
        </div>

        <div class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold text-muted-foreground">
            {{ t('pharmacy.stock.stockStateGroup') }}
          </h3>
          <div class="flex flex-wrap gap-2" role="group" :aria-label="t('pharmacy.stock.stockStateGroup')">
            <Button
              v-for="option in [
                { key: 'ALL' as const, label: t('pharmacy.stock.filterAllCount', { count: statusCounts.ALL }) },
                { key: 'AVAILABLE' as const, label: t('pharmacy.stock.filterAvailableCount', { count: statusCounts.AVAILABLE }) },
                { key: 'LOW' as const, label: t('pharmacy.stock.filterLowCount', { count: statusCounts.LOW }) },
                { key: 'OUT' as const, label: t('pharmacy.stock.filterOutCount', { count: statusCounts.OUT }) },
              ]"
              :key="option.key"
              type="button"
              variant="outline"
              :aria-pressed="draftFilter === option.key"
              :class="[
                'min-h-12 gap-1.5 rounded-full px-4 text-xs font-semibold tabular-nums',
                draftFilter === option.key
                  ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                  : 'border-border bg-card text-foreground hover:bg-secondary',
              ]"
              @click="draftFilter = option.key"
            >
              <Check v-if="draftFilter === option.key" class="size-4 text-primary" aria-hidden="true" />
              <span>{{ option.label }}</span>
            </Button>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold text-muted-foreground">
            {{ t('pharmacy.stock.sortGroup') }}
          </h3>
          <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t('pharmacy.stock.sortGroup')">
            <Button
              v-for="sortOpt in [
                { key: 'name' as const, label: t('pharmacy.stock.sortName') },
                { key: 'stock-asc' as const, label: t('pharmacy.stock.sortStockAsc') },
                { key: 'price' as const, label: t('pharmacy.stock.sortPrice') },
              ]"
              :key="sortOpt.key"
              type="button"
              role="radio"
              variant="outline"
              :aria-checked="draftSort === sortOpt.key"
              :class="[
                'min-h-12 rounded-full px-4 text-xs font-semibold',
                draftSort === sortOpt.key
                  ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                  : 'border-border bg-card text-foreground hover:bg-secondary',
              ]"
              @click="draftSort = sortOpt.key"
            >
              {{ sortOpt.label }}
            </Button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 border-t border-border pt-3">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold text-foreground hover:bg-primary-container"
            @click="resetDraftFilters"
          >
            {{ t('pharmacy.stock.resetFilters') }}
          </Button>
          <Button
            type="button"
            class="min-h-12 rounded-full text-sm font-semibold"
            @click="applyFilters"
          >
            {{ t('pharmacy.stock.applyFilters') }}
          </Button>
        </div>
      </section>
    </div>

    <!-- Bottom Sheet : Modifier le stock (Stitch rounded-t-3xl) -->
    <div
      v-if="editingItem"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="closeAdjustSheet"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-sheet-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-3 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div class="flex items-center justify-center">
          <h2 id="stock-sheet-title" class="text-center text-base font-semibold text-foreground">
            {{ editingItem.brandName }}
          </h2>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.stock.sheet.quantityLabel') }}
          </span>

          <div class="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              :disabled="draftQuantityOnHand <= editingItem.quantityReserved"
              :aria-label="t('pharmacy.stock.sheet.decrement')"
              class="min-h-12 min-w-12 rounded-full border-border bg-card text-foreground hover:bg-secondary"
              @click="stepQuantity(-1)"
            >
              <Minus class="size-5" aria-hidden="true" />
            </Button>

            <span class="text-2xl font-bold text-foreground tabular-nums">
              {{ draftQuantityOnHand }}
            </span>

            <Button
              type="button"
              size="icon"
              variant="outline"
              :aria-label="t('pharmacy.stock.sheet.increment')"
              class="min-h-12 min-w-12 rounded-full border-border bg-card text-foreground hover:bg-secondary"
              @click="stepQuantity(1)"
            >
              <Plus class="size-5" aria-hidden="true" />
            </Button>
          </div>

          <p
            v-if="editingItem.quantityReserved > 0"
            class="text-center text-xs text-muted-foreground"
          >
            {{ t('pharmacy.stock.sheet.minAllowedHint', { min: editingItem.quantityReserved }) }}
          </p>

          <p v-if="sheetError" class="text-center text-sm text-destructive" role="alert">
            {{ sheetError }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold text-foreground"
            :disabled="adjustMutation.isPending.value"
            @click="closeAdjustSheet"
          >
            {{ t('pharmacy.stock.sheet.cancel') }}
          </Button>
          <Button
            type="button"
            class="min-h-12 rounded-full text-sm font-semibold"
            :disabled="adjustMutation.isPending.value"
            @click="adjustMutation.mutate()"
          >
            {{
              adjustMutation.isPending.value
                ? t('pharmacy.stock.sheet.saving')
                : t('pharmacy.stock.sheet.save')
            }}
          </Button>
        </div>
      </section>
    </div>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
