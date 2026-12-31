<script setup lang="ts">
import { ArrowLeft, MapPin, Phone } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { Badge, Button, Card } from '@/shared/ui'
import { getPublicPharmacyDetail } from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))

const detailQuery = useQuery({
  queryKey: computed(() => ['patient-pharmacy-detail', pharmacyId.value]),
  queryFn: () => getPublicPharmacyDetail(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
})

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}
</script>

<template>
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="{ name: 'patient-home' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('patient.pharmacyDetail.backToHome')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ detailQuery.data.value?.name ?? t('patient.brand') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-4">
      <div v-if="detailQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('patient.pharmacyDetail.loading') }}
      </div>

      <Card v-else-if="detailQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">{{ t('patient.pharmacyDetail.notFound') }}</p>
        <Button type="button" variant="outline" @click="detailQuery.refetch()">
          {{ t('patient.pharmacyDetail.retry') }}
        </Button>
      </Card>

      <template v-else-if="detailQuery.data.value">
        <Card class="p-4 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <Badge v-if="detailQuery.data.value.isOnGuardNow" variant="warning">
              {{ t('patient.home.onGuard') }}
            </Badge>
            <Badge :variant="detailQuery.data.value.isOpenNow ? 'success' : 'secondary'">
              {{
                detailQuery.data.value.isOpenNow
                  ? t('patient.home.openNow')
                  : t('patient.home.closedNow')
              }}
            </Badge>
          </div>

          <div class="space-y-1.5 text-sm text-muted-foreground">
            <p class="flex items-center gap-2">
              <MapPin class="size-4 shrink-0" aria-hidden="true" />
              <span>
                {{ detailQuery.data.value.neighborhood }}, {{ detailQuery.data.value.city }} ·
                {{ detailQuery.data.value.landmark }}
              </span>
            </p>
            <p class="flex items-center gap-2 tabular-nums">
              <Phone class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ detailQuery.data.value.counterPhone }}</span>
            </p>
          </div>
        </Card>

        <section class="space-y-3">
          <h2 class="font-semibold text-base text-foreground">
            {{ t('patient.pharmacyDetail.productsTitle') }}
          </h2>

          <Card v-if="detailQuery.data.value.products.length === 0" class="p-6 text-center text-sm text-muted-foreground">
            {{ t('patient.pharmacyDetail.emptyProducts') }}
          </Card>

          <ul v-else class="space-y-3">
            <li v-for="product in detailQuery.data.value.products" :key="product.inventoryItemId">
              <Card class="p-4 flex items-center justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <Badge v-if="product.requiresPrescription" variant="warning">
                      {{ t('patient.home.prescriptionBadge') }}
                    </Badge>
                  </div>
                  <h3 class="font-semibold text-sm text-foreground truncate">
                    {{ product.brandName }}
                  </h3>
                  <p class="text-xs text-muted-foreground truncate">
                    {{ product.dci }} · {{ product.packaging }}
                  </p>
                  <p class="text-xs font-semibold text-primary tabular-nums">
                    {{ formatPrice(product.priceFcfa) }} ·
                    {{ t('patient.home.availableCount', { count: product.quantityAvailable }) }}
                  </p>
                </div>

                <RouterLink
                  :to="{
                    name: 'patient-reserve',
                    params: {
                      pharmacyId: detailQuery.data.value.id,
                      inventoryItemId: product.inventoryItemId,
                    },
                  }"
                  class="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {{ t('patient.pharmacyDetail.reserveAction') }}
                </RouterLink>
              </Card>
            </li>
          </ul>
        </section>
      </template>
    </main>
  </div>
</template>
