<script setup lang="ts">
import { ArrowLeft, MoreVertical, Package, Pencil, Plus, Search, Trash2 } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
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

function stockPillClasses(status: PharmacyInventoryItemDto['stockStatus']): string {
  if (status === 'AVAILABLE') {
    return 'bg-success-container text-success'
  }
  if (status === 'LOW') {
    return 'bg-warning-container text-on-warning-container'
  }
  return 'bg-destructive/15 text-destructive'
}

function stockPillLabel(item: PharmacyInventoryItemDto): string {
  if (item.stockStatus === 'OUT') {
    return t('pharmacy.catalog.stockStatus.out')
  }
  return t('pharmacy.catalog.stockStatus.inStockCount', { count: item.quantityAvailable })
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
  <div
    class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl"
    @click="openMenuItemId = null"
  >
    <!-- Top App Bar Stitch -->
    <header class="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/95 px-4 py-3">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.catalog.backToWorkspace')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <div class="flex min-w-0 flex-col">
        <h1 class="truncate text-base font-semibold text-foreground">
          {{ t('pharmacy.catalog.title') }}
        </h1>
        <span
          v-if="catalogQuery.data.value"
          class="truncate text-xs text-muted-foreground tabular-nums"
        >
          {{ t('pharmacy.catalog.summaryCount', { total: catalogQuery.data.value.total }) }}
        </span>
      </div>
    </header>

    <main class="flex flex-1 flex-col gap-3 px-4 py-4">
      <div v-if="catalogQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.catalog.loading') }}
      </div>

      <Card
        v-else-if="catalogQuery.isError.value"
        class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <p class="text-sm text-destructive">
          {{
            errorCode === 'forbidden'
              ? t('pharmacy.catalog.forbiddenError')
              : t('pharmacy.catalog.unavailableError')
          }}
        </p>
        <Button type="button" variant="outline" class="min-h-12 rounded-full px-6" @click="catalogQuery.refetch()">
          {{ t('pharmacy.catalog.retry') }}
        </Button>
      </Card>

      <template v-else>
        <!-- Recherche pilule Stitch -->
        <form
          role="search"
          class="flex min-h-[56px] w-full items-center rounded-full border border-border bg-card px-4 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          @submit.prevent
        >
          <Search class="mr-2 size-5 shrink-0 text-primary" aria-hidden="true" />
          <Input
            id="product-search"
            v-model="searchQuery"
            type="search"
            class="h-auto w-full min-w-0 border-0 bg-transparent p-0 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
            :placeholder="t('pharmacy.catalog.searchPlaceholder')"
            :aria-label="t('pharmacy.catalog.searchPlaceholder')"
          />
        </form>

        <!-- Filtres de disponibilité Stitch -->
        <div
          role="tablist"
          :aria-label="t('pharmacy.catalog.title')"
          class="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1"
        >
          <Button
            v-for="option in filterOptions"
            :key="option.key"
            type="button"
            variant="ghost"
            :aria-pressed="activeFilter === option.key"
            :class="[
              'min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold',
              activeFilter === option.key
                ? 'bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border border-border bg-card text-muted-foreground hover:bg-secondary',
            ]"
            @click="activeFilter = option.key"
          >
            {{ option.label }}
          </Button>
        </div>

        <Card
          v-if="actionError"
          class="rounded-2xl border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive shadow-none"
        >
          {{ actionError }}
        </Card>

        <Card
          v-if="filteredItems.length === 0"
          class="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-8 text-center shadow-none"
        >
          <Package class="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p class="font-semibold text-foreground">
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

        <!-- Liste de l'inventaire officine (Stitch Catalogue produits) -->
        <section v-else :aria-label="t('pharmacy.catalog.title')" class="flex flex-col gap-2.5">
          <article
            v-for="item in filteredItems"
            :key="item.id"
            class="relative flex flex-col gap-1 rounded-2xl border border-border bg-card p-4"
          >
            <div class="flex min-h-[32px] items-center justify-between gap-2">
              <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                <span
                  v-if="item.requiresPrescription"
                  class="inline-flex shrink-0 items-center rounded-full bg-warning-container px-2 py-0.5 text-xs font-semibold text-on-warning-container"
                >
                  {{ t('pharmacy.catalog.prescriptionBadge') }}
                </span>
                <span
                  v-if="item.internalRef"
                  class="text-xs font-semibold text-muted-foreground tabular-nums"
                >
                  {{ item.internalRef }}
                </span>
              </div>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                :aria-label="t('pharmacy.catalog.actions.openMenu')"
                :aria-expanded="openMenuItemId === item.id"
                :class="[
                  '-my-2 -mr-2 min-h-12 min-w-12 shrink-0 rounded-full hover:bg-secondary',
                  openMenuItemId === item.id ? 'bg-secondary text-foreground' : 'text-muted-foreground',
                ]"
                @click.stop="toggleMenu(item.id)"
              >
                <MoreVertical class="size-5" aria-hidden="true" />
              </Button>
            </div>

            <RouterLink
              :to="pharmacyId ? { name: 'pharmacy-catalog-edit', params: { pharmacyId, itemId: item.id } } : { name: 'profile' }"
              class="flex flex-col gap-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <h2 class="break-words text-sm font-semibold text-foreground">
                {{ item.brandName }}
              </h2>
              <p class="break-words text-xs text-muted-foreground">
                <span class="font-medium text-primary">{{ item.dci }}</span> · {{ item.packaging }}
              </p>
              <div class="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <span class="text-sm font-semibold text-foreground tabular-nums">
                  {{ formatPrice(item.priceFcfa) }}
                </span>
                <span
                  :class="[
                    'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                    stockPillClasses(item.stockStatus),
                  ]"
                >
                  {{ stockPillLabel(item) }}
                </span>
              </div>
            </RouterLink>

            <div
              v-if="openMenuItemId === item.id"
              class="absolute right-4 top-12 z-30 flex w-52 flex-col rounded-2xl border border-border bg-card py-1 shadow-lg"
              @click.stop
            >
              <RouterLink
                :to="pharmacyId ? { name: 'pharmacy-catalog-edit', params: { pharmacyId, itemId: item.id } } : { name: 'profile' }"
                class="flex min-h-[44px] w-full items-center gap-2 px-4 text-left text-sm text-foreground hover:bg-secondary"
                @click="openMenuItemId = null"
              >
                <Pencil class="size-4 text-muted-foreground" aria-hidden="true" />
                <span>{{ t('pharmacy.catalog.actions.editInventory') }}</span>
              </RouterLink>
              <Button
                type="button"
                variant="ghost"
                class="min-h-[44px] w-full justify-start gap-2 rounded-none px-4 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                @click="promptDelete(item)"
              >
                <Trash2 class="size-4" aria-hidden="true" />
                <span>{{ t('pharmacy.catalog.actions.deleteItem') }}</span>
              </Button>
            </div>
          </article>
        </section>
      </template>
    </main>

    <!-- Bouton pilule fixe en bas Stitch -->
    <footer class="sticky bottom-0 z-20 border-t border-border bg-background/95 px-4 py-3">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-catalog-add', params: { pharmacyId } } : { name: 'profile' }"
        class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Plus class="size-5" aria-hidden="true" />
        <span>{{ t('pharmacy.catalog.actions.addCta') }}</span>
      </RouterLink>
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
