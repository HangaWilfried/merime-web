<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, MoreVertical, Package, Pill, Plus, Search } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { PharmacyInventoryItemDto } from '@/shared/api/generated/types.gen'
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
  Input,
  StatusToast,
} from '@/shared/ui'
import {
  listPharmacyInventory,
  PharmacyError,
  removePharmacyInventoryItem,
} from '../services/pharmacy-api'

type FilterKey = 'ALL' | 'AVAILABLE' | 'LOW' | 'OUT'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const searchQuery = ref('')
const activeFilter = ref<FilterKey>('ALL')
const openMenuItemId = ref<string | null>(null)
const pendingDeleteItem = ref<PharmacyInventoryItemDto | null>(null)
const toastMessage = ref<string | null>(null)
const actionError = ref<string | null>(null)

const catalogQuery = useQuery({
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

const deleteMutation = useMutation({
  mutationFn: async (itemId: string) => {
    await removePharmacyInventoryItem(pharmacyId.value, itemId)
  },
  onSuccess: async () => {
    pendingDeleteItem.value = null
    actionError.value = null
    toastMessage.value = t('pharmacy.catalog.toasts.deleted')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
    ])
  },
  onError: (error) => {
    pendingDeleteItem.value = null
    if (error instanceof PharmacyError && error.reason === 'conflict') {
      actionError.value = t('pharmacy.catalog.errors.hasReservedStock')
      return
    }
    actionError.value = t('pharmacy.catalog.errors.actionFailed')
  },
})

const filteredItems = computed(() => {
  const items = catalogQuery.data.value?.items ?? []
  const normalizedSearch = searchQuery.value.trim().toLowerCase()

  return items.filter((item) => {
    if (activeFilter.value !== 'ALL' && item.stockStatus !== activeFilter.value) {
      return false
    }
    if (!normalizedSearch) return true
    return (
      item.brandName.toLowerCase().includes(normalizedSearch) ||
      item.dci.toLowerCase().includes(normalizedSearch) ||
      (item.internalRef?.toLowerCase().includes(normalizedSearch) ?? false)
    )
  })
})

const filterOptions = computed<Array<{ key: FilterKey; label: string }>>(() => [
  { key: 'ALL', label: t('pharmacy.catalog.filters.all') },
  { key: 'AVAILABLE', label: t('pharmacy.catalog.filters.available') },
  { key: 'LOW', label: t('pharmacy.catalog.filters.low') },
  { key: 'OUT', label: t('pharmacy.catalog.filters.out') },
])

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('pharmacy.catalog.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function stockBadgeVariant(status: PharmacyInventoryItemDto['stockStatus']) {
  if (status === 'AVAILABLE') return 'success'
  if (status === 'LOW') return 'warning'
  return 'destructive'
}

function stockBadgeLabel(status: PharmacyInventoryItemDto['stockStatus']) {
  if (status === 'AVAILABLE') return t('pharmacy.catalog.stockStatus.available')
  if (status === 'LOW') return t('pharmacy.catalog.stockStatus.low')
  return t('pharmacy.catalog.stockStatus.out')
}

function toggleMenu(itemId: string) {
  openMenuItemId.value = openMenuItemId.value === itemId ? null : itemId
}

function promptDelete(item: PharmacyInventoryItemDto) {
  openMenuItemId.value = null
  pendingDeleteItem.value = item
}

function confirmDelete() {
  if (!pendingDeleteItem.value) return
  deleteMutation.mutate(pendingDeleteItem.value.id)
}

const errorCode = computed(() => {
  const err = catalogQuery.error.value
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
          :aria-label="t('pharmacy.catalog.backToWorkspace')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <div class="min-w-0 flex-1">
          <h1 class="font-display text-lg font-bold text-foreground truncate">
            {{ t('pharmacy.catalog.title') }}
          </h1>
          <p v-if="catalogQuery.data.value" class="text-xs text-muted-foreground">
            {{ t('pharmacy.catalog.summaryCount', { total: catalogQuery.data.value.total }) }}
            <span v-if="catalogQuery.data.value.lowStockCount > 0">
              · {{ t('pharmacy.catalog.summaryLowStock', { count: catalogQuery.data.value.lowStockCount }) }}
            </span>
          </p>
        </div>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-4">
      <div v-if="catalogQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.catalog.loading') }}
      </div>

      <Card v-else-if="catalogQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">
          {{
            errorCode === 'forbidden'
              ? t('pharmacy.catalog.forbiddenError')
              : t('pharmacy.catalog.unavailableError')
          }}
        </p>
        <Button type="button" variant="outline" @click="catalogQuery.refetch()">
          {{ t('pharmacy.catalog.retry') }}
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
              :placeholder="t('pharmacy.catalog.searchPlaceholder')"
              :aria-label="t('pharmacy.catalog.searchPlaceholder')"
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

        <Card v-if="actionError" class="p-3 border-destructive/40 bg-destructive/5 text-sm text-destructive">
          {{ actionError }}
        </Card>

        <Card v-if="filteredItems.length === 0" class="p-8 text-center space-y-2">
          <Package class="size-8 mx-auto text-muted-foreground" aria-hidden="true" />
          <p class="font-medium text-foreground">
            {{ t('pharmacy.catalog.emptyTitle') }}
          </p>
          <p class="text-sm text-muted-foreground">
            {{
              (catalogQuery.data.value?.items.length ?? 0) === 0
                ? t('pharmacy.catalog.emptyDescription')
                : t('pharmacy.catalog.emptyFilterDescription')
            }}
          </p>
        </Card>

        <ul v-else class="space-y-3">
          <li v-for="item in filteredItems" :key="item.id">
            <Card class="p-4 space-y-3 relative">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <Badge :variant="item.requiresPrescription ? 'warning' : 'secondary'">
                      {{
                        item.requiresPrescription
                          ? t('pharmacy.catalog.prescriptionBadge')
                          : t('pharmacy.catalog.otcBadge')
                      }}
                    </Badge>
                    <span v-if="item.internalRef" class="text-xs text-muted-foreground font-mono">
                      {{ t('pharmacy.catalog.internalRefPrefix', { ref: item.internalRef }) }}
                    </span>
                  </div>
                  <h2 class="font-semibold text-base text-foreground truncate">
                    {{ item.brandName }}
                  </h2>
                  <p class="text-sm text-muted-foreground truncate">
                    {{ item.dci }} · {{ item.packaging }}
                  </p>
                </div>

                <div class="relative shrink-0">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    :aria-label="t('pharmacy.catalog.actions.openMenu')"
                    @click="toggleMenu(item.id)"
                  >
                    <MoreVertical class="size-4" aria-hidden="true" />
                  </Button>

                  <div
                    v-if="openMenuItemId === item.id"
                    class="absolute right-0 mt-1 w-48 rounded-lg border border-border bg-surface shadow-lg py-1 z-30"
                  >
                    <RouterLink
                      :to="pharmacyId ? { name: 'pharmacy-catalog-edit', params: { pharmacyId, itemId: item.id } } : { name: 'profile' }"
                      class="block w-full px-3 py-2 text-sm text-foreground hover:bg-secondary text-left"
                      @click="openMenuItemId = null"
                    >
                      {{ t('pharmacy.catalog.actions.editInventory') }}
                    </RouterLink>
                    <Button
                      type="button"
                      variant="ghost"
                      class="w-full justify-start rounded-none px-3 py-2 h-auto text-sm text-destructive hover:text-destructive hover:bg-destructive/10"
                      @click="promptDelete(item)"
                    >
                      {{ t('pharmacy.catalog.actions.deleteItem') }}
                    </Button>
                  </div>
                </div>
              </div>

              <div class="flex items-center justify-between gap-3 pt-2 border-t border-border">
                <span class="font-semibold text-foreground tabular-nums">
                  {{ formatPrice(item.priceFcfa) }}
                </span>
                <Badge :variant="stockBadgeVariant(item.stockStatus)">
                  {{ stockBadgeLabel(item.stockStatus) }}
                </Badge>
              </div>

              <div class="grid grid-cols-3 gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
                <div>
                  <span class="block text-muted-foreground">
                    {{ t('pharmacy.catalog.quantities.onHand') }}
                  </span>
                  <span class="font-semibold text-foreground tabular-nums">
                    {{ item.quantityOnHand }}
                  </span>
                </div>
                <div>
                  <span class="block text-muted-foreground">
                    {{ t('pharmacy.catalog.quantities.reserved') }}
                  </span>
                  <span class="font-semibold text-foreground tabular-nums">
                    {{ item.quantityReserved }}
                  </span>
                </div>
                <div>
                  <span class="block text-muted-foreground">
                    {{ t('pharmacy.catalog.quantities.available') }}
                  </span>
                  <span class="font-semibold text-primary tabular-nums">
                    {{ item.quantityAvailable }}
                  </span>
                </div>
              </div>
            </Card>
          </li>
        </ul>
      </template>
    </main>

    <footer class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <RouterLink
          :to="pharmacyId ? { name: 'pharmacy-catalog-add', params: { pharmacyId } } : { name: 'profile' }"
          class="inline-flex w-full h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
        >
          <Plus class="size-4" aria-hidden="true" />
          <span>{{ t('pharmacy.catalog.actions.addCta') }}</span>
        </RouterLink>
      </div>
    </footer>

    <AlertDialog
      :open="pendingDeleteItem !== null"
      @update:open="(open) => { if (!open) pendingDeleteItem = null }"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t('pharmacy.catalog.editForm.deleteConfirmTitle') }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{
              t('pharmacy.catalog.editForm.deleteConfirmDescription', {
                name: pendingDeleteItem?.brandName ?? '',
              })
            }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel :disabled="deleteMutation.isPending.value">
            {{ t('pharmacy.catalog.editForm.cancelAction') }}
          </AlertDialogCancel>
          <AlertDialogAction
            class="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            :disabled="deleteMutation.isPending.value"
            @click="confirmDelete"
          >
            <Pill class="size-4 mr-1.5" aria-hidden="true" />
            {{
              deleteMutation.isPending.value
                ? t('pharmacy.catalog.actions.deleting')
                : t('pharmacy.catalog.editForm.deleteConfirmAction')
            }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
