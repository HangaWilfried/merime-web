<script setup lang="ts">
import { CheckCircle2, Cross, MapPin, Search, SlidersHorizontal } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppShell } from '@/shared/layout'
import { Badge, Button, Card, Input } from '@/shared/ui'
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
const navItems = usePatientNavItems()

const searchQuery = ref('')
const selectedCity = ref('__ALL__')
const selectedNeighborhood = ref('__ALL__')
const guardOnly = ref(false)
const otcOnly = ref(false)
const showFilters = ref(false)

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

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function resetFilters() {
  selectedCity.value = '__ALL__'
  selectedNeighborhood.value = '__ALL__'
  guardOnly.value = false
  otcOnly.value = false
}
</script>

<template>
  <AppShell :title="t('patient.brand')" :nav-items="navItems">
    <div class="mx-auto w-full max-w-2xl space-y-5 px-4 py-5">
      <section class="space-y-1">
        <h1 class="font-display text-2xl font-bold text-foreground">
          {{ t('patient.home.title') }}
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ t('patient.home.subtitle') }}
        </p>
      </section>

      <section class="space-y-3">
        <div class="flex items-center gap-2">
          <div class="relative flex-1">
            <Search
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              v-model="searchQuery"
              type="search"
              class="pl-9"
              :placeholder="t('patient.home.searchPlaceholder')"
              :aria-label="t('patient.home.searchPlaceholder')"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            :aria-expanded="showFilters"
            @click="showFilters = !showFilters"
          >
            <SlidersHorizontal class="size-4 mr-1.5" aria-hidden="true" />
            <span>{{ t('patient.home.filtersButton') }}</span>
          </Button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            class="rounded-full"
            :variant="guardOnly ? 'default' : 'outline'"
            @click="guardOnly = !guardOnly"
          >
            {{ t('patient.home.guardOnlyChip') }}
          </Button>
          <Button
            type="button"
            size="sm"
            class="rounded-full"
            :variant="otcOnly ? 'default' : 'outline'"
            @click="otcOnly = !otcOnly"
          >
            {{ t('patient.home.otcOnlyChip') }}
          </Button>
          <RouterLink
            :to="{ name: 'patient-guard' }"
            class="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            <Cross class="size-3.5" aria-hidden="true" />
            <span>{{ t('patient.home.guardShortcut') }}</span>
          </RouterLink>
        </div>

        <Card v-if="showFilters" class="p-4 space-y-3">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select v-model="selectedCity">
              <SelectTrigger>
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

            <Select v-model="selectedNeighborhood">
              <SelectTrigger>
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
          <div class="flex justify-end">
            <Button type="button" size="sm" variant="ghost" @click="resetFilters">
              {{ t('patient.home.resetFilters') }}
            </Button>
          </div>
        </Card>
      </section>

      <div v-if="offersQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.home.loading') }}
      </div>

      <Card v-else-if="offersQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">{{ t('patient.home.errorTitle') }}</p>
        <Button type="button" variant="outline" @click="offersQuery.refetch()">
          {{ t('patient.home.retry') }}
        </Button>
      </Card>

      <Card
        v-else-if="
          offersQuery.data.value &&
          !offersQuery.data.value.unlocked &&
          offersQuery.data.value.availableOffersCount > 0
        "
        class="p-6 text-center space-y-5"
      >
        <div class="flex flex-col items-center gap-3">
          <span class="inline-flex size-12 items-center justify-center rounded-full bg-success-container text-on-success-container">
            <CheckCircle2 class="size-6" aria-hidden="true" />
          </span>
          <div class="space-y-1">
            <h2 class="font-display text-lg font-bold text-foreground">
              {{ t('patient.unlock.availableTitle') }}
            </h2>
            <p class="text-sm text-muted-foreground">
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
          class="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 tabular-nums"
        >
          {{ t('patient.unlock.payButton') }}
        </RouterLink>
      </Card>

      <Card v-else-if="(offersQuery.data.value?.items.length ?? 0) === 0" class="p-8 text-center space-y-2">
        <p class="font-semibold text-foreground">{{ t('patient.home.emptyTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ t('patient.home.emptyDescription') }}</p>
      </Card>

      <ul v-else class="space-y-3">
        <li v-for="offer in offersQuery.data.value?.items ?? []" :key="offer.inventoryItemId">
          <Card class="p-4 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <Badge v-if="offer.isOnGuardNow" variant="warning">
                    {{ t('patient.home.onGuard') }}
                  </Badge>
                  <Badge v-else :variant="offer.isOpenNow ? 'success' : 'secondary'">
                    {{ offer.isOpenNow ? t('patient.home.openNow') : t('patient.home.closedNow') }}
                  </Badge>
                  <Badge v-if="offer.requiresPrescription" variant="warning">
                    {{ t('patient.home.prescriptionBadge') }}
                  </Badge>
                </div>
                <h2 class="font-semibold text-base text-foreground truncate">
                  {{ offer.brandName }}
                </h2>
                <p class="text-xs text-muted-foreground truncate">
                  {{ offer.dci }} · {{ offer.packaging }}
                </p>
              </div>
              <span class="font-bold text-primary tabular-nums shrink-0">
                {{ formatPrice(offer.priceFcfa) }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-1 min-w-0 truncate">
                <MapPin class="size-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ offer.pharmacyName }} · {{ offer.neighborhood }}, {{ offer.city }}</span>
              </span>
              <span class="shrink-0 font-medium text-foreground tabular-nums">
                {{ t('patient.home.availableCount', { count: offer.quantityAvailable }) }}
              </span>
            </div>

            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-border">
              <RouterLink
                :to="{ name: 'patient-pharmacy', params: { pharmacyId: offer.pharmacyId } }"
                class="inline-flex h-10 items-center justify-center rounded-full border border-input bg-background px-3 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                {{ t('patient.home.viewPharmacy') }}
              </RouterLink>
              <RouterLink
                :to="{
                  name: 'patient-reserve',
                  params: { pharmacyId: offer.pharmacyId, inventoryItemId: offer.inventoryItemId },
                }"
                class="inline-flex h-10 items-center justify-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {{ t('patient.home.reserveButton') }}
              </RouterLink>
            </div>
          </Card>
        </li>
      </ul>
    </div>
  </AppShell>
</template>
