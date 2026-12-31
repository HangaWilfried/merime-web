<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardList, X } from '@lucide/vue'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import * as yup from 'yup'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import type { AdminCatalogItemDto, AdminUpdateMedicineDto } from '@/shared/api/generated/types.gen'
import { AppShell } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  buttonVariants,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  adminCatalogDetailQueryKey,
  AdminError,
  getAdminCatalogMedicine,
  updateAdminCatalogMedicine,
} from '../services/admin-api'

const DOSAGE_UNITS = ['mg', 'g', 'ml', 'µg', 'UI'] as const
const MEDICINE_FORM_KEYS = [
  'gelule',
  'comprime',
  'sirop',
  'sachet',
  'injectable',
  'pommade',
] as const

function splitDosage(dosage: string): { amount: string; unit: string } {
  const trimmed = dosage.trim()
  for (const unit of DOSAGE_UNITS) {
    const suffix = ` ${unit}`
    if (trimmed.toLowerCase().endsWith(suffix.toLowerCase())) {
      return {
        amount: trimmed.slice(0, trimmed.length - suffix.length).trim(),
        unit,
      }
    }
    if (trimmed.toLowerCase().endsWith(unit.toLowerCase()) && trimmed.length > unit.length) {
      return {
        amount: trimmed.slice(0, trimmed.length - unit.length).trim(),
        unit,
      }
    }
  }
  return { amount: trimmed, unit: 'mg' }
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useAdminNavItems()

const medicineId = computed(() => String(route.params.id ?? ''))

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const detailQuery = useQuery({
  queryKey: computed(() => adminCatalogDetailQueryKey(medicineId.value)),
  queryFn: () => getAdminCatalogMedicine(medicineId.value),
  enabled: computed(() => medicineId.value.length > 0),
  retry: false,
})

watch(
  [
    () => sessionQuery.isError.value,
    () => sessionQuery.error.value,
    () => sessionQuery.data.value,
    () => detailQuery.error.value,
  ],
  ([isSessionError, sessionErr, session, detailErr]) => {
    if (
      (isSessionError && sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (detailErr instanceof AdminError && detailErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'session-preparation' })
      return
    }
    if (
      (detailErr instanceof AdminError && detailErr.reason === 'forbidden') ||
      (session && session.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

const isAdmin = computed(() => sessionQuery.data.value?.platformRole === 'ADMIN')
const medicine = computed(() => detailQuery.data.value ?? null)
const isNotFound = computed(
  () => detailQuery.error.value instanceof AdminError && detailQuery.error.value.reason === 'not-found',
)

const formOptions = computed(() =>
  MEDICINE_FORM_KEYS.map((key) => ({
    key,
    label: t(`admin.catalogCreate.forms.${key}`),
  })),
)

const validationSchema = computed(() =>
  yup.object({
    brandName: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .min(2, t('admin.catalogCreate.validation.minLength', { min: 2 }))
      .max(120, t('admin.catalogCreate.validation.maxLength', { max: 120 })),
    dci: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .min(2, t('admin.catalogCreate.validation.minLength', { min: 2 }))
      .max(120, t('admin.catalogCreate.validation.maxLength', { max: 120 })),
    laboratory: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .min(2, t('admin.catalogCreate.validation.minLength', { min: 2 }))
      .max(120, t('admin.catalogCreate.validation.maxLength', { max: 120 })),
    dosageAmount: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .max(50, t('admin.catalogCreate.validation.maxLength', { max: 50 })),
    dosageUnit: yup.string().required(),
    form: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .max(60, t('admin.catalogCreate.validation.maxLength', { max: 60 })),
    packaging: yup
      .string()
      .trim()
      .required(t('admin.catalogCreate.validation.required'))
      .min(2, t('admin.catalogCreate.validation.minLength', { min: 2 }))
      .max(80, t('admin.catalogCreate.validation.maxLength', { max: 80 })),
    requiresPrescription: yup.boolean().required(),
  }),
)

const { defineField, errors, handleSubmit, setValues } = useForm({
  validationSchema,
  initialValues: {
    brandName: '',
    dci: '',
    laboratory: '',
    dosageAmount: '',
    dosageUnit: 'mg',
    form: '',
    packaging: '',
    requiresPrescription: true,
  },
})

const [brandName, brandNameAttrs] = defineField('brandName')
const [dci, dciAttrs] = defineField('dci')
const [laboratory, laboratoryAttrs] = defineField('laboratory')
const [dosageAmount, dosageAmountAttrs] = defineField('dosageAmount')
const [dosageUnit] = defineField('dosageUnit')
const [form] = defineField('form')
const [packaging, packagingAttrs] = defineField('packaging')
const [requiresPrescription] = defineField('requiresPrescription')

watch(
  medicine,
  (item) => {
    if (!item) return
    const { amount, unit } = splitDosage(item.dosage)
    setValues({
      brandName: item.brandName,
      dci: item.dci,
      laboratory: item.laboratory,
      dosageAmount: amount,
      dosageUnit: unit,
      form: item.form,
      packaging: item.packaging,
      requiresPrescription: item.requiresPrescription,
    })
  },
  { immediate: true },
)

const submitError = ref<string | null>(null)
const updatedMedicine = ref<AdminCatalogItemDto | null>(null)
const duplicateDialogOpen = ref(false)
const duplicateMedicine = ref<AdminCatalogItemDto | null>(null)

const updateMutation = useMutation({
  mutationFn: (payload: AdminUpdateMedicineDto) =>
    updateAdminCatalogMedicine(medicineId.value, payload),
  onSuccess: async (saved) => {
    submitError.value = null
    duplicateDialogOpen.value = false
    duplicateMedicine.value = null
    updatedMedicine.value = saved
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog'] }),
      queryClient.invalidateQueries({ queryKey: adminCatalogDetailQueryKey(medicineId.value) }),
    ])
  },
  onError: (error) => {
    if (error instanceof AdminError) {
      if (error.reason === 'unauthenticated') {
        setPostAuthRedirect(route.fullPath)
        void router.replace({ name: 'session-preparation' })
        return
      }
      if (error.reason === 'forbidden') {
        void router.replace({ name: 'profile' })
        return
      }
      if (error.reason === 'conflict') {
        duplicateMedicine.value = error.duplicate ?? null
        duplicateDialogOpen.value = true
        return
      }
    }
    submitError.value = t('admin.catalogEdit.saveFailed')
  },
})

const onSubmit = handleSubmit((values) => {
  submitError.value = null
  updateMutation.mutate({
    brandName: values.brandName.trim(),
    dci: values.dci.trim(),
    dosage: `${values.dosageAmount.trim()} ${values.dosageUnit}`.trim(),
    form: values.form.trim(),
    laboratory: values.laboratory.trim(),
    packaging: values.packaging.trim(),
    requiresPrescription: values.requiresPrescription,
  })
})
</script>

<template>
  <AppShell
    v-if="isAdmin"
    :nav-items="navItems"
    :title="t('admin.catalogEdit.title')"
    hide-mobile-nav
  >
    <template #header>
      <div v-if="updatedMedicine" class="flex min-w-0 items-center">
        <span class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalogCreate.success.headerTitle') }}
        </span>
      </div>
      <div v-else class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-catalog-detail', params: { id: medicineId } }"
          :aria-label="t('admin.catalogDetail.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalogEdit.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <RouterLink
        v-if="updatedMedicine"
        :to="{ name: 'admin-catalog' }"
        :aria-label="t('admin.catalogCreate.success.close')"
        class="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary lg:hidden"
      >
        <X class="size-5" aria-hidden="true" />
      </RouterLink>
    </template>

    <!-- Chargement -->
    <p v-if="detailQuery.isPending.value" class="py-10 text-center text-sm text-muted-foreground">
      {{ t('admin.catalogEdit.loading') }}
    </p>

    <!-- Introuvable / erreur -->
    <div
      v-else-if="detailQuery.isError.value"
      class="mx-auto flex w-full max-w-[390px] flex-col items-center gap-4 py-10 text-center"
    >
      <p class="text-sm text-muted-foreground">
        {{ isNotFound ? t('admin.catalogEdit.notFound') : t('admin.catalogEdit.loadFailed') }}
      </p>
      <div class="flex gap-2">
        <RouterLink
          :to="{ name: 'admin-catalog' }"
          :class="cn(buttonVariants({ variant: 'outline' }), 'rounded-full')"
        >
          {{ t('admin.catalogCreate.back') }}
        </RouterLink>
        <Button
          v-if="!isNotFound"
          type="button"
          class="rounded-full"
          @click="detailQuery.refetch()"
        >
          {{ t('admin.catalogEdit.retry') }}
        </Button>
      </div>
    </div>

    <!-- État succès -->
    <div
      v-else-if="updatedMedicine"
      data-testid="catalog-edit-success"
      class="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-between gap-8 py-4 lg:max-w-lg"
    >
      <div class="flex flex-col items-center gap-4 pt-4 text-center">
        <span
          class="flex size-16 items-center justify-center rounded-full bg-[#D8F3E5] text-[#0A3622]"
        >
          <CheckCircle2 class="size-9" aria-hidden="true" />
        </span>
        <div class="flex flex-col gap-1">
          <h1 class="font-display text-2xl font-bold tracking-tight text-foreground">
            {{ t('admin.catalogEdit.updatedTitle') }}
          </h1>
          <p class="text-sm text-muted-foreground">
            {{ t('admin.catalogEdit.updatedSubtitle') }}
          </p>
        </div>

        <section
          :aria-label="t('admin.catalogEdit.updatedTitle')"
          class="mt-2 w-full divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card text-left"
        >
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.brandRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground tabular-nums">
              {{ updatedMedicine.brandName }} {{ updatedMedicine.dosage }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.dciRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground">
              {{ updatedMedicine.dci }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.formDosageRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground tabular-nums">
              {{ updatedMedicine.form }} · {{ updatedMedicine.dosage }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.statusRow') }}
            </span>
            <Badge
              :class="
                updatedMedicine.isActive
                  ? 'rounded-full bg-[#D8F3E5] text-[#0A3622] hover:bg-[#D8F3E5]'
                  : 'rounded-full bg-secondary text-muted-foreground'
              "
            >
              {{
                updatedMedicine.isActive
                  ? t('admin.catalogEdit.statusActive')
                  : t('admin.catalogEdit.statusArchived')
              }}
            </Badge>
          </div>
        </section>
      </div>

      <RouterLink
        :to="{ name: 'admin-catalog' }"
        :class="cn(buttonVariants({ variant: 'default' }), 'min-h-12 w-full rounded-full')"
      >
        {{ t('admin.catalogCreate.success.backToCatalog') }}
      </RouterLink>
    </div>

    <!-- Formulaire d'édition (Stitch : Admin — Modifier le médicament) -->
    <form
      v-else
      class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-4 lg:max-w-xl"
      novalidate
      @submit.prevent="onSubmit"
    >
      <div class="flex flex-col gap-3.5">
        <div
          v-if="submitError"
          role="alert"
          class="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {{ submitError }}
        </div>

        <FormField
          id="edit-brand-name"
          :label="t('admin.catalogCreate.brandNameLabel')"
          :error="errors.brandName"
        >
          <Input
            id="edit-brand-name"
            v-model="brandName"
            v-bind="brandNameAttrs"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <FormField
          id="edit-dci"
          :label="t('admin.catalogCreate.dciLabel')"
          :error="errors.dci"
        >
          <Input
            id="edit-dci"
            v-model="dci"
            v-bind="dciAttrs"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <FormField
          id="edit-laboratory"
          :label="t('admin.catalogCreate.laboratoryLabel')"
          :error="errors.laboratory"
        >
          <Input
            id="edit-laboratory"
            v-model="laboratory"
            v-bind="laboratoryAttrs"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <div class="grid grid-cols-2 gap-3">
          <FormField
            id="edit-dosage"
            :label="t('admin.catalogCreate.dosageLabel')"
            :error="errors.dosageAmount"
          >
            <div
              class="flex min-h-12 items-center overflow-hidden rounded-2xl border border-input bg-card focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
            >
              <Input
                id="edit-dosage"
                v-model="dosageAmount"
                v-bind="dosageAmountAttrs"
                inputmode="decimal"
                class="min-h-12 min-w-0 flex-1 border-0 bg-transparent px-3 tabular-nums shadow-none focus-visible:ring-0"
              />
              <Select v-model="dosageUnit">
                <SelectTrigger
                  id="edit-dosage-unit"
                  :aria-label="t('admin.catalogCreate.dosageUnitLabel')"
                  class="min-h-12 w-[72px] shrink-0 rounded-none border-0 border-l border-input bg-secondary/70 px-2.5 text-sm font-semibold shadow-none focus:ring-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="unit in DOSAGE_UNITS" :key="unit" :value="unit">
                    {{ unit }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </FormField>

          <FormField
            id="edit-form"
            :label="t('admin.catalogCreate.formLabel')"
            :error="errors.form"
          >
            <Select v-model="form">
              <SelectTrigger
                id="edit-form"
                class="min-h-12 w-full rounded-2xl bg-card px-3.5 text-sm"
              >
                <SelectValue :placeholder="t('admin.catalogCreate.formPlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in formOptions"
                  :key="option.key"
                  :value="option.label"
                >
                  {{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <FormField
          id="edit-packaging"
          :label="t('admin.catalogCreate.packagingLabel')"
          :error="errors.packaging"
        >
          <Input
            id="edit-packaging"
            v-model="packaging"
            v-bind="packagingAttrs"
            class="min-h-12 rounded-2xl bg-card px-3.5 tabular-nums"
          />
        </FormField>

        <!-- Statut de délivrance -->
        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">
            {{ t('admin.catalogCreate.dispensingStatusLabel') }}
          </span>
          <div class="grid grid-cols-2 gap-3">
            <Button
              id="edit-rx-required"
              type="button"
              variant="ghost"
              :aria-pressed="requiresPrescription"
              :class="
                cn(
                  'min-h-11 rounded-full px-3 text-sm font-semibold',
                  requiresPrescription
                    ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                    : 'bg-secondary text-foreground hover:bg-secondary/80',
                )
              "
              @click="requiresPrescription = true"
            >
              <ClipboardList class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ t('admin.catalogCreate.withPrescription') }}</span>
            </Button>

            <Button
              id="edit-rx-free"
              type="button"
              variant="ghost"
              :aria-pressed="!requiresPrescription"
              :class="
                cn(
                  'min-h-11 rounded-full px-3 text-sm font-semibold',
                  !requiresPrescription
                    ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                    : 'bg-secondary text-foreground hover:bg-secondary/80',
                )
              "
              @click="requiresPrescription = false"
            >
              <span>{{ t('admin.catalogCreate.withoutPrescription') }}</span>
            </Button>
          </div>
        </div>
      </div>

      <!-- Barre d'action fixe en bas -->
      <div
        class="sticky bottom-0 z-20 -mx-4 mt-auto grid grid-cols-2 gap-3 border-t border-border bg-background/95 px-4 py-3 lg:static lg:mx-0 lg:mt-4 lg:border-t-0 lg:bg-transparent lg:px-0 lg:py-0"
      >
        <RouterLink
          :to="{ name: 'admin-catalog-detail', params: { id: medicineId } }"
          :class="
            cn(
              buttonVariants({ variant: 'secondary' }),
              'min-h-12 rounded-full text-sm font-semibold',
            )
          "
        >
          {{ t('admin.catalogCreate.cancel') }}
        </RouterLink>
        <Button
          type="submit"
          :disabled="updateMutation.isPending.value"
          class="min-h-12 rounded-full text-sm font-semibold"
        >
          {{
            updateMutation.isPending.value
              ? t('admin.catalogEdit.submitting')
              : t('admin.catalogEdit.submit')
          }}
        </Button>
      </div>
    </form>

    <!-- Modale doublon potentiel -->
    <AlertDialog v-model:open="duplicateDialogOpen">
      <AlertDialogContent class="max-w-[342px] rounded-3xl p-6">
        <AlertDialogHeader class="items-center text-center">
          <div
            class="mx-auto mb-1 flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800"
          >
            <AlertTriangle class="size-6" aria-hidden="true" />
          </div>
          <AlertDialogTitle class="text-center">
            {{ t('admin.catalogCreate.duplicateDialog.title') }}
          </AlertDialogTitle>
          <AlertDialogDescription class="text-center">
            {{ t('admin.catalogCreate.duplicateDialog.description') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div
          v-if="duplicateMedicine"
          class="flex flex-col gap-1 rounded-2xl border border-border bg-secondary/70 p-3.5"
        >
          <span class="text-sm font-semibold text-foreground tabular-nums">
            {{ duplicateMedicine.brandName }} {{ duplicateMedicine.dosage }}
          </span>
          <span class="text-xs text-primary">
            {{ t('admin.catalog.dciLabel', { dci: duplicateMedicine.dci }) }}
          </span>
          <span class="text-xs text-muted-foreground tabular-nums">
            {{ duplicateMedicine.laboratory }} · {{ duplicateMedicine.form }} ·
            {{ duplicateMedicine.packaging }}
          </span>
        </div>

        <AlertDialogFooter class="grid grid-cols-2 gap-3 pt-1 sm:space-x-0">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold"
            @click="duplicateDialogOpen = false"
          >
            {{ t('admin.catalogCreate.duplicateDialog.cancel') }}
          </Button>
          <RouterLink
            :to="
              duplicateMedicine
                ? { name: 'admin-catalog-detail', params: { id: duplicateMedicine.id } }
                : { name: 'admin-catalog' }
            "
            :class="
              cn(
                buttonVariants({ variant: 'default' }),
                'min-h-12 rounded-full text-sm font-semibold',
              )
            "
            @click="duplicateDialogOpen = false"
          >
            {{ t('admin.catalogCreate.duplicateDialog.viewRecord') }}
          </RouterLink>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
