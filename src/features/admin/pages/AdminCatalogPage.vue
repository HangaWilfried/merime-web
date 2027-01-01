<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { ArrowLeft, ChevronRight, FilePenLine, FileUp, Pill, Plus, Search, X } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import { AppShell } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Input,
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  adminCatalogQueryKey,
  type AdminCatalogFilterParams,
  AdminError,
  listAdminCatalog,
} from '../services/admin-api'

type PrescriptionFilter = 'all' | 'rx' | 'otc'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const navItems = useAdminNavItems()

const searchInput = ref(typeof route.query.search === 'string' ? route.query.search : '')
const selectedFilter = ref<PrescriptionFilter>('all')
const addSheetOpen = ref(false)
const importUnavailableNotice = ref(false)

const bottomSheetClass =
  'max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-[390px] max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-5 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100'

function openAddSheet(): void {
  importUnavailableNotice.value = false
  addSheetOpen.value = true
}

const queryFilters = computed<AdminCatalogFilterParams>(() => {
  const params: AdminCatalogFilterParams = {}
  const search = searchInput.value.trim()
  if (search) params.search = search
  if (selectedFilter.value !== 'all') params.prescription = selectedFilter.value
  return params
})

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const catalogQuery = useQuery({
  queryKey: computed(() => adminCatalogQueryKey(queryFilters.value)),
  queryFn: () => listAdminCatalog(queryFilters.value),
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const catalogData = computed(() => catalogQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const loadError = computed(() => (catalogQuery.error.value ? t('admin.catalog.loadFailed') : ''))

watch(
  () => [sessionQuery.error.value, catalogQuery.error.value, user.value] as const,
  ([sessionErr, listErr, currentUser]) => {
    if (
      (sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (listErr instanceof AdminError && listErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    if (
      (listErr instanceof AdminError && listErr.reason === 'forbidden') ||
      (currentUser && currentUser.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

async function retryList(): Promise<void> {
  await catalogQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('admin.catalog.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-dashboard' }"
          :aria-label="t('admin.catalog.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalog.title') }}
        </h1>
      </div>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-4 lg:max-w-3xl" aria-live="polite">
      <!-- Recherche -->
      <div class="relative flex items-center">
        <Search class="pointer-events-none absolute left-3.5 size-4 text-primary" aria-hidden="true" />
        <Input
          v-model="searchInput"
          type="search"
          :placeholder="t('admin.catalog.searchPlaceholder')"
          :aria-label="t('admin.catalog.searchLabel')"
          class="h-11 min-h-0 rounded-full bg-card py-2 pl-10 pr-4 text-sm shadow-xs"
        />
      </div>

      <!-- Chips de filtre -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1">
        <Button
          v-for="option in [
            { value: 'all' as const, label: t('admin.catalog.filterAll') },
            { value: 'rx' as const, label: t('admin.catalog.filterRx') },
            { value: 'otc' as const, label: t('admin.catalog.filterOtc') },
          ]"
          :key="option.value"
          type="button"
          variant="secondary"
          size="sm"
          :class="
            cn(
              'min-h-9 shrink-0 rounded-full px-4 text-xs font-medium',
              selectedFilter === option.value
                ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'bg-secondary text-foreground hover:bg-primary-container/60',
            )
          "
          @click="selectedFilter = option.value"
        >
          {{ option.label }}
        </Button>
      </div>

      <p v-if="catalogQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.catalog.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryList">
          {{ t('admin.catalog.retry') }}
        </Button>
      </div>

      <template v-else-if="catalogData">
        <div
          v-if="catalogData.items.length === 0"
          class="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center lg:flex-none lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-xs"
        >
          <span
            class="inline-flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            aria-hidden="true"
          >
            <Pill class="size-6" />
          </span>
          <p class="text-sm font-medium text-muted-foreground">
            {{ t('admin.catalog.emptyTitle') }}
          </p>
        </div>

        <section v-else :aria-label="t('admin.catalog.listLabel')" class="flex flex-col gap-3">
          <RouterLink
            v-for="item in catalogData.items"
            :key="item.id"
            :to="{ name: 'admin-catalog-detail', params: { id: item.id } }"
            class="block rounded-2xl focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Card class="flex flex-col gap-1.5 rounded-2xl p-4 transition-colors hover:border-primary">
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 flex-col">
                  <span class="truncate text-sm font-semibold text-foreground tabular-nums">
                    {{ item.brandName }} {{ item.dosage }}
                  </span>
                  <span class="truncate text-xs text-primary">
                    {{ t('admin.catalog.dciLabel', { dci: item.dci }) }}
                  </span>
                </div>
                <div class="flex shrink-0 items-center gap-1.5">
                  <Badge v-if="!item.isActive" variant="secondary" class="shrink-0">
                    {{ t('admin.catalogEdit.statusArchived') }}
                  </Badge>
                  <Badge v-if="item.requiresPrescription" variant="warning" class="shrink-0">
                    {{ t('admin.catalog.prescriptionBadge') }}
                  </Badge>
                </div>
              </div>
              <p class="text-xs text-muted-foreground tabular-nums">
                {{ item.laboratory }} · {{ item.form }} · {{ item.packaging }}
              </p>
            </Card>
          </RouterLink>
        </section>
      </template>
    </div>

    <!-- FAB Ajouter au catalogue -->
    <div class="pointer-events-none fixed right-4 bottom-20 z-20 lg:right-10 lg:bottom-8">
      <Button
        type="button"
        size="icon"
        :aria-label="t('admin.catalog.addLabel')"
        class="pointer-events-auto size-14 rounded-2xl shadow-lg"
        @click="openAddSheet"
      >
        <Plus class="size-6" aria-hidden="true" />
      </Button>
    </div>

    <!-- Bottom Sheet : choix de la méthode d'ajout -->
    <AlertDialog v-model:open="addSheetOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-3xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader class="text-left">
          <div class="flex items-center justify-between gap-3">
            <AlertDialogTitle class="text-lg font-semibold">
              {{ t('admin.catalog.addSheet.title') }}
            </AlertDialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('admin.catalog.addSheet.close')"
              class="-mr-2 size-11 rounded-full text-muted-foreground"
              @click="addSheetOpen = false"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <AlertDialogDescription class="sr-only">
            {{ t('admin.catalog.addSheet.manualSubtitle') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div class="flex flex-col gap-3">
          <RouterLink
            :to="{ name: 'admin-catalog-create' }"
            class="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4 transition-colors hover:border-primary hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-primary"
            @click="addSheetOpen = false"
          >
            <div class="flex min-w-0 items-center gap-3">
              <span
                class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-primary"
              >
                <FilePenLine class="size-6" aria-hidden="true" />
              </span>
              <div class="flex min-w-0 flex-col">
                <span class="truncate text-sm font-semibold text-foreground">
                  {{ t('admin.catalog.addSheet.manualTitle') }}
                </span>
                <span class="truncate text-xs text-muted-foreground">
                  {{ t('admin.catalog.addSheet.manualSubtitle') }}
                </span>
              </div>
            </div>
            <ChevronRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </RouterLink>

          <Button
            type="button"
            variant="ghost"
            class="h-auto w-full justify-between gap-3 rounded-2xl border border-border bg-background p-4 text-left font-normal hover:border-primary hover:bg-secondary/60"
            @click="importUnavailableNotice = true"
          >
            <div class="flex min-w-0 items-center gap-3">
              <span
                class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-primary"
              >
                <FileUp class="size-6" aria-hidden="true" />
              </span>
              <div class="flex min-w-0 flex-col">
                <span class="truncate text-sm font-semibold text-foreground">
                  {{ t('admin.catalog.addSheet.importTitle') }}
                </span>
                <span class="truncate text-xs text-muted-foreground">
                  {{ t('admin.catalog.addSheet.importSubtitle') }}
                </span>
              </div>
            </div>
            <ChevronRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Button>

          <p
            v-if="importUnavailableNotice"
            role="status"
            class="rounded-xl bg-secondary px-3.5 py-2.5 text-xs text-muted-foreground"
          >
            {{ t('admin.catalog.addSheet.importUnavailable') }}
          </p>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
