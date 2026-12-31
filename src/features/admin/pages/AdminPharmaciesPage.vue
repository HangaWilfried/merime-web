<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Cross,
  Search,
  SlidersHorizontal,
  X,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import { AppShell } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  AdminError,
  type AdminPharmaciesFilterParams,
  adminPharmaciesQueryKey,
  listAdminPharmacies,
} from '../services/admin-api'

type StatusFilter = AdminPharmaciesFilterParams['status'] | 'ALL'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const navItems = useAdminNavItems()

const searchInput = ref('')
const appliedStatus = ref<StatusFilter>('ALL')
const appliedCity = ref<string>('ALL')
const appliedNeighborhood = ref<string>('ALL')

const filtersOpen = ref(false)
const draftStatus = ref<StatusFilter>('ALL')
const draftCity = ref<string>('ALL')
const draftNeighborhood = ref<string>('ALL')

const bottomSheetClass =
  'max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-[390px] max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-5 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100'

const activeFilterCount = computed(() => {
  let count = 0
  if (appliedStatus.value !== 'ALL') count += 1
  if (appliedCity.value !== 'ALL') count += 1
  if (appliedNeighborhood.value !== 'ALL') count += 1
  return count
})

const queryFilters = computed<AdminPharmaciesFilterParams>(() => {
  const params: AdminPharmaciesFilterParams = {}
  const search = searchInput.value.trim()
  if (search) params.search = search
  if (appliedStatus.value && appliedStatus.value !== 'ALL') params.status = appliedStatus.value
  if (appliedCity.value !== 'ALL') params.city = appliedCity.value
  if (appliedNeighborhood.value !== 'ALL') params.neighborhood = appliedNeighborhood.value
  return params
})

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const pharmaciesQuery = useQuery({
  queryKey: computed(() => adminPharmaciesQueryKey(queryFilters.value)),
  queryFn: () => listAdminPharmacies(queryFilters.value),
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const pharmaciesData = computed(() => pharmaciesQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const loadError = computed(() =>
  pharmaciesQuery.error.value ? t('admin.pharmacies.loadFailed') : '',
)

function formatCameroonPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '')
  if (digits.startsWith('237') && digits.length === 12) {
    const national = digits.slice(3)
    return `+237 ${national.slice(0, 1)} ${national.slice(1, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`
  }
  return rawPhone
}

function statusBadgeVariant(status: string): 'success' | 'destructive' | 'warning' {
  if (status === 'ACTIVE') return 'success'
  if (status === 'SUSPENDED' || status === 'REJECTED') return 'destructive'
  return 'warning'
}

function openFilters(): void {
  draftStatus.value = appliedStatus.value
  draftCity.value = appliedCity.value
  draftNeighborhood.value = appliedNeighborhood.value
  filtersOpen.value = true
}

function resetFilters(): void {
  draftStatus.value = 'ALL'
  draftCity.value = 'ALL'
  draftNeighborhood.value = 'ALL'
}

function applyFilters(): void {
  appliedStatus.value = draftStatus.value
  appliedCity.value = draftCity.value
  appliedNeighborhood.value = draftNeighborhood.value
  filtersOpen.value = false
}

watch(
  () => [sessionQuery.error.value, pharmaciesQuery.error.value, user.value] as const,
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
  await pharmaciesQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('admin.pharmacies.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-dashboard' }"
          :aria-label="t('admin.pharmacies.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.pharmacies.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <Button
        type="button"
        variant="outline"
        size="icon"
        :aria-label="t('admin.pharmacies.filterButton')"
        class="relative size-11 rounded-full"
        @click="openFilters"
      >
        <SlidersHorizontal class="size-5" aria-hidden="true" />
        <span
          v-if="activeFilterCount > 0"
          class="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[11px] leading-none font-semibold text-primary-foreground tabular-nums"
        >
          {{ activeFilterCount }}
        </span>
      </Button>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-4 lg:max-w-3xl" aria-live="polite">
      <!-- Recherche -->
      <div class="relative flex items-center">
        <Search class="pointer-events-none absolute left-4 size-5 text-primary" aria-hidden="true" />
        <Input
          v-model="searchInput"
          type="search"
          :placeholder="t('admin.pharmacies.searchPlaceholder')"
          :aria-label="t('admin.pharmacies.searchLabel')"
          class="h-12 rounded-full bg-card pl-11 pr-4 shadow-xs"
        />
      </div>

      <p v-if="pharmaciesQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.pharmacies.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryList">
          {{ t('admin.pharmacies.retry') }}
        </Button>
      </div>

      <template v-else-if="pharmaciesData">
        <div
          v-if="pharmaciesData.items.length === 0"
          class="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center lg:flex-none lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-xs"
        >
          <span
            class="inline-flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            aria-hidden="true"
          >
            <Cross class="size-6" />
          </span>
          <p class="text-sm font-medium text-muted-foreground">
            {{ t('admin.pharmacies.emptyTitle') }}
          </p>
        </div>

        <section v-else :aria-label="t('admin.pharmacies.listLabel')">
          <Card class="divide-y divide-border overflow-hidden rounded-2xl">
            <RouterLink
              v-for="item in pharmaciesData.items"
              :key="item.id"
              :to="{ name: 'admin-pharmacy-dossier', params: { id: item.id } }"
              class="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <h2 class="truncate text-sm font-semibold text-foreground">
                  {{ item.name }}
                </h2>
                <p class="truncate text-xs text-muted-foreground tabular-nums">
                  {{ item.city }}, {{ item.neighborhood }} · {{ formatCameroonPhone(item.counterPhone) }}
                </p>
                <Badge :variant="statusBadgeVariant(item.status)" class="self-start">
                  {{ t(`admin.pending.statuses.${item.status}`) }}
                </Badge>
              </div>
              <ChevronRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </RouterLink>
          </Card>
        </section>
      </template>
    </div>

    <!-- Bottom Sheet Filtres -->
    <AlertDialog v-model:open="filtersOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-2xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader>
          <div class="flex items-center justify-between gap-3">
            <AlertDialogTitle>{{ t('admin.pharmacies.filtersTitle') }}</AlertDialogTitle>
            <AlertDialogCancel
              :aria-label="t('admin.pharmacies.closeFilters')"
              class="mt-0 size-10 rounded-full border-0 p-0 shadow-none"
            >
              <X class="size-5" aria-hidden="true" />
            </AlertDialogCancel>
          </div>
        </AlertDialogHeader>

        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <span class="text-xs font-medium text-muted-foreground">
              {{ t('admin.pharmacies.statusLabel') }}
            </span>
            <div class="flex flex-wrap gap-2">
              <Button
                v-for="option in [
                  { value: 'ALL' as const, label: t('admin.pharmacies.allStatuses') },
                  { value: 'ACTIVE' as const, label: t('admin.pharmacies.activeStatuses') },
                  { value: 'SUSPENDED' as const, label: t('admin.pharmacies.suspendedStatuses') },
                ]"
                :key="option.value"
                type="button"
                variant="secondary"
                size="sm"
                :class="
                  cn(
                    'min-h-9 gap-1 rounded-full px-3 text-xs font-medium',
                    draftStatus === option.value
                      ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                      : 'border border-border bg-card text-foreground',
                  )
                "
                @click="draftStatus = option.value"
              >
                <Check v-if="draftStatus === option.value" class="size-3.5 text-primary" aria-hidden="true" />
                <span>{{ option.label }}</span>
              </Button>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-muted-foreground">
              {{ t('admin.pharmacies.cityLabel') }}
            </span>
            <Select v-model="draftCity">
              <SelectTrigger class="min-h-12 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{{ t('admin.pharmacies.allCities') }}</SelectItem>
                <SelectItem
                  v-for="city in pharmaciesData?.cities ?? []"
                  :key="city"
                  :value="city"
                >
                  {{ city }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-muted-foreground">
              {{ t('admin.pharmacies.neighborhoodLabel') }}
            </span>
            <Select v-model="draftNeighborhood">
              <SelectTrigger class="min-h-12 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{{ t('admin.pharmacies.allNeighborhoods') }}</SelectItem>
                <SelectItem
                  v-for="neighborhood in pharmaciesData?.neighborhoods ?? []"
                  :key="neighborhood"
                  :value="neighborhood"
                >
                  {{ neighborhood }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <Button type="button" variant="secondary" class="min-h-12 rounded-full" @click="resetFilters">
            {{ t('admin.pharmacies.resetFilters') }}
          </Button>
          <Button type="button" class="min-h-12 rounded-full" @click="applyFilters">
            {{ t('admin.pharmacies.applyFilters') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
