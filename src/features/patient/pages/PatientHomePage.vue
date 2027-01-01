<script setup lang="ts">
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Package,
  Search,
  SlidersHorizontal,
  X,
} from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { AppShell } from '@/shared/layout'
import { Button, Card, Input, Label } from '@/shared/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { usePatientNavItems } from '../lib/patient-nav'
import { getStoredUnlockToken, searchPatientMedicines } from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const navItems = usePatientNavItems()

const searchQuery = ref(typeof route.query.q === 'string' ? route.query.q : '')
const selectedCity = ref(typeof route.query.city === 'string' ? route.query.city : '__ALL__')
const selectedNeighborhood = ref(
  typeof route.query.neighborhood === 'string' ? route.query.neighborhood : '__ALL__',
)
const openNowOnly = ref(false)
const guardOnly = ref(false)
const otcOnly = ref(false)

const isFiltersOpen = ref(false)
const draftCity = ref(selectedCity.value)
const draftNeighborhood = ref(selectedNeighborhood.value)
const draftOpenNowOnly = ref(false)
const draftGuardOnly = ref(false)
const draftOtcOnly = ref(false)

const offersQuery = useQuery({
  queryKey: computed(() => [
    'patient-medicines',
    searchQuery.value.trim(),
    selectedCity.value,
    selectedNeighborhood.value,
    guardOnly.value,
    otcOnly.value,
    getStoredUnlockToken() ?? '',
  ]),
  queryFn: () =>
    searchPatientMedicines({
      q: searchQuery.value.trim() || undefined,
      city: selectedCity.value !== '__ALL__' ? selectedCity.value : undefined,
      neighborhood:
        selectedNeighborhood.value !== '__ALL__' ? selectedNeighborhood.value : undefined,
      guardOnly: guardOnly.value,
      requiresPrescription: otcOnly.value ? false : undefined,
      unlockToken: getStoredUnlockToken(),
    }),
})

const filteredOffers = computed(() => {
  const items = offersQuery.data.value?.items ?? []
  if (!openNowOnly.value) return items
  return items.filter((item) => item.isOpenNow || item.isOnGuardNow)
})

const activeFiltersCount = computed(() => {
  let count = 0
  if (openNowOnly.value) count += 1
  if (guardOnly.value) count += 1
  if (otcOnly.value) count += 1
  if (selectedCity.value !== '__ALL__') count += 1
  if (selectedNeighborhood.value !== '__ALL__') count += 1
  return count
})

function openFiltersSheet() {
  draftCity.value = selectedCity.value
  draftNeighborhood.value = selectedNeighborhood.value
  draftOpenNowOnly.value = openNowOnly.value
  draftGuardOnly.value = guardOnly.value
  draftOtcOnly.value = otcOnly.value
  isFiltersOpen.value = true
}

function closeFiltersSheet() {
  isFiltersOpen.value = false
}

function applyFilters() {
  selectedCity.value = draftCity.value
  selectedNeighborhood.value = draftNeighborhood.value
  openNowOnly.value = draftOpenNowOnly.value
  guardOnly.value = draftGuardOnly.value
  otcOnly.value = draftOtcOnly.value
  isFiltersOpen.value = false
}

function resetDraftFilters() {
  draftCity.value = '__ALL__'
  draftNeighborhood.value = '__ALL__'
  draftOpenNowOnly.value = false
  draftGuardOnly.value = false
  draftOtcOnly.value = false
}

function resetAllFilters() {
  searchQuery.value = ''
  selectedCity.value = '__ALL__'
  selectedNeighborhood.value = '__ALL__'
  openNowOnly.value = false
  guardOnly.value = false
  otcOnly.value = false
  resetDraftFilters()
}

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}
</script>

<template>
  <AppShell :nav-items="navItems">
    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col lg:max-w-2xl">
      <!-- En-tête fixe : Barre de recherche pilule (Stitch Accueil & Recherche Patient) -->
      <div class="sticky top-0 z-20 -mx-4 bg-background/95 px-4 py-3 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-0">
        <form
          role="search"
          class="flex min-h-[52px] w-full items-center rounded-full border border-border bg-card pl-4 pr-1 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          @submit.prevent="offersQuery.refetch()"
        >
          <Search class="mr-2 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            v-model="searchQuery"
            type="search"
            class="h-auto w-full min-w-0 border-0 bg-transparent p-0 pr-2 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
            :placeholder="t('patient.home.searchPlaceholder')"
            :aria-label="t('patient.home.searchPlaceholder')"
          />
          <span class="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden="true" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="t('patient.home.openFiltersLabel')"
            :aria-expanded="isFiltersOpen"
            aria-haspopup="dialog"
            class="relative min-h-12 min-w-12 shrink-0 rounded-full text-primary hover:bg-secondary"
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
      </div>

      <!-- Contenu principal -->
      <div class="flex flex-1 flex-col gap-3 pt-1">
        <!-- Loading skeletons -->
        <section
          v-if="offersQuery.isPending.value"
          :aria-label="t('patient.home.loading')"
          class="flex flex-col gap-3"
        >
          <div
            v-for="idx in 3"
            :key="idx"
            role="progressbar"
            aria-busy="true"
            class="animate-pulse rounded-2xl border border-border bg-card p-4"
          >
            <div class="mb-3 flex items-start justify-between gap-3">
              <div class="flex w-2/3 flex-col gap-2">
                <div class="h-5 w-4/5 rounded-full bg-secondary" />
                <div class="h-4 w-3/5 rounded-full bg-secondary" />
              </div>
              <div class="h-6 w-20 rounded-full bg-secondary" />
            </div>
            <div class="flex items-center justify-between border-t border-border pt-3">
              <div class="h-6 w-24 rounded-full bg-secondary" />
              <div class="h-5 w-28 rounded-full bg-secondary" />
            </div>
          </div>
        </section>

        <!-- Error state -->
        <Card
          v-else-if="offersQuery.isError.value"
          class="flex flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-none"
        >
          <span
            class="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive"
          >
            <AlertCircle class="size-6" aria-hidden="true" />
          </span>
          <h2 class="mb-1 text-base font-semibold text-foreground">
            {{ t('patient.home.errorTitle') }}
          </h2>
          <p class="mb-4 text-xs text-muted-foreground">
            {{ t('patient.home.errorDescription') }}
          </p>
          <Button
            type="button"
            class="min-h-12 rounded-full px-6 text-sm font-semibold"
            @click="offersQuery.refetch()"
          >
            {{ t('patient.home.retry') }}
          </Button>
        </Card>

        <!-- Déblocage 100 FCFA state (Stitch Déblocage Résultats) -->
        <div
          v-else-if="
            offersQuery.data.value &&
            !offersQuery.data.value.unlocked &&
            offersQuery.data.value.availableOffersCount > 0
          "
          class="pt-8"
        >
          <Card
            class="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-none"
          >
            <div class="flex flex-col items-center gap-3 text-center">
              <span
                class="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-success-container text-on-success-container"
              >
                <CheckCircle2 class="size-6" aria-hidden="true" />
              </span>
              <div class="w-full">
                <h1 class="text-xl font-semibold text-foreground">
                  {{ t('patient.unlock.availableTitle') }}
                </h1>
                <p class="mt-1 text-sm text-muted-foreground">
                  {{
                    t('patient.unlock.availableDescription', {
                      count: offersQuery.data.value.availableOffersCount,
                    })
                  }}
                </p>
              </div>
            </div>

            <RouterLink
              :to="{
                name: 'patient-unlock-payment',
                query: {
                  ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
                  ...(selectedCity !== '__ALL__' ? { city: selectedCity } : {}),
                  ...(selectedNeighborhood !== '__ALL__'
                    ? { neighborhood: selectedNeighborhood }
                    : {}),
                },
              }"
              class="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground tabular-nums transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {{ t('patient.unlock.payButton') }}
            </RouterLink>
          </Card>
        </div>

        <!-- Empty state -->
        <Card
          v-else-if="filteredOffers.length === 0"
          class="flex flex-col items-center rounded-2xl border border-border bg-card p-6 text-center shadow-none"
        >
          <span
            class="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"
          >
            <Package class="size-6" aria-hidden="true" />
          </span>
          <h2 class="mb-1 text-base font-semibold text-foreground">
            {{ t('patient.home.emptyTitle') }}
          </h2>
          <p class="mb-4 text-xs text-muted-foreground">
            {{ t('patient.home.emptyDescription') }}
          </p>
          <Button
            type="button"
            class="min-h-12 rounded-full px-6 text-sm font-semibold"
            @click="resetAllFilters"
          >
            {{ t('patient.home.resetFiltersFull') }}
          </Button>
        </Card>

        <!-- Unlocked results list -->
        <template v-else>
          <p class="text-xs text-muted-foreground tabular-nums">
            {{ t('patient.home.resultsCount', { count: filteredOffers.length }) }}
          </p>

          <section
            :aria-label="t('patient.home.title')"
            class="flex flex-col gap-3"
          >
            <RouterLink
              v-for="offer in filteredOffers"
              :key="offer.inventoryItemId"
              :to="{
                name: 'patient-pharmacy',
                params: { pharmacyId: offer.pharmacyId },
                query: { item: offer.inventoryItemId },
              }"
              :class="[
                'block rounded-2xl border border-border p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                offer.isOpenNow || offer.isOnGuardNow ? 'bg-card' : 'bg-secondary/70',
              ]"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="truncate text-base font-semibold text-foreground">
                      {{ offer.pharmacyName }}
                    </h2>
                    <span
                      v-if="offer.isOnGuardNow"
                      class="inline-flex shrink-0 items-center rounded-full bg-primary-container px-2 py-0.5 text-xs font-semibold text-on-primary-container"
                    >
                      {{ t('patient.home.onGuard') }}
                    </span>
                  </div>
                  <p class="mt-1 truncate text-xs text-muted-foreground">
                    {{ offer.brandName }} · {{ offer.packaging }} · {{ offer.neighborhood }}, {{ offer.city }}
                  </p>
                </div>

                <span
                  v-if="offer.isOpenNow || offer.isOnGuardNow"
                  class="shrink-0 text-base font-semibold text-foreground tabular-nums"
                >
                  {{ formatPrice(offer.priceFcfa) }}
                </span>
                <span
                  v-else
                  class="inline-flex shrink-0 items-center rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-semibold text-destructive"
                >
                  {{ t('patient.home.closedNow') }}
                </span>
              </div>

              <div class="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                <div class="flex flex-wrap items-center gap-2">
                  <template v-if="offer.isOpenNow || offer.isOnGuardNow">
                    <span
                      v-if="offer.quantityAvailable > 3"
                      class="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 text-xs font-semibold text-on-success-container"
                    >
                      <CheckCircle2 class="size-3.5" aria-hidden="true" />
                      {{ t('patient.home.inStock') }}
                    </span>
                    <span
                      v-else
                      class="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-0.5 text-xs font-semibold text-on-warning-container"
                    >
                      <AlertTriangle class="size-3.5" aria-hidden="true" />
                      {{ t('patient.home.lowStock') }}
                    </span>
                  </template>
                  <span
                    v-if="offer.requiresPrescription"
                    class="inline-flex items-center rounded-full bg-warning-container px-2.5 py-0.5 text-xs font-semibold text-on-warning-container"
                  >
                    {{ t('patient.home.prescriptionBadge') }}
                  </span>
                </div>

                <span
                  :class="[
                    'inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold',
                    offer.isOpenNow || offer.isOnGuardNow ? 'text-primary' : 'text-muted-foreground',
                  ]"
                >
                  <span>
                    {{
                      offer.isOpenNow || offer.isOnGuardNow
                        ? t('patient.home.viewAndReserve')
                        : t('patient.home.viewHours')
                    }}
                  </span>
                  <ChevronRight class="size-4" aria-hidden="true" />
                </span>
              </div>
            </RouterLink>
          </section>
        </template>
      </div>
    </div>

    <!-- Bottom Sheet Filtres (Stitch rounded-t-3xl) -->
    <div
      v-if="isFiltersOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="closeFiltersSheet"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-filters-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-2 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div class="flex items-center justify-between gap-3">
          <h2 id="patient-filters-title" class="text-xl font-semibold text-foreground">
            {{ t('patient.home.filtersButton') }}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="t('patient.home.closeFiltersLabel')"
            class="min-h-12 min-w-12 rounded-full text-muted-foreground hover:bg-secondary"
            @click="closeFiltersSheet"
          >
            <X class="size-6" aria-hidden="true" />
          </Button>
        </div>

        <div class="flex flex-wrap gap-2" role="group" :aria-label="t('patient.home.filtersButton')">
          <Button
            type="button"
            variant="outline"
            :aria-pressed="draftOpenNowOnly"
            :class="[
              'min-h-12 gap-1.5 rounded-full px-4 text-xs font-semibold',
              draftOpenNowOnly
                ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border-border bg-card text-foreground hover:bg-secondary',
            ]"
            @click="draftOpenNowOnly = !draftOpenNowOnly"
          >
            <Check v-if="draftOpenNowOnly" class="size-4 text-primary" aria-hidden="true" />
            <span>{{ t('patient.home.openNowChip') }}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            :aria-pressed="draftGuardOnly"
            :class="[
              'min-h-12 gap-1.5 rounded-full px-4 text-xs font-semibold',
              draftGuardOnly
                ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border-border bg-card text-foreground hover:bg-secondary',
            ]"
            @click="draftGuardOnly = !draftGuardOnly"
          >
            <Check v-if="draftGuardOnly" class="size-4 text-primary" aria-hidden="true" />
            <span>{{ t('patient.home.guardOnlyChip') }}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            :aria-pressed="draftOtcOnly"
            :class="[
              'min-h-12 gap-1.5 rounded-full px-4 text-xs font-semibold',
              draftOtcOnly
                ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border-border bg-card text-foreground hover:bg-secondary',
            ]"
            @click="draftOtcOnly = !draftOtcOnly"
          >
            <Check v-if="draftOtcOnly" class="size-4 text-primary" aria-hidden="true" />
            <span>{{ t('patient.home.otcOnlyChip') }}</span>
          </Button>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <Label class="text-xs font-semibold text-muted-foreground">
              {{ t('patient.home.cityLabel') }}
            </Label>
            <Select v-model="draftCity">
              <SelectTrigger class="min-h-12 rounded-2xl border-border bg-background">
                <SelectValue :placeholder="t('patient.home.allCities')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__ALL__">{{ t('patient.home.allCities') }}</SelectItem>
                <SelectItem
                  v-for="city in offersQuery.data.value?.cities ?? []"
                  :key="city"
                  :value="city"
                >
                  {{ city }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="flex flex-col gap-1.5">
            <Label class="text-xs font-semibold text-muted-foreground">
              {{ t('patient.home.neighborhoodLabel') }}
            </Label>
            <Select v-model="draftNeighborhood">
              <SelectTrigger class="min-h-12 rounded-2xl border-border bg-background">
                <SelectValue :placeholder="t('patient.home.allNeighborhoods')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__ALL__">{{ t('patient.home.allNeighborhoods') }}</SelectItem>
                <SelectItem
                  v-for="hood in offersQuery.data.value?.neighborhoods ?? []"
                  :key="hood"
                  :value="hood"
                >
                  {{ hood }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 pt-1">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold text-foreground hover:bg-primary-container"
            @click="resetDraftFilters"
          >
            {{ t('patient.home.resetFilters') }}
          </Button>
          <Button
            type="button"
            class="min-h-12 rounded-full text-sm font-semibold"
            @click="applyFilters"
          >
            {{ t('patient.home.applyFilters') }}
          </Button>
        </div>
      </section>
    </div>
  </AppShell>
</template>
