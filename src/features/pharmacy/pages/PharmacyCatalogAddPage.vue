<script setup lang="ts">
import { ArrowLeft, Search } from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { CatalogMedicineOptionDto } from '@/shared/api/generated/types.gen'
import { Button, Input, Label, StatusToast } from '@/shared/ui'
import {
  addPharmacyInventoryItem,
  PharmacyError,
  searchCentralCatalogForPharmacy,
} from '../services/pharmacy-api'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const searchTerm = ref('')
const selectedMedicine = ref<CatalogMedicineOptionDto | null>(null)
const priceFcfa = ref('')
const quantityOnHand = ref('')
const internalRef = ref('')
const formError = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const trimmedSearch = computed(() => searchTerm.value.trim())

const centralSearchQuery = useQuery({
  queryKey: computed(() => ['pharmacy-central-search', pharmacyId.value, trimmedSearch.value]),
  queryFn: async () => {
    try {
      return await searchCentralCatalogForPharmacy(pharmacyId.value, trimmedSearch.value)
    } catch (error) {
      if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => pharmacyId.value.length > 0 && trimmedSearch.value.length >= 2),
})

const addMutation = useMutation({
  mutationFn: async () => {
    if (!selectedMedicine.value) {
      throw new Error(t('pharmacy.catalog.errors.selectMedicine'))
    }
    const normalizedPrice = priceFcfa.value.replace(/\s+/g, '')
    const parsedPrice = Number.parseInt(normalizedPrice, 10)
    const parsedQty = Number.parseInt(quantityOnHand.value, 10)

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      throw new Error(t('pharmacy.catalog.errors.invalidPrice'))
    }
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      throw new Error(t('pharmacy.catalog.errors.invalidQuantity'))
    }

    return addPharmacyInventoryItem(pharmacyId.value, {
      medicineId: selectedMedicine.value.id,
      priceFcfa: parsedPrice,
      quantityOnHand: parsedQty,
      lowStockThreshold: 5,
      internalRef: internalRef.value.trim() || undefined,
    })
  },
  onSuccess: async () => {
    formError.value = null
    toastMessage.value = t('pharmacy.catalog.toasts.added')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
    ])
    await router.push({
      name: 'pharmacy-catalog',
      params: { pharmacyId: pharmacyId.value },
    })
  },
  onError: (error) => {
    if (error instanceof PharmacyError) {
      if (error.reason === 'conflict') {
        formError.value = t('pharmacy.catalog.errors.alreadyExists')
        return
      }
      formError.value = t('pharmacy.catalog.errors.actionFailed')
      return
    }
    formError.value =
      error instanceof Error ? error.message : t('pharmacy.catalog.errors.actionFailed')
  },
})

function chooseMedicine(medicine: CatalogMedicineOptionDto) {
  if (medicine.alreadyInInventory) return
  selectedMedicine.value = medicine
  formError.value = null
}

function handleSubmit() {
  formError.value = null
  addMutation.mutate()
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl">
    <!-- Top App Bar Stitch (Ajouter à l'inventaire) -->
    <header class="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/95 px-4 py-3">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-catalog', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.catalog.backToCatalog')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-base font-semibold text-foreground">
        {{ t('pharmacy.catalog.addTitle') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col gap-5 px-4 py-4">
      <!-- Étape 1 : Sélection depuis le catalogue centralisé -->
      <section class="flex flex-col gap-2">
        <span class="text-sm font-semibold text-foreground">
          {{ t('pharmacy.catalog.addForm.step1Title') }}
        </span>

        <div
          class="flex h-12 w-full items-center rounded-2xl border border-border bg-card px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        >
          <Search class="mr-2 size-5 shrink-0 text-primary" aria-hidden="true" />
          <Input
            id="catalog-pick-search"
            v-model="searchTerm"
            type="search"
            class="h-full min-h-0 w-full min-w-0 border-0 bg-transparent p-0 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
            :placeholder="t('pharmacy.catalog.addForm.searchCentralPlaceholder')"
            :aria-label="t('pharmacy.catalog.addForm.searchCentralPlaceholder')"
          />
        </div>

        <template v-if="trimmedSearch.length >= 2">
          <p v-if="centralSearchQuery.isPending.value" class="py-2 text-xs text-muted-foreground">
            {{ t('pharmacy.catalog.loading') }}
          </p>

          <p
            v-else-if="(centralSearchQuery.data.value?.items.length ?? 0) === 0"
            class="py-2 text-xs text-muted-foreground"
          >
            {{ t('pharmacy.catalog.addForm.noCentralResults') }}
          </p>

          <div v-else class="flex flex-col gap-1.5">
            <Button
              v-for="option in centralSearchQuery.data.value?.items ?? []"
              :key="option.id"
              type="button"
              variant="outline"
              :disabled="option.alreadyInInventory"
              :aria-pressed="selectedMedicine?.id === option.id"
              :class="[
                'h-auto w-full flex-col items-stretch gap-1 whitespace-normal break-words rounded-2xl p-3 text-left transition-colors',
                selectedMedicine?.id === option.id
                  ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                  : 'border-border bg-card text-foreground hover:border-primary hover:bg-card',
              ]"
              @click="chooseMedicine(option)"
            >
              <div class="flex items-start justify-between gap-2">
                <span class="min-w-0 flex-1 break-words text-sm font-semibold">
                  {{ option.brandName }}
                </span>
                <span
                  v-if="option.alreadyInInventory"
                  class="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground"
                >
                  {{ t('pharmacy.catalog.addForm.alreadyInInventory') }}
                </span>
                <span
                  v-else-if="option.requiresPrescription"
                  class="shrink-0 rounded-full bg-warning-container px-2 py-0.5 text-xs font-semibold text-on-warning-container"
                >
                  {{ t('pharmacy.catalog.prescriptionBadge') }}
                </span>
              </div>
              <span class="break-words text-xs font-normal text-muted-foreground">
                {{ option.dci }} · {{ option.laboratory }} · {{ option.form }} · {{ option.packaging }}
              </span>
            </Button>
          </div>
        </template>
      </section>

      <!-- Étape 2 : Données propres à l'officine -->
      <form
        id="inventory-add-form"
        class="flex flex-col gap-3"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <span class="text-sm font-semibold text-foreground">
          {{ t('pharmacy.catalog.addForm.step2Title') }}
        </span>

        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1">
            <Label for="med-price" class="text-xs font-semibold text-muted-foreground">
              {{ t('pharmacy.catalog.fields.priceFcfa') }}
            </Label>
            <Input
              id="med-price"
              v-model="priceFcfa"
              type="text"
              inputmode="numeric"
              placeholder="2 850"
              class="h-12 min-h-0 rounded-2xl border-border bg-card px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div class="flex flex-col gap-1">
            <Label for="med-qty" class="text-xs font-semibold text-muted-foreground">
              {{ t('pharmacy.catalog.fields.quantityOnHand') }}
            </Label>
            <Input
              id="med-qty"
              v-model="quantityOnHand"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="24"
              class="h-12 min-h-0 rounded-2xl border-border bg-card px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div class="flex flex-col gap-1">
          <Label for="med-ref" class="text-xs font-semibold text-muted-foreground">
            {{ t('pharmacy.catalog.fields.internalRef') }}
          </Label>
          <Input
            id="med-ref"
            v-model="internalRef"
            type="text"
            :placeholder="t('pharmacy.catalog.fields.internalRefPlaceholder')"
            class="h-12 min-h-0 rounded-2xl border-border bg-card px-4 py-2 text-sm"
          />
        </div>

        <p v-if="formError" class="text-sm text-destructive" role="alert">
          {{ formError }}
        </p>
      </form>
    </main>

    <!-- Bouton pilule fixe en bas Stitch -->
    <footer class="sticky bottom-0 z-20 border-t border-border bg-background/95 px-4 py-3">
      <Button
        type="submit"
        form="inventory-add-form"
        class="min-h-12 w-full rounded-full px-4 text-sm font-semibold"
        :disabled="addMutation.isPending.value"
      >
        {{
          addMutation.isPending.value
            ? t('pharmacy.catalog.actions.adding')
            : t('pharmacy.catalog.actions.addCta')
        }}
      </Button>
    </footer>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
