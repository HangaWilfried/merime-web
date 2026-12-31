<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Ban,
  CheckCircle2,
  MapPin,
  Phone,
  User,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import type { AdminSuspendPharmacyDto } from '@/shared/api/generated/types.gen'
import { AppShell } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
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
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  adminDashboardQueryKey,
  AdminError,
  adminPharmaciesQueryKey,
  adminPharmacyDetailQueryKey,
  getAdminPharmacyDetail,
  reactivateAdminPharmacy,
  reviewAdminPharmacyDocument,
  suspendAdminPharmacy,
} from '../services/admin-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useAdminNavItems()

const pharmacyId = computed(() => String(route.params.id ?? ''))

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const detailQuery = useQuery({
  queryKey: computed(() => adminPharmacyDetailQueryKey(pharmacyId.value)),
  queryFn: () => getAdminPharmacyDetail(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const pharmacy = computed(() => detailQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const loadError = computed(() => {
  const err = detailQuery.error.value
  if (!err) return ''
  if (err instanceof AdminError && err.reason === 'not-found') {
    return t('admin.pharmacyDetail.notFound')
  }
  return t('admin.pharmacyDetail.loadFailed')
})

const suspendSheetOpen = ref(false)
const reactivateSheetOpen = ref(false)
const selectedSuspendCode = ref<AdminSuspendPharmacyDto['reasonCode']>('EXPIRED_LICENSE')
const customSuspendReason = ref('')
const actionError = ref('')

const bottomSheetClass =
  'max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-[390px] max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-5 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100'

const suspensionReasonCodes: readonly AdminSuspendPharmacyDto['reasonCode'][] = [
  'EXPIRED_LICENSE',
  'NON_COMPLIANT_STOCK',
  'REPEATED_COMPLAINTS',
  'OTHER',
]

function formatCameroonPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '')
  if (digits.startsWith('237') && digits.length === 12) {
    const national = digits.slice(3)
    return `+237 ${national.slice(0, 1)} ${national.slice(1, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`
  }
  return rawPhone
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso))
}

function formatJoinedMonth(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    month: 'short',
    year: '2-digit',
  }).format(new Date(iso))
}

const suspensionReasonLabel = computed(() => {
  const detail = pharmacy.value
  if (!detail?.suspensionReasonCode) return ''
  if (detail.suspensionReasonCode === 'OTHER' && detail.suspensionCustomReason) {
    return detail.suspensionCustomReason
  }
  return t(`admin.pharmacyDetail.suspensionReasons.${detail.suspensionReasonCode}`)
})

function handleActionError(error: unknown): boolean {
  if (error instanceof AdminError && error.reason === 'unauthenticated') {
    setPostAuthRedirect(route.fullPath)
    void router.replace({ name: 'login' })
    return true
  }
  if (error instanceof AdminError && error.reason === 'forbidden') {
    void router.replace({ name: 'profile' })
    return true
  }
  return false
}

async function invalidateAfterModeration(): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: adminDashboardQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminPharmaciesQueryKey({}) }),
    queryClient.invalidateQueries({ queryKey: adminPharmacyDetailQueryKey(pharmacyId.value) }),
  ])
}

const suspendMutation = useMutation({
  mutationFn: () =>
    suspendAdminPharmacy(pharmacyId.value, {
      reasonCode: selectedSuspendCode.value,
      ...(selectedSuspendCode.value === 'OTHER'
        ? { customReason: customSuspendReason.value.trim() }
        : {}),
    }),
  onSuccess: async () => {
    suspendSheetOpen.value = false
    await invalidateAfterModeration()
  },
  onError: (error) => {
    if (!handleActionError(error)) {
      actionError.value = t('admin.pharmacyDetail.actionFailed')
    }
  },
})

const reactivateMutation = useMutation({
  mutationFn: () => reactivateAdminPharmacy(pharmacyId.value),
  onSuccess: async () => {
    reactivateSheetOpen.value = false
    await invalidateAfterModeration()
  },
  onError: (error) => {
    if (!handleActionError(error)) {
      actionError.value = t('admin.pharmacyDetail.actionFailed')
    }
  },
})

const reviewDocumentMutation = useMutation({
  mutationFn: (input: { documentId: string; status: 'APPROVED' | 'REJECTED' }) =>
    reviewAdminPharmacyDocument(pharmacyId.value, input.documentId, {
      status: input.status,
    }),
  onSuccess: async () => {
    await Promise.all([
      invalidateAfterModeration(),
      queryClient.invalidateQueries({ queryKey: ['pharmacy-dossier', pharmacyId.value] }),
    ])
  },
  onError: (error) => {
    if (!handleActionError(error)) {
      actionError.value = t('admin.pharmacyDetail.actionFailed')
    }
  },
})

function openSuspendSheet(): void {
  actionError.value = ''
  selectedSuspendCode.value = 'EXPIRED_LICENSE'
  customSuspendReason.value = ''
  suspendSheetOpen.value = true
}

function goBack(): void {
  const previousPath = typeof window !== 'undefined' ? window.history.state?.back : null
  if (typeof previousPath === 'string' && previousPath.startsWith('/admin')) {
    router.back()
    return
  }
  void router.push({ name: 'admin-pharmacies' })
}

watch(
  () => [sessionQuery.error.value, detailQuery.error.value, user.value] as const,
  ([sessionErr, detailErr, currentUser]) => {
    if (
      (sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (detailErr instanceof AdminError && detailErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    if (
      (detailErr instanceof AdminError && detailErr.reason === 'forbidden') ||
      (currentUser && currentUser.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

async function retryDetail(): Promise<void> {
  await detailQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('admin.pharmacyDetail.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="t('admin.pharmacyDetail.back')"
          class="-ml-2 size-11 shrink-0 rounded-full text-foreground"
          @click="goBack"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </Button>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.pharmacyDetail.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <Badge
        v-if="pharmacy"
        :variant="pharmacy.status === 'ACTIVE' ? 'success' : 'destructive'"
        class="whitespace-nowrap"
      >
        {{ t(`admin.pending.statuses.${pharmacy.status}`) }}
      </Badge>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-4 lg:max-w-3xl" aria-live="polite">
      <p v-if="detailQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.pharmacyDetail.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryDetail">
          {{ t('admin.pharmacyDetail.retry') }}
        </Button>
      </div>

      <template v-else-if="pharmacy">
        <!-- Bandeau si suspendue -->
        <div
          v-if="pharmacy.status === 'SUSPENDED'"
          role="status"
          class="flex items-start gap-3 rounded-2xl border border-error/30 bg-error-container/70 p-4"
        >
          <Ban class="mt-0.5 size-5 shrink-0 text-error" aria-hidden="true" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <p class="text-sm font-semibold text-error tabular-nums">
              {{
                pharmacy.suspendedAt
                  ? t('admin.pharmacyDetail.suspendedOn', {
                      date: formatShortDate(pharmacy.suspendedAt),
                    })
                  : t('admin.pharmacyDetail.suspendedDefaultTitle')
              }}
            </p>
            <p class="text-xs text-foreground">
              <template v-if="suspensionReasonLabel">
                {{ t('admin.pharmacyDetail.suspendedReasonPrefix', { reason: suspensionReasonLabel }) }}
              </template>
              {{ t('admin.pharmacyDetail.suspendedImpact') }}
            </p>
          </div>
        </div>

        <!-- Identité & coordonnées -->
        <Card class="flex flex-col gap-4 rounded-2xl p-5">
          <div class="flex flex-col gap-1">
            <h2 class="text-lg font-semibold text-foreground">
              {{ pharmacy.name }}
            </h2>
            <p class="text-xs text-muted-foreground tabular-nums">
              {{ t('admin.pharmacyDetail.onpcLabel', { number: pharmacy.onpcNumber }) }}
            </p>
          </div>

          <div class="flex flex-col gap-2.5 border-t border-border pt-3">
            <div class="flex items-center gap-2.5 text-sm text-foreground">
              <User class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{{ t('admin.pharmacyDetail.pharmacistLabel', { name: pharmacy.pharmacistName }) }}</span>
            </div>
            <div class="flex items-center gap-2.5 text-sm text-foreground">
              <MapPin class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{{ pharmacy.city }} · {{ pharmacy.neighborhood }}, {{ pharmacy.landmark }}</span>
            </div>
            <div class="flex items-center gap-2.5 text-sm text-foreground">
              <Phone class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="tabular-nums">{{ formatCameroonPhone(pharmacy.counterPhone) }}</span>
            </div>
          </div>
        </Card>

        <!-- Activité -->
        <section class="grid grid-cols-3 gap-3">
          <Card class="flex flex-col gap-1 rounded-2xl p-4">
            <span class="text-base font-semibold text-foreground tabular-nums">
              {{ pharmacy.productsCount }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{ t('admin.pharmacyDetail.productsLabel') }}
            </span>
          </Card>
          <Card class="flex flex-col gap-1 rounded-2xl p-4">
            <span class="text-base font-semibold text-foreground tabular-nums">
              {{ pharmacy.reservations30d }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{ t('admin.pharmacyDetail.reservationsLabel') }}
            </span>
          </Card>
          <Card class="flex flex-col gap-1 rounded-2xl p-4">
            <span class="text-sm font-semibold text-foreground capitalize tabular-nums">
              {{ formatJoinedMonth(pharmacy.createdAt) }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{ t('admin.pharmacyDetail.registeredLabel') }}
            </span>
          </Card>
        </section>

        <!-- Équipe & agrément -->
        <Card class="flex items-center justify-between gap-3 rounded-2xl p-4">
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="text-sm font-semibold text-foreground">
              {{ t('admin.pharmacyDetail.teamTitle') }}
            </span>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ t('admin.pharmacyDetail.membersSummary', pharmacy.membersCount) }}
              <template v-if="pharmacy.verifiedAt">
                · {{ t('admin.pharmacyDetail.verifiedOn', { date: formatShortDate(pharmacy.verifiedAt) }) }}
              </template>
            </span>
          </div>
          <BadgeCheck class="size-5 shrink-0 text-primary" aria-hidden="true" />
        </Card>

        <!-- Pièces justificatives -->
        <Card
          v-if="pharmacy.documents && pharmacy.documents.length > 0"
          class="flex flex-col gap-3 rounded-2xl p-4"
        >
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('admin.pharmacyDetail.documentsTitle') }}
          </h2>
          <div class="divide-y divide-border">
            <div
              v-for="doc in pharmacy.documents"
              :key="doc.id"
              class="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="flex min-w-0 flex-col gap-0.5">
                <span class="truncate text-sm font-medium text-foreground">
                  {{ t(`pharmacy.register.docs.${doc.type}`) }}
                </span>
                <span class="truncate text-xs text-muted-foreground">
                  {{ doc.fileName }}
                </span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <Badge
                  :variant="
                    doc.status === 'APPROVED'
                      ? 'success'
                      : doc.status === 'PENDING'
                        ? 'warning'
                        : 'destructive'
                  "
                >
                  {{ t(`admin.pharmacyDetail.documentStatuses.${doc.status}`) }}
                </Badge>
                <template v-if="doc.status === 'PENDING'">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    class="rounded-full text-xs"
                    :disabled="reviewDocumentMutation.isPending.value"
                    @click="reviewDocumentMutation.mutate({ documentId: doc.id, status: 'APPROVED' })"
                  >
                    {{ t('admin.pharmacyDetail.approveDocumentBtn') }}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    class="rounded-full text-xs"
                    :disabled="reviewDocumentMutation.isPending.value"
                    @click="reviewDocumentMutation.mutate({ documentId: doc.id, status: 'REJECTED' })"
                  >
                    {{ t('admin.pharmacyDetail.rejectDocumentBtn') }}
                  </Button>
                </template>
              </div>
            </div>
          </div>
        </Card>

        <!-- Action d'administration -->
        <section class="flex flex-col gap-2 pt-1">
          <p v-if="actionError" class="text-center text-xs text-error" role="alert">
            {{ actionError }}
          </p>

          <Button
            v-if="pharmacy.status === 'ACTIVE'"
            type="button"
            variant="destructive"
            class="h-auto min-h-12 w-full gap-2 rounded-full bg-error-container px-5 py-3 text-sm font-medium text-error hover:opacity-90"
            @click="openSuspendSheet"
          >
            <Ban class="size-[18px]" aria-hidden="true" />
            <span>{{ t('admin.pharmacyDetail.suspendBtn') }}</span>
          </Button>

          <Button
            v-else-if="pharmacy.status === 'SUSPENDED'"
            type="button"
            class="h-auto min-h-12 w-full gap-2 rounded-full px-5 py-3 text-sm font-medium"
            @click="
              actionError = '';
              reactivateSheetOpen = true
            "
          >
            <CheckCircle2 class="size-[18px]" aria-hidden="true" />
            <span>{{ t('admin.pharmacyDetail.reactivateBtn') }}</span>
          </Button>
        </section>
      </template>
    </div>

    <!-- Bottom Sheet Suspendre la pharmacie -->
    <AlertDialog v-model:open="suspendSheetOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-2xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader>
          <AlertDialogTitle>{{ t('admin.pharmacyDetail.suspendSheetTitle') }}</AlertDialogTitle>
        </AlertDialogHeader>

        <div class="flex flex-col gap-3">
          <div
            role="alert"
            class="flex items-start gap-2.5 rounded-2xl border border-error/30 bg-error-container/60 p-3"
          >
            <AlertTriangle class="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
            <p class="text-xs text-foreground">
              {{ t('admin.pharmacyDetail.suspendImpactWarning') }}
            </p>
          </div>

          <span class="text-xs font-medium text-muted-foreground">
            {{ t('admin.pharmacyDetail.suspendReasonLabel') }}
          </span>
          <div class="flex flex-wrap gap-1.5">
            <Button
              v-for="code in suspensionReasonCodes"
              :key="code"
              type="button"
              variant="secondary"
              size="sm"
              :class="
                cn(
                  'min-h-9 rounded-full px-3 text-xs font-medium',
                  selectedSuspendCode === code
                    ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                    : 'bg-secondary text-foreground',
                )
              "
              @click="selectedSuspendCode = code"
            >
              {{ t(`admin.pharmacyDetail.suspensionReasons.${code}`) }}
            </Button>
          </div>

          <Input
            v-if="selectedSuspendCode === 'OTHER'"
            v-model="customSuspendReason"
            :placeholder="t('admin.pharmacyDetail.customReasonPlaceholder')"
            class="min-h-12 rounded-xl"
          />
        </div>

        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel class="mt-0 min-h-12 rounded-full">
            {{ t('admin.pharmacyDetail.cancel') }}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            class="min-h-12 rounded-full"
            :disabled="
              (selectedSuspendCode === 'OTHER' && !customSuspendReason.trim()) ||
              suspendMutation.isPending.value
            "
            @click="suspendMutation.mutate()"
          >
            {{ t('admin.pharmacyDetail.confirmSuspend') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- Bottom Sheet Réactiver la pharmacie -->
    <AlertDialog v-model:open="reactivateSheetOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-2xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader>
          <div class="flex items-center gap-3">
            <span
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-success-container text-success"
              aria-hidden="true"
            >
              <CheckCircle2 class="size-5" />
            </span>
            <AlertDialogTitle class="text-left">
              {{ t('admin.pharmacyDetail.reactivateSheetTitle', { name: pharmacy?.name ?? '' }) }}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription class="text-left">
            {{ t('admin.pharmacyDetail.reactivateSheetDescription') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel class="mt-0 min-h-12 rounded-full">
            {{ t('admin.pharmacyDetail.cancel') }}
          </AlertDialogCancel>
          <Button
            type="button"
            class="min-h-12 rounded-full"
            :disabled="reactivateMutation.isPending.value"
            @click="reactivateMutation.mutate()"
          >
            {{ t('admin.pharmacyDetail.confirmReactivate') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
