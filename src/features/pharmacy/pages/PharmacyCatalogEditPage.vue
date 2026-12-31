<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, ShieldCheck, Trash2 } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  Input,
  Label,
  StatusToast,
} from '@/shared/ui'
import {
  getPharmacyInventoryItem,
  PharmacyError,
  removePharmacyInventoryItem,
  updatePharmacyInventoryItem,
} from '../services/pharmacy-api'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const itemId = computed(() => String(route.params.itemId ?? ''))

const priceFcfa = ref('')
const quantityOnHand = ref('')
const lowStockThreshold = ref('')
const internalRef = ref('')
const formError = ref<string | null>(null)
const deleteDialogOpen = ref(false)
const toastMessage = ref<string | null>(null)

const itemQuery = useQuery({
  queryKey: computed(() => ['pharmacy-inventory-item', pharmacyId.value, itemId.value]),
  queryFn: async () => {
    try {
      return await getPharmacyInventoryItem(pharmacyId.value, itemId.value)
    } catch (error) {
      if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
        await router.replace({ name: 'login' })
      }
      throw error
    }
  },
  enabled: computed(() => pharmacyId.value.length > 0 && itemId.value.length > 0),
})

watch(
  () => itemQuery.data.value,
  (item) => {
    if (!item) return
    priceFcfa.value = String(item.priceFcfa)
    quantityOnHand.value = String(item.quantityOnHand)
    lowStockThreshold.value = String(item.lowStockThreshold)
    internalRef.value = item.internalRef ?? ''
  },
  { immediate: true },
)

const updateMutation = useMutation({
  mutationFn: async () => {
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

    return updatePharmacyInventoryItem(pharmacyId.value, itemId.value, {
      priceFcfa: parsedPrice,
      quantityOnHand: parsedQty,
      lowStockThreshold: parsedThreshold,
      internalRef: internalRef.value.trim(),
    })
  },
  onSuccess: async () => {
    formError.value = null
    toastMessage.value = t('pharmacy.catalog.toasts.updated')
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pharmacy-inventory', pharmacyId.value] }),
      queryClient.invalidateQueries({
        queryKey: ['pharmacy-inventory-item', pharmacyId.value, itemId.value],
      }),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] }),
    ])
  },
  onError: (error) => {
    if (error instanceof PharmacyError) {
      if (error.reason === 'stock-below-reserved') {
        formError.value = t('pharmacy.catalog.errors.belowReserved')
        return
      }
      formError.value = t('pharmacy.catalog.errors.actionFailed')
      return
    }
    formError.value =
      error instanceof Error ? error.message : t('pharmacy.catalog.errors.actionFailed')
  },
})

const deleteMutation = useMutation({
  mutationFn: async () => {
    await removePharmacyInventoryItem(pharmacyId.value, itemId.value)
  },
  onSuccess: async () => {
    deleteDialogOpen.value = false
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
    deleteDialogOpen.value = false
    if (error instanceof PharmacyError && error.reason === 'conflict') {
      formError.value = t('pharmacy.catalog.errors.hasReservedStock')
      return
    }
    formError.value = t('pharmacy.catalog.errors.actionFailed')
  },
})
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
          {{ t('pharmacy.catalog.editTitle') }}
        </h1>
      </div>
    </header>

    <main class="flex-1 mx-auto w-full max-w-2xl px-4 py-4 space-y-4">
      <div v-if="itemQuery.isPending.value" class="py-12 text-center text-sm text-muted-foreground">
        {{ t('pharmacy.catalog.loading') }}
      </div>

      <Card v-else-if="itemQuery.isError.value" class="p-6 text-center space-y-3">
        <p class="text-sm text-destructive">{{ t('pharmacy.catalog.unavailableError') }}</p>
        <Button type="button" variant="outline" @click="itemQuery.refetch()">
          {{ t('pharmacy.catalog.retry') }}
        </Button>
      </Card>

      <template v-else-if="itemQuery.data.value">
        <Card class="p-4 space-y-2 bg-secondary/40">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 text-xs font-medium text-primary">
              <ShieldCheck class="size-4" aria-hidden="true" />
              <span>{{ t('pharmacy.catalog.editForm.managedByMerimeTitle') }}</span>
            </div>
            <Badge v-if="itemQuery.data.value.requiresPrescription" variant="warning">
              {{ t('pharmacy.catalog.prescriptionBadge') }}
            </Badge>
          </div>
          <h2 class="font-semibold text-base text-foreground">
            {{ itemQuery.data.value.brandName }}
          </h2>
          <p class="text-sm text-muted-foreground">
            {{ itemQuery.data.value.dci }} · {{ itemQuery.data.value.form }} · {{ itemQuery.data.value.packaging }}
          </p>
          <p class="text-xs text-muted-foreground">
            {{ t('pharmacy.catalog.editForm.managedByMerimeHint') }}
          </p>
        </Card>

        <Card class="p-4 space-y-4">
          <div class="grid grid-cols-3 gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.catalog.quantities.onHand') }}
              </span>
              <span class="font-semibold text-foreground tabular-nums">
                {{ itemQuery.data.value.quantityOnHand }}
              </span>
            </div>
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.catalog.quantities.reserved') }}
              </span>
              <span class="font-semibold text-foreground tabular-nums">
                {{ itemQuery.data.value.quantityReserved }}
              </span>
            </div>
            <div>
              <span class="block text-muted-foreground">
                {{ t('pharmacy.catalog.quantities.available') }}
              </span>
              <span class="font-semibold text-primary tabular-nums">
                {{ itemQuery.data.value.quantityAvailable }}
              </span>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label for="edit-price">{{ t('pharmacy.catalog.fields.priceFcfa') }}</Label>
            <Input id="edit-price" v-model="priceFcfa" type="number" min="0" inputmode="numeric" />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <Label for="edit-qty">{{ t('pharmacy.catalog.fields.quantityOnHand') }}</Label>
              <Input
                id="edit-qty"
                v-model="quantityOnHand"
                type="number"
                :min="itemQuery.data.value.quantityReserved"
                inputmode="numeric"
              />
            </div>

            <div class="space-y-1.5">
              <Label for="edit-threshold">{{ t('pharmacy.catalog.fields.lowStockThreshold') }}</Label>
              <Input
                id="edit-threshold"
                v-model="lowStockThreshold"
                type="number"
                min="0"
                inputmode="numeric"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <Label for="edit-ref">{{ t('pharmacy.catalog.fields.internalRef') }}</Label>
            <Input
              id="edit-ref"
              v-model="internalRef"
              type="text"
              :placeholder="t('pharmacy.catalog.fields.internalRefPlaceholder')"
            />
          </div>

          <p v-if="formError" class="text-sm text-destructive">
            {{ formError }}
          </p>
        </Card>

        <Card class="p-4 border-destructive/30 space-y-3">
          <div class="space-y-1">
            <h3 class="text-sm font-semibold text-destructive">
              {{ t('pharmacy.catalog.editForm.dangerZoneTitle') }}
            </h3>
            <p class="text-xs text-muted-foreground">
              {{ t('pharmacy.catalog.editForm.dangerZoneHint') }}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            class="w-full text-destructive border-destructive/40 hover:bg-destructive/10"
            @click="deleteDialogOpen = true"
          >
            <Trash2 class="size-4 mr-2" aria-hidden="true" />
            {{ t('pharmacy.catalog.actions.deleteItem') }}
          </Button>
        </Card>
      </template>
    </main>

    <footer class="sticky bottom-0 z-20 border-t border-border bg-surface">
      <div class="mx-auto max-w-2xl px-4 py-3">
        <Button
          type="button"
          class="w-full h-11 rounded-xl"
          :disabled="updateMutation.isPending.value || itemQuery.isPending.value"
          @click="updateMutation.mutate()"
        >
          {{
            updateMutation.isPending.value
              ? t('pharmacy.catalog.actions.saving')
              : t('pharmacy.catalog.actions.saveChanges')
          }}
        </Button>
      </div>
    </footer>

    <AlertDialog
      :open="deleteDialogOpen"
      @update:open="(open) => { deleteDialogOpen = open }"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t('pharmacy.catalog.editForm.deleteConfirmTitle') }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{
              t('pharmacy.catalog.editForm.deleteConfirmDescription', {
                name: itemQuery.data.value?.brandName ?? '',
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
            @click="deleteMutation.mutate()"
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
