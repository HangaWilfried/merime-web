<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardList, X } from '@lucide/vue'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import * as yup from 'yup'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import type { AdminCatalogItemDto, AdminCreateMedicineDto } from '@/shared/api/generated/types.gen'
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
import { AdminError, createAdminCatalogMedicine } from '../services/admin-api'

const DOSAGE_UNITS = ['mg', 'g', 'ml', 'µg', 'UI'] as const
const MEDICINE_FORM_KEYS = [
  'gelule',
  'comprime',
  'sirop',
  'sachet',
  'injectable',
  'pommade',
] as const

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useAdminNavItems()

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

watch(
  [() => sessionQuery.isError.value, () => sessionQuery.error.value, () => sessionQuery.data.value],
  ([isError, error, session]) => {
    if (isError && error instanceof SessionError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'session-preparation' })
      return
    }
    if (session && session.platformRole !== 'ADMIN') {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

const isAdmin = computed(() => sessionQuery.data.value?.platformRole === 'ADMIN')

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

const { defineField, errors, handleSubmit, resetForm } = useForm({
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

const submitError = ref<string | null>(null)
const createdMedicine = ref<AdminCatalogItemDto | null>(null)
const duplicateDialogOpen = ref(false)
const duplicateMedicine = ref<AdminCatalogItemDto | null>(null)

const createMutation = useMutation({
  mutationFn: (payload: AdminCreateMedicineDto) => createAdminCatalogMedicine(payload),
  onSuccess: async (medicine) => {
    submitError.value = null
    duplicateDialogOpen.value = false
    duplicateMedicine.value = null
    createdMedicine.value = medicine
    await queryClient.invalidateQueries({ queryKey: ['admin', 'catalog'] })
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
    submitError.value = t('admin.catalogCreate.saveFailed')
  },
})

const onSubmit = handleSubmit((values) => {
  submitError.value = null
  createMutation.mutate({
    brandName: values.brandName.trim(),
    dci: values.dci.trim(),
    dosage: `${values.dosageAmount.trim()} ${values.dosageUnit}`.trim(),
    form: values.form.trim(),
    laboratory: values.laboratory.trim(),
    packaging: values.packaging.trim(),
    requiresPrescription: values.requiresPrescription,
  })
})

function handleCancelDuplicate() {
  duplicateDialogOpen.value = false
}

function handleAddAnother() {
  createdMedicine.value = null
  submitError.value = null
  resetForm()
}
</script>

<template>
  <AppShell
    v-if="isAdmin"
    :nav-items="navItems"
    :title="t('admin.catalogCreate.title')"
    hide-mobile-nav
  >
    <template #header>
      <div v-if="createdMedicine" class="flex min-w-0 items-center">
        <span class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalogCreate.success.headerTitle') }}
        </span>
      </div>
      <div v-else class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-catalog' }"
          :aria-label="t('admin.catalogCreate.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalogCreate.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <RouterLink
        v-if="createdMedicine"
        :to="{ name: 'admin-catalog' }"
        :aria-label="t('admin.catalogCreate.success.close')"
        class="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary lg:hidden"
      >
        <X class="size-5" aria-hidden="true" />
      </RouterLink>
    </template>

    <!-- État succès (Stitch : Admin — Médicament enregistré) -->
    <div
      v-if="createdMedicine"
      data-testid="catalog-create-success"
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
            {{ t('admin.catalogCreate.success.title') }}
          </h1>
          <p class="text-sm text-muted-foreground">
            {{ t('admin.catalogCreate.success.subtitle') }}
          </p>
        </div>

        <section
          :aria-label="t('admin.catalogCreate.success.title')"
          class="mt-2 w-full divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card text-left"
        >
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.brandRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground tabular-nums">
              {{ createdMedicine.brandName }} {{ createdMedicine.dosage }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.dciRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground">
              {{ createdMedicine.dci }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.formDosageRow') }}
            </span>
            <span class="text-sm font-semibold text-foreground tabular-nums">
              {{ createdMedicine.form }} · {{ createdMedicine.dosage }}
            </span>
          </div>
          <div class="flex items-center justify-between gap-3 p-4">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.catalogCreate.success.statusRow') }}
            </span>
            <Badge class="rounded-full bg-[#D8F3E5] text-[#0A3622] hover:bg-[#D8F3E5]">
              {{ t('admin.catalogCreate.success.statusActive') }}
            </Badge>
          </div>
        </section>
      </div>

      <div class="flex flex-col gap-2.5">
        <RouterLink
          :to="{ name: 'admin-catalog' }"
          :class="cn(buttonVariants({ variant: 'default' }), 'min-h-12 w-full rounded-full')"
        >
          {{ t('admin.catalogCreate.success.backToCatalog') }}
        </RouterLink>
        <Button
          type="button"
          variant="outline"
          class="min-h-12 w-full rounded-full bg-card text-primary"
          @click="handleAddAnother"
        >
          {{ t('admin.catalogCreate.success.addAnother') }}
        </Button>
      </div>
    </div>

    <!-- Formulaire de création (Stitch : Admin — Ajouter un médicament) -->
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
          id="catalog-brand-name"
          :label="t('admin.catalogCreate.brandNameLabel')"
          :error="errors.brandName"
        >
          <Input
            id="catalog-brand-name"
            v-model="brandName"
            v-bind="brandNameAttrs"
            :placeholder="t('admin.catalogCreate.brandNamePlaceholder')"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <FormField
          id="catalog-dci"
          :label="t('admin.catalogCreate.dciLabel')"
          :error="errors.dci"
        >
          <Input
            id="catalog-dci"
            v-model="dci"
            v-bind="dciAttrs"
            :placeholder="t('admin.catalogCreate.dciPlaceholder')"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <FormField
          id="catalog-laboratory"
          :label="t('admin.catalogCreate.laboratoryLabel')"
          :error="errors.laboratory"
        >
          <Input
            id="catalog-laboratory"
            v-model="laboratory"
            v-bind="laboratoryAttrs"
            :placeholder="t('admin.catalogCreate.laboratoryPlaceholder')"
            class="min-h-12 rounded-2xl bg-card px-3.5"
          />
        </FormField>

        <!-- Ligne 2 colonnes : Dosage + Unité | Forme -->
        <div class="grid grid-cols-2 gap-3">
          <FormField
            id="catalog-dosage"
            :label="t('admin.catalogCreate.dosageLabel')"
            :error="errors.dosageAmount"
          >
            <div
              class="flex min-h-12 items-center overflow-hidden rounded-2xl border border-input bg-card focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
            >
              <Input
                id="catalog-dosage"
                v-model="dosageAmount"
                v-bind="dosageAmountAttrs"
                inputmode="decimal"
                :placeholder="t('admin.catalogCreate.dosagePlaceholder')"
                class="min-h-12 min-w-0 flex-1 border-0 bg-transparent px-3 tabular-nums shadow-none focus-visible:ring-0"
              />
              <Select v-model="dosageUnit">
                <SelectTrigger
                  id="catalog-dosage-unit"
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
            id="catalog-form"
            :label="t('admin.catalogCreate.formLabel')"
            :error="errors.form"
          >
            <Select v-model="form">
              <SelectTrigger
                id="catalog-form"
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
          id="catalog-packaging"
          :label="t('admin.catalogCreate.packagingLabel')"
          :error="errors.packaging"
        >
          <Input
            id="catalog-packaging"
            v-model="packaging"
            v-bind="packagingAttrs"
            :placeholder="t('admin.catalogCreate.packagingPlaceholder')"
            class="min-h-12 rounded-2xl bg-card px-3.5 tabular-nums"
          />
        </FormField>

        <!-- Statut de délivrance (2 chips pill) -->
        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">
            {{ t('admin.catalogCreate.dispensingStatusLabel') }}
          </span>
          <div class="grid grid-cols-2 gap-3">
            <Button
              id="catalog-rx-required"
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
              id="catalog-rx-free"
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
          :to="{ name: 'admin-catalog' }"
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
          :disabled="createMutation.isPending.value"
          class="min-h-12 rounded-full text-sm font-semibold"
        >
          {{
            createMutation.isPending.value
              ? t('admin.catalogCreate.submitting')
              : t('admin.catalogCreate.submit')
          }}
        </Button>
      </div>
    </form>

    <!-- Boîte d'alerte M3 : Doublon potentiel détecté -->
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
            @click="handleCancelDuplicate"
          >
            {{ t('admin.catalogCreate.duplicateDialog.cancel') }}
          </Button>
          <RouterLink
            :to="{
              name: 'admin-catalog',
              query: duplicateMedicine ? { search: duplicateMedicine.brandName } : undefined,
            }"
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
