<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Archive, ArchiveRestore, ArrowLeft, CheckCircle2, Pencil } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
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
  Card,
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  adminCatalogDetailQueryKey,
  AdminError,
  archiveAdminCatalogMedicine,
  getAdminCatalogMedicine,
  reactivateAdminCatalogMedicine,
} from '../services/admin-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useAdminNavItems()

const medicineId = computed(() => String(route.params.id ?? ''))

const bottomSheetClass =
  'max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-[390px] max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-5 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100'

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

const formattedDate = computed(() => {
  if (!medicine.value) return ''
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(medicine.value.createdAt))
})

const archiveDialogOpen = ref(false)
const actionError = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

function handleActionAuthError(error: unknown): boolean {
  if (error instanceof AdminError) {
    if (error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'session-preparation' })
      return true
    }
    if (error.reason === 'forbidden') {
      void router.replace({ name: 'profile' })
      return true
    }
  }
  return false
}

const archiveMutation = useMutation({
  mutationFn: () => archiveAdminCatalogMedicine(medicineId.value),
  onSuccess: async (updated) => {
    actionError.value = null
    archiveDialogOpen.value = false
    queryClient.setQueryData(adminCatalogDetailQueryKey(medicineId.value), updated)
    toastMessage.value = t('admin.catalogDetail.archivedToast')
    await queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'list'] })
  },
  onError: (error) => {
    if (!handleActionAuthError(error)) {
      actionError.value = t('admin.catalogDetail.actionFailed')
    }
  },
})

const reactivateMutation = useMutation({
  mutationFn: () => reactivateAdminCatalogMedicine(medicineId.value),
  onSuccess: async (updated) => {
    actionError.value = null
    queryClient.setQueryData(adminCatalogDetailQueryKey(medicineId.value), updated)
    toastMessage.value = t('admin.catalogDetail.reactivatedToast')
    await queryClient.invalidateQueries({ queryKey: ['admin', 'catalog', 'list'] })
  },
  onError: (error) => {
    if (!handleActionAuthError(error)) {
      actionError.value = t('admin.catalogDetail.actionFailed')
    }
  },
})
</script>

<template>
  <AppShell v-if="isAdmin" :nav-items="navItems" :title="t('admin.catalogDetail.title')">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-catalog' }"
          :aria-label="t('admin.catalogDetail.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.catalogDetail.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <Badge
        v-if="medicine"
        data-testid="medicine-status-pill"
        :class="
          medicine.isActive
            ? 'rounded-full bg-[#D8F3E5] text-[#0A3622] hover:bg-[#D8F3E5]'
            : 'rounded-full border border-border bg-secondary text-muted-foreground'
        "
      >
        {{
          medicine.isActive
            ? t('admin.catalogDetail.statusActive')
            : t('admin.catalogDetail.statusArchived')
        }}
      </Badge>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-5 lg:max-w-2xl" aria-live="polite">
      <p v-if="detailQuery.isPending.value" class="py-10 text-center text-sm text-muted-foreground">
        {{ t('admin.catalogDetail.loading') }}
      </p>

      <div
        v-else-if="detailQuery.isError.value || !medicine"
        class="flex flex-col items-center gap-4 py-10 text-center"
      >
        <p class="text-sm text-muted-foreground">
          {{ isNotFound ? t('admin.catalogDetail.notFound') : t('admin.catalogDetail.loadFailed') }}
        </p>
        <div class="flex gap-2">
          <RouterLink
            :to="{ name: 'admin-catalog' }"
            :class="cn(buttonVariants({ variant: 'outline' }), 'rounded-full')"
          >
            {{ t('admin.catalogDetail.back') }}
          </RouterLink>
          <Button v-if="!isNotFound" type="button" class="rounded-full" @click="detailQuery.refetch()">
            {{ t('admin.catalogDetail.retry') }}
          </Button>
        </div>
      </div>

      <template v-else>
        <!-- Toast feedback -->
        <div
          v-if="toastMessage"
          role="status"
          class="inline-flex items-center gap-2 rounded-2xl bg-[#D8F3E5] px-4 py-2.5 text-sm font-semibold text-[#0A3622]"
        >
          <CheckCircle2 class="size-4 shrink-0" aria-hidden="true" />
          <span>{{ toastMessage }}</span>
        </div>

        <div
          v-if="actionError"
          role="alert"
          class="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {{ actionError }}
        </div>

        <!-- Bandeau d'état archivé (Stitch : Admin — Détail du médicament (Archivé)) -->
        <div
          v-if="!medicine.isActive"
          data-testid="medicine-archived-banner"
          class="flex items-start gap-3 rounded-2xl border border-border bg-[#FEF3C7]/70 p-3.5"
        >
          <Archive class="mt-0.5 size-5 shrink-0 text-[#5C3D00]" aria-hidden="true" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <p class="text-xs font-semibold text-[#5C3D00]">
              {{ t('admin.catalogDetail.archivedBannerTitle') }}
            </p>
            <p class="text-xs text-foreground">
              {{ t('admin.catalogDetail.archivedBannerDescription') }}
            </p>
          </div>
        </div>

        <!-- Identité & caractéristiques -->
        <Card
          :aria-label="t('admin.catalogDetail.cardLabel')"
          class="flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col gap-1">
              <h2 class="text-lg font-semibold text-foreground tabular-nums">
                {{ medicine.brandName }} {{ medicine.dosage }}
              </h2>
              <p class="text-sm text-primary">
                {{ t('admin.catalog.dciLabel', { dci: medicine.dci }) }}
              </p>
            </div>
            <Badge v-if="medicine.requiresPrescription" variant="warning" class="shrink-0">
              {{ t('admin.catalog.prescriptionBadge') }}
            </Badge>
          </div>

          <div class="flex flex-col gap-2.5 border-t border-border pt-3">
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">
                {{ t('admin.catalogDetail.laboratoryLabel') }}
              </span>
              <span class="text-right text-sm font-medium text-foreground">
                {{ medicine.laboratory }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">
                {{ t('admin.catalogDetail.dosageLabel') }}
              </span>
              <span class="text-sm font-medium text-foreground tabular-nums">
                {{ medicine.dosage }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">
                {{ t('admin.catalogDetail.formLabel') }}
              </span>
              <span class="text-sm font-medium text-foreground">
                {{ medicine.form }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">
                {{ t('admin.catalogDetail.packagingLabel') }}
              </span>
              <span class="text-right text-sm font-medium text-foreground tabular-nums">
                {{ medicine.packaging }}
              </span>
            </div>
          </div>
        </Card>

        <!-- Présence sur le réseau (stats) -->
        <section
          :aria-label="t('admin.catalogDetail.statsLabel')"
          data-testid="medicine-stats-grid"
          class="grid grid-cols-3 gap-2.5"
        >
          <div class="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3">
            <span class="text-base font-semibold text-foreground tabular-nums">0</span>
            <span class="text-xs text-muted-foreground">
              {{ t('admin.catalogDetail.pharmaciesCountLabel') }}
            </span>
          </div>
          <div class="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3">
            <span class="text-base font-semibold text-foreground tabular-nums">0</span>
            <span class="text-xs text-muted-foreground">
              {{ t('admin.catalogDetail.reservationsCountLabel') }}
            </span>
          </div>
          <div class="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3">
            <span class="text-sm font-semibold text-foreground tabular-nums">
              {{ formattedDate }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{
                medicine.isActive
                  ? t('admin.catalogDetail.addedOnLabel')
                  : t('admin.catalogDetail.archivedOnLabel')
              }}
            </span>
          </div>
        </section>

        <!-- Actions d'administration -->
        <section class="flex flex-col gap-2.5 pt-1">
          <template v-if="medicine.isActive">
            <RouterLink
              :to="{ name: 'admin-catalog-edit', params: { id: medicine.id } }"
              :class="
                cn(
                  buttonVariants({ variant: 'default' }),
                  'min-h-12 w-full gap-2 rounded-full text-sm font-semibold',
                )
              "
            >
              <Pencil class="size-5" aria-hidden="true" />
              <span>{{ t('admin.catalogDetail.editBtn') }}</span>
            </RouterLink>

            <Button
              type="button"
              variant="destructive"
              class="h-auto min-h-12 w-full gap-2 rounded-full bg-error-container px-5 py-3 text-sm font-semibold text-error hover:bg-error-container hover:opacity-90"
              @click="archiveDialogOpen = true"
            >
              <Archive class="size-5" aria-hidden="true" />
              <span>{{ t('admin.catalogDetail.archiveBtn') }}</span>
            </Button>
          </template>

          <template v-else>
            <Button
              type="button"
              :disabled="reactivateMutation.isPending.value"
              class="min-h-12 w-full gap-2 rounded-full text-sm font-semibold"
              @click="reactivateMutation.mutate()"
            >
              <ArchiveRestore class="size-4" aria-hidden="true" />
              <span>{{ t('admin.catalogDetail.reactivateBtn') }}</span>
            </Button>

            <RouterLink
              :to="{ name: 'admin-catalog-edit', params: { id: medicine.id } }"
              :class="
                cn(
                  buttonVariants({ variant: 'secondary' }),
                  'min-h-12 w-full gap-2 rounded-full text-sm font-semibold',
                )
              "
            >
              <Pencil class="size-4" aria-hidden="true" />
              <span>{{ t('admin.catalogDetail.editArchivedBtn') }}</span>
            </RouterLink>
          </template>
        </section>
      </template>
    </div>

    <!-- Bottom Sheet : Confirmer l'archivage -->
    <AlertDialog v-model:open="archiveDialogOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-3xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader class="text-left">
          <AlertDialogTitle>
            {{
              t('admin.catalogDetail.archiveSheetTitle', {
                name: medicine ? `${medicine.brandName} ${medicine.dosage}` : '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ t('admin.catalogDetail.archiveSheetDescription') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter class="grid grid-cols-2 gap-3 sm:space-x-0">
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 rounded-full text-sm font-semibold"
            :disabled="archiveMutation.isPending.value"
            @click="archiveDialogOpen = false"
          >
            {{ t('admin.catalogDetail.cancel') }}
          </Button>
          <Button
            type="button"
            variant="destructive"
            class="min-h-12 rounded-full text-sm font-semibold"
            :disabled="archiveMutation.isPending.value"
            @click="archiveMutation.mutate()"
          >
            {{ t('admin.catalogDetail.confirmArchive') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
