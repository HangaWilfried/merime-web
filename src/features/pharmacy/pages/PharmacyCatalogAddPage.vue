<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, CheckCircle2, Search } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import type { CatalogMedicineOptionDto } from '@/shared/api/generated/types.gen'
import { Badge, Button, Card, Input, Label, StatusToast } from '@/shared/ui'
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
const quantityOnHand = ref('10')
const lowStockThreshold = ref('5')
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
    const parsedPrice = Number.parseInt(priceFcfa.value, 10)
    const parsedQty = Number.parseInt(quantityOnHand.value, 10)
    const parsedThreshold = Number.parseInt(lowStockThreshold.value, 10)

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      throw new Error(t('pharmacy.catalog.errors.invalidPrice'))
    }
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      throw new Error(t('pharmacy.catalog.errors.invalidQuantity'))
    }
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      throw new Error(t('pharmacy.catalog.errors.invalidThreshold'))
    }

    return addPharmacyInventoryItem(pharmacyId.value, {
      medicineId: selectedMedicine.value.id,
      priceFcfa: parsedPrice,
      quantityOnHand: parsedQty,
      lowStockThreshold: parsedThreshold,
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
  <div class="min-h-screen bg-background flex flex-col">
    <header class="sticky top-0 z-20 border-b border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
        <RouterLink
          :to="pharmacyId ? { name: 'pharmacy-catalog', params: { pharmacyId } } : { name: 'profile' }"
          class="inline-flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-secondary transition-colors shrink-0"
          :aria-label="t('pharmacy.catalog.backToCatalog')"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="font-display text-lg font-bold text-foreground truncate">
          {{ t('pharmacy.catalog.addTitle') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-5">
      <section class="space-y-3">
        <h2 class="text-sm font-semibold text-foreground">
          {{ t('pharmacy.catalog.addForm.step1Title') }}
        </h2>

        <Card v-if="selectedMedicine" class="p-4 flex items-start justify-between gap-3 border-primary/40">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-1.5 text-xs font-medium text-primary">
              <CheckCircle2 class="size-4" aria-hidden="true" />
              <span>{{ t('pharmacy.catalog.addForm.selectedLabel') }}</span>
            </div>
            <p class="font-semibold text-foreground truncate">
              {{ selectedMedicine.brandName }}
            </p>
            <p class="text-sm text-muted-foreground truncate">
              {{ selectedMedicine.dci }} · {{ selectedMedicine.packaging }}
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" @click="selectedMedicine = null">
            {{ t('pharmacy.catalog.addForm.changeSelection') }}
          </Button>
        </Card>

        <template v-else>
          <div class="relative">
            <Search
              class="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              v-model="searchTerm"
              type="search"
              class="pl-9"
              :placeholder="t('pharmacy.catalog.addForm.searchCentralPlaceholder')"
              :aria-label="t('pharmacy.catalog.addForm.searchCentralPlaceholder')"
            />
          </div>

          <p v-if="trimmedSearch.length < 2" class="text-xs text-muted-foreground">
            {{ t('pharmacy.catalog.addForm.searchCentralPrompt') }}
          </p>

          <p v-else-if="centralSearchQuery.isPending.value" class="text-sm text-muted-foreground">
            {{ t('pharmacy.catalog.loading') }}
          </p>

          <p
            v-else-if="(centralSearchQuery.data.value?.items.length ?? 0) === 0"
            class="text-sm text-muted-foreground"
          >
            {{ t('pharmacy.catalog.addForm.noCentralResults') }}
          </p>

          <ul v-else class="space-y-2">
            <li v-for="option in centralSearchQuery.data.value?.items ?? []" :key="option.id">
              <Button
                type="button"
                variant="outline"
                :disabled="option.alreadyInInventory"
                class="w-full h-auto p-3.5 justify-between items-start text-left gap-3"
                @click="chooseMedicine(option)"
              >
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="font-semibold text-foreground truncate">
                    {{ option.brandName }}
                  </div>
                  <div class="text-xs text-muted-foreground truncate">
                    {{ option.dci }} · {{ option.form }} · {{ option.packaging }}
                  </div>
                </div>
                <Badge v-if="option.alreadyInInventory" variant="secondary" class="shrink-0">
                  {{ t('pharmacy.catalog.addForm.alreadyInInventory') }}
                </Badge>
                <Badge v-else-if="option.requiresPrescription" variant="warning" class="shrink-0">
                  {{ t('pharmacy.catalog.prescriptionBadge') }}
                </Badge>
              </Button>
            </li>
          </ul>
        </template>
      </section>

      <section class="space-y-3">
        <h2 class="text-sm font-semibold text-foreground">
          {{ t('pharmacy.catalog.addForm.step2Title') }}
        </h2>

        <Card class="p-4 space-y-4">
          <div class="space-y-1.5">
            <Label for="add-price">{{ t('pharmacy.catalog.fields.priceFcfa') }}</Label>
            <Input
              id="add-price"
              v-model="priceFcfa"
              type="number"
              min="0"
              inputmode="numeric"
              placeholder="2850"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="add-qty">{{ t('pharmacy.catalog.fields.quantityOnHand') }}</Label>
              <Input
                id="add-qty"
                v-model="quantityOnHand"
                type="number"
                min="0"
                inputmode="numeric"
              />
            </div>

            <div class="space-y-1.5">
              <Label for="add-threshold">{{ t('pharmacy.catalog.fields.lowStockThreshold') }}</Label>
              <Input
                id="add-threshold"
                v-model="lowStockThreshold"
                type="number"
                min="0"
                inputmode="numeric"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <Label for="add-ref">{{ t('pharmacy.catalog.fields.internalRef') }}</Label>
            <Input
              id="add-ref"
              v-model="internalRef"
              type="text"
              :placeholder="t('pharmacy.catalog.fields.internalRefPlaceholder')"
            />
          </div>

          <p v-if="formError" class="text-sm text-destructive">
            {{ formError }}
          </p>
        </Card>
      </section>
    </main>

    <footer class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <Button
          type="button"
          class="w-full h-11 rounded-xl"
          :disabled="addMutation.isPending.value"
          @click="handleSubmit"
        >
          {{
            addMutation.isPending.value
              ? t('pharmacy.catalog.actions.adding')
              : t('pharmacy.catalog.actions.addCta')
          }}
        </Button>
      </div>
    </footer>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
