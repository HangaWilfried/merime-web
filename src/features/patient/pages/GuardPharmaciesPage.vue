<script setup lang="ts">
import { Check, Navigation, Phone, SlidersHorizontal, X } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppShell } from '@/shared/layout'
import { Button, Card, Label } from '@/shared/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { usePatientNavItems } from '../lib/patient-nav'
import { listGuardPharmacies } from '../services/patient-api'

const { t } = useI18n()
const navItems = usePatientNavItems()

const selectedCity = ref('__ALL__')
const selectedNeighborhood = ref('__ALL__')
const onlyActiveNow = ref(false)

const isFiltersOpen = ref(false)
const draftCity = ref('__ALL__')
const draftNeighborhood = ref('__ALL__')
const draftOnlyActiveNow = ref(false)

const guardQuery = useQuery({
  queryKey: computed(() => [
    'patient-guard-pharmacies',
    selectedCity.value,
    selectedNeighborhood.value,
  ]),
  queryFn: () =>
    listGuardPharmacies({
      city: selectedCity.value !== '__ALL__' ? selectedCity.value : undefined,
      neighborhood:
        selectedNeighborhood.value !== '__ALL__' ? selectedNeighborhood.value : undefined,
    }),
})

const pharmacies = computed(() => {
  const items = guardQuery.data.value?.items ?? []
  if (!onlyActiveNow.value) return items
  return items.filter((item) => item.isOnGuardNow)
})

const hasActiveFilters = computed(
  () =>
    selectedCity.value !== '__ALL__' ||
    selectedNeighborhood.value !== '__ALL__' ||
    onlyActiveNow.value,
)

function openFiltersSheet() {
  draftCity.value = selectedCity.value
  draftNeighborhood.value = selectedNeighborhood.value
  draftOnlyActiveNow.value = onlyActiveNow.value
  isFiltersOpen.value = true
}

function closeFiltersSheet() {
  isFiltersOpen.value = false
}

function applyFilters() {
  selectedCity.value = draftCity.value
  selectedNeighborhood.value = draftNeighborhood.value
  onlyActiveNow.value = draftOnlyActiveNow.value
  isFiltersOpen.value = false
}

function resetDraftFilters() {
  draftCity.value = '__ALL__'
  draftNeighborhood.value = '__ALL__'
  draftOnlyActiveNow.value = false
}

function buildDirectionsUrl(name: string, neighborhood: string, city: string): string {
  const query = encodeURIComponent(`${name}, ${neighborhood}, ${city}`)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}
</script>

<template>
  <AppShell :nav-items="navItems">
    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col lg:max-w-2xl">
      <!-- Header Stitch Pharmacies de garde -->
      <div class="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-2 bg-background/95 px-4 py-3 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-0">
        <h1 class="text-xl font-semibold text-foreground">
          {{ t('patient.guard.title') }}
        </h1>
        <Button
          type="button"
          variant="outline"
          size="icon"
          :aria-label="t('patient.guard.filterLabel')"
          :aria-expanded="isFiltersOpen"
          aria-haspopup="dialog"
          :class="[
            'min-h-12 min-w-12 shrink-0 rounded-full',
            hasActiveFilters
              ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
              : 'border-border bg-card text-foreground hover:bg-secondary',
          ]"
          @click="openFiltersSheet"
        >
          <SlidersHorizontal class="size-5" aria-hidden="true" />
        </Button>
      </div>

      <!-- Loading -->
      <div v-if="guardQuery.isPending.value" class="flex flex-col gap-3 pt-1">
        <div
          v-for="idx in 3"
          :key="idx"
          role="progressbar"
          aria-busy="true"
          class="animate-pulse rounded-2xl border border-border bg-card p-4 space-y-3"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2 w-2/3">
              <div class="h-5 w-4/5 rounded-full bg-secondary" />
              <div class="h-4 w-3/5 rounded-full bg-secondary" />
            </div>
            <div class="h-6 w-24 rounded-full bg-secondary" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="h-12 rounded-full bg-secondary" />
            <div class="h-12 rounded-full bg-secondary" />
          </div>
        </div>
      </div>

      <!-- Error -->
      <Card
        v-else-if="guardQuery.isError.value"
        class="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <p class="text-sm text-destructive">{{ t('patient.home.errorTitle') }}</p>
        <Button type="button" variant="outline" class="min-h-12 rounded-full px-6" @click="guardQuery.refetch()">
          {{ t('patient.guard.retry') }}
        </Button>
      </Card>

      <!-- Empty -->
      <Card
        v-else-if="pharmacies.length === 0"
        class="mt-2 flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <p class="text-base font-semibold text-foreground">{{ t('patient.guard.emptyTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ t('patient.guard.emptyDescription') }}</p>
      </Card>

      <!-- Liste des pharmacies de garde -->
      <section v-else :aria-label="t('patient.guard.title')" class="flex flex-col gap-3 pt-1">
        <article
          v-for="pharmacy in pharmacies"
          :key="pharmacy.id"
          class="relative flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 pt-11"
        >
          <span
            class="absolute right-4 top-3 inline-flex items-center rounded-full bg-success-container px-2.5 py-1 text-xs font-semibold text-on-success-container"
          >
            {{
              pharmacy.isOnGuardNow
                ? t('patient.guard.onGuardNow')
                : t('patient.guard.guardPlanned')
            }}
          </span>

          <RouterLink
            :to="{ name: 'patient-pharmacy', params: { pharmacyId: pharmacy.id } }"
            class="block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <h2 class="text-base font-semibold text-foreground break-words">
              {{ pharmacy.name }}
            </h2>
            <p class="mt-0.5 text-sm text-muted-foreground break-words">
              {{ pharmacy.landmark ? `${pharmacy.landmark}, ` : '' }}{{ pharmacy.neighborhood }}, {{ pharmacy.city }}
            </p>
          </RouterLink>

          <div class="grid grid-cols-2 gap-2">
            <a
              :href="buildDirectionsUrl(pharmacy.name, pharmacy.neighborhood, pharmacy.city)"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Navigation class="size-4" aria-hidden="true" />
              <span>{{ t('patient.guard.directions') }}</span>
            </a>
            <a
              :href="`tel:${pharmacy.counterPhone}`"
              class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Phone class="size-4" aria-hidden="true" />
              <span>{{ t('patient.guard.call') }}</span>
            </a>
          </div>
        </article>
      </section>
    </div>

    <!-- Bottom Sheet Filtres Pharmacies de garde (Stitch rounded-t-3xl) -->
    <div
      v-if="isFiltersOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="closeFiltersSheet"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="duty-filters-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-2 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div class="flex items-center justify-between gap-3">
          <h2 id="duty-filters-title" class="text-xl font-semibold text-foreground">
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

        <div class="flex flex-col gap-1.5">
          <Label class="text-sm font-semibold text-muted-foreground">
            {{ t('patient.home.cityLabel') }}
          </Label>
          <Select v-model="draftCity">
            <SelectTrigger class="min-h-[52px] rounded-2xl border-border bg-background px-4">
              <SelectValue :placeholder="t('patient.home.allCities')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__ALL__">{{ t('patient.home.allCities') }}</SelectItem>
              <SelectItem
                v-for="city in guardQuery.data.value?.cities ?? []"
                :key="city"
                :value="city"
              >
                {{ city }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="flex flex-col gap-1.5">
          <Label class="text-sm font-semibold text-muted-foreground">
            {{ t('patient.home.neighborhoodLabel') }}
          </Label>
          <Select v-model="draftNeighborhood">
            <SelectTrigger class="min-h-[52px] rounded-2xl border-border bg-background px-4">
              <SelectValue :placeholder="t('patient.home.allNeighborhoods')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__ALL__">{{ t('patient.home.allNeighborhoods') }}</SelectItem>
              <SelectItem
                v-for="hood in guardQuery.data.value?.neighborhoods ?? []"
                :key="hood"
                :value="hood"
              >
                {{ hood }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold text-muted-foreground">
            {{ t('patient.guard.scheduleGroupLabel') }}
          </h3>
          <div class="flex flex-wrap gap-2" role="group" :aria-label="t('patient.guard.scheduleGroupLabel')">
            <Button
              type="button"
              variant="outline"
              :aria-pressed="draftOnlyActiveNow"
              :class="[
                'min-h-12 gap-1.5 rounded-full px-4 text-xs font-semibold',
                draftOnlyActiveNow
                  ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                  : 'border-border bg-card text-foreground hover:bg-secondary',
              ]"
              @click="draftOnlyActiveNow = !draftOnlyActiveNow"
            >
              <Check v-if="draftOnlyActiveNow" class="size-4 text-primary" aria-hidden="true" />
              <span>{{ t('patient.guard.schedule24h') }}</span>
            </Button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 pt-1">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold text-primary hover:bg-primary-container"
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
