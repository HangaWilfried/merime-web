<script setup lang="ts">
import { MapPin, Phone, Search } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AppShell } from '@/shared/layout'
import { Badge, Button, Card, Input } from '@/shared/ui'
import { usePatientNavItems } from '../lib/patient-nav'
import { listGuardPharmacies } from '../services/patient-api'

const { t } = useI18n()
const navItems = usePatientNavItems()
const searchQuery = ref('')

const guardQuery = useQuery({
  queryKey: computed(() => ['patient-guard-pharmacies', searchQuery.value.trim()]),
  queryFn: () =>
    listGuardPharmacies({
      q: searchQuery.value.trim() || undefined,
    }),
})
</script>

<template>
  <AppShell :title="t('patient.guard.title')" :nav-items="navItems">
    <div class="mx-auto w-full max-w-2xl space-y-5 px-4 py-5">
      <section class="space-y-1">
        <h1 class="font-display text-2xl font-bold text-foreground">
          {{ t('patient.guard.title') }}
        </h1>
        <p class="text-sm text-muted-foreground">
          {{ t('patient.guard.subtitle') }}
        </p>
      </section>

      <div class="relative">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          v-model="searchQuery"
          type="search"
          class="pl-9"
          :placeholder="t('patient.guard.searchPlaceholder')"
          :aria-label="t('patient.guard.searchPlaceholder')"
        />
      </div>

      <div v-if="guardQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.guard.loading') }}
      </div>

      <Card v-else-if="guardQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">{{ t('patient.home.errorTitle') }}</p>
        <Button type="button" variant="outline" @click="guardQuery.refetch()">
          {{ t('patient.guard.retry') }}
        </Button>
      </Card>

      <Card v-else-if="(guardQuery.data.value?.items.length ?? 0) === 0" class="p-8 text-center space-y-2">
        <p class="font-semibold text-foreground">{{ t('patient.guard.emptyTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ t('patient.guard.emptyDescription') }}</p>
      </Card>

      <ul v-else class="space-y-3">
        <li v-for="pharmacy in guardQuery.data.value?.items ?? []" :key="pharmacy.id">
          <Card class="p-4 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <Badge :variant="pharmacy.isOnGuardNow ? 'warning' : 'secondary'">
                  {{
                    pharmacy.isOnGuardNow
                      ? t('patient.guard.onGuardNow')
                      : t('patient.guard.guardPlanned')
                  }}
                </Badge>
                <h2 class="font-semibold text-base text-foreground truncate">
                  {{ pharmacy.name }}
                </h2>
                <p class="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ pharmacy.neighborhood }}, {{ pharmacy.city }} · {{ pharmacy.landmark }}</span>
                </p>
              </div>
            </div>

            <div class="flex items-center justify-between gap-3 text-xs text-muted-foreground pt-2 border-t border-border">
              <span class="inline-flex items-center gap-1 tabular-nums">
                <Phone class="size-3.5" aria-hidden="true" />
                <span>{{ pharmacy.counterPhone }}</span>
              </span>
              <RouterLink
                :to="{ name: 'patient-pharmacy', params: { pharmacyId: pharmacy.id } }"
                class="font-semibold text-primary hover:underline"
              >
                {{ t('patient.guard.viewPharmacy') }}
              </RouterLink>
            </div>
          </Card>
        </li>
      </ul>
    </div>
  </AppShell>
</template>
