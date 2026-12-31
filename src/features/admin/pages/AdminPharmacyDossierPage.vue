<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  FileImage,
  FileText,
  X,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import type {
  AdminPharmacyDocumentDto,
  AdminRejectPharmacyDto,
} from '@/shared/api/generated/types.gen'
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
  adminPendingPharmaciesQueryKey,
  adminPharmacyDossierQueryKey,
  approveAdminPharmacy,
  getAdminPharmacyDossier,
  rejectAdminPharmacy,
  requestAdminPharmacyPhoto,
} from '../services/admin-api'

const { t } = useI18n()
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

const dossierQuery = useQuery({
  queryKey: computed(() => adminPharmacyDossierQueryKey(pharmacyId.value)),
  queryFn: () => getAdminPharmacyDossier(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const dossier = computed(() => dossierQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const isReviewable = computed(
  () =>
    dossier.value?.status === 'PENDING_VERIFICATION' ||
    dossier.value?.status === 'ACTION_REQUIRED',
)

const loadError = computed(() => {
  const err = dossierQuery.error.value
  if (!err) return ''
  if (err instanceof AdminError && err.reason === 'not-found') {
    return t('admin.dossier.notFound')
  }
  return t('admin.dossier.loadFailed')
})

const previewDoc = ref<AdminPharmacyDocumentDto | null>(null)
const approveDialogOpen = ref(false)
const requestPhotoDialogOpen = ref(false)
const rejectDialogOpen = ref(false)

const selectedDocType = ref<AdminPharmacyDocumentDto['type'] | undefined>(undefined)
const selectedPhotoReasonCode = ref<string>('BLURRY')
const customPhotoMessage = ref('')
const selectedRejectCode = ref<AdminRejectPharmacyDto['reasonCode']>('DUPLICATE_PHARMACY')
const customRejectReason = ref('')
const actionError = ref('')

const bottomSheetClass =
  'max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-[390px] max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:p-5 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100'

const rejectionReasonCodes: readonly AdminRejectPharmacyDto['reasonCode'][] = [
  'DUPLICATE_PHARMACY',
  'NON_COMPLIANT_LICENSE',
  'FAKE_PHARMACY',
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

function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) {
    return `${(bytes / 1_048_576).toFixed(1).replace('.', ',')} Mo`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`
}

function statusBadgeVariant(
  status: string,
): 'warning' | 'success' | 'destructive' | 'secondary' {
  if (status === 'ACTIVE') return 'success'
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'destructive'
  return 'warning'
}

function handleActionAuthError(error: unknown): boolean {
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

async function onDecisionSuccess(): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: adminDashboardQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminPendingPharmaciesQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminPharmacyDossierQueryKey(pharmacyId.value) }),
  ])
  await router.replace({ name: 'admin-pending-pharmacies' })
}

const approveMutation = useMutation({
  mutationFn: () => approveAdminPharmacy(pharmacyId.value),
  onSuccess: async () => {
    approveDialogOpen.value = false
    await onDecisionSuccess()
  },
  onError: (error) => {
    if (!handleActionAuthError(error)) {
      actionError.value = t('admin.dossier.actionFailed')
    }
  },
})

const PHOTO_REASONS_BY_DOC: Record<string, readonly string[]> = {
  EXERCISE_AUTHORIZATION: ['BLURRY', 'ILLEGIBLE_NUMBER', 'CROPPED_PAGE', 'EXPIRED', 'OTHER'],
  ONPC_ATTESTATION: ['BLURRY', 'ILLEGIBLE_STAMP', 'EXPIRED', 'CROPPED_PAGE', 'OTHER'],
}
const DEFAULT_PHOTO_REASONS = ['BLURRY', 'ILLEGIBLE_DOCUMENT', 'CROPPED_PAGE', 'EXPIRED', 'OTHER'] as const

const photoReasonCodes = computed(() =>
  selectedDocType.value
    ? (PHOTO_REASONS_BY_DOC[selectedDocType.value] ?? DEFAULT_PHOTO_REASONS)
    : DEFAULT_PHOTO_REASONS,
)

const resolvedPhotoMessage = computed(() => {
  if (selectedPhotoReasonCode.value === 'OTHER') {
    return customPhotoMessage.value.trim()
  }
  return t(`admin.dossier.photoReasons.${selectedPhotoReasonCode.value}`)
})

const requestPhotoMutation = useMutation({
  mutationFn: () =>
    requestAdminPharmacyPhoto(pharmacyId.value, {
      documentType: selectedDocType.value,
      message: resolvedPhotoMessage.value,
    }),
  onSuccess: async () => {
    requestPhotoDialogOpen.value = false
    await onDecisionSuccess()
  },
  onError: (error) => {
    if (!handleActionAuthError(error)) {
      actionError.value = t('admin.dossier.actionFailed')
    }
  },
})

const rejectMutation = useMutation({
  mutationFn: () =>
    rejectAdminPharmacy(pharmacyId.value, {
      reasonCode: selectedRejectCode.value,
      ...(selectedRejectCode.value === 'OTHER'
        ? { customReason: customRejectReason.value.trim() }
        : {}),
    }),
  onSuccess: async () => {
    rejectDialogOpen.value = false
    await onDecisionSuccess()
  },
  onError: (error) => {
    if (!handleActionAuthError(error)) {
      actionError.value = t('admin.dossier.actionFailed')
    }
  },
})

function selectPhotoDocType(docType: AdminPharmacyDocumentDto['type']): void {
  selectedDocType.value = docType
  const available = PHOTO_REASONS_BY_DOC[docType] ?? DEFAULT_PHOTO_REASONS
  selectedPhotoReasonCode.value = available[0] ?? 'BLURRY'
  customPhotoMessage.value = ''
}

function openRequestPhotoDialog(): void {
  actionError.value = ''
  const firstDocType = dossier.value?.documents[0]?.type
  selectedDocType.value = firstDocType
  const available = firstDocType
    ? (PHOTO_REASONS_BY_DOC[firstDocType] ?? DEFAULT_PHOTO_REASONS)
    : DEFAULT_PHOTO_REASONS
  selectedPhotoReasonCode.value = available[0] ?? 'BLURRY'
  customPhotoMessage.value = ''
  requestPhotoDialogOpen.value = true
}

function openRejectDialog(): void {
  actionError.value = ''
  selectedRejectCode.value = 'DUPLICATE_PHARMACY'
  customRejectReason.value = ''
  rejectDialogOpen.value = true
}

watch(
  () => [sessionQuery.error.value, dossierQuery.error.value, user.value] as const,
  ([sessionErr, dossierErr, currentUser]) => {
    if (
      (sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (dossierErr instanceof AdminError && dossierErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    if (
      (dossierErr instanceof AdminError && dossierErr.reason === 'forbidden') ||
      (currentUser && currentUser.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

async function retryDossier(): Promise<void> {
  await dossierQuery.refetch()
}

function goBack(): void {
  const previousPath = typeof window !== 'undefined' ? window.history.state?.back : null
  if (typeof previousPath === 'string' && previousPath.startsWith('/admin')) {
    router.back()
    return
  }
  const fallbackRoute =
    dossier.value?.status === 'ACTIVE' || dossier.value?.status === 'SUSPENDED'
      ? 'admin-pharmacies'
      : 'admin-pending-pharmacies'
  void router.push({ name: fallbackRoute })
}
</script>

<template>
  <AppShell :title="dossier?.name ?? t('admin.pending.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="t('admin.dossier.back')"
          class="-ml-2 size-11 shrink-0 rounded-full text-foreground"
          @click="goBack"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </Button>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ dossier?.name ?? t('admin.pending.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <Badge v-if="dossier" :variant="statusBadgeVariant(dossier.status)" class="whitespace-nowrap">
        {{ t(`admin.pending.statuses.${dossier.status}`) }}
      </Badge>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-5 lg:max-w-3xl" aria-live="polite">
      <p v-if="dossierQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.dossier.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryDossier">
          {{ t('admin.dossier.retry') }}
        </Button>
      </div>

      <template v-else-if="dossier">
        <!-- Informations de l'officine -->
        <section :aria-label="t('admin.dossier.sectionInfo')" class="flex flex-col gap-2">
          <h2 class="px-1 text-[13px] font-medium text-muted-foreground">
            {{ t('admin.dossier.sectionInfo') }}
          </h2>
          <Card class="flex flex-col gap-2.5 rounded-2xl p-4">
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">{{ t('admin.dossier.neighborhood') }}</span>
              <span class="text-right text-[13px] text-foreground">
                {{ dossier.neighborhood }}, {{ dossier.city }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">{{ t('admin.dossier.landmark') }}</span>
              <span class="text-right text-[13px] text-foreground">
                {{ dossier.landmark }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">{{ t('admin.dossier.phone') }}</span>
              <span class="text-right text-[13px] text-foreground tabular-nums">
                {{ formatCameroonPhone(dossier.counterPhone) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">{{ t('admin.dossier.pharmacist') }}</span>
              <span class="text-right text-[13px] text-foreground">
                {{ dossier.pharmacistName }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-4">
              <span class="text-xs text-muted-foreground">{{ t('admin.dossier.onpcNumber') }}</span>
              <span class="text-right text-[13px] text-foreground tabular-nums">
                {{ dossier.onpcNumber }}
              </span>
            </div>
          </Card>
        </section>

        <!-- Pièces téléversées -->
        <section
          :aria-label="t('admin.dossier.documentsTitle', { count: dossier.documents.length })"
          class="flex flex-col gap-2"
        >
          <div class="flex items-center justify-between px-1">
            <h2 class="text-[13px] font-medium text-muted-foreground">
              {{ t('admin.dossier.documentsTitle', { count: dossier.documents.length }) }}
            </h2>
            <span class="text-xs text-muted-foreground">{{ t('admin.dossier.tapToView') }}</span>
          </div>

          <Card class="divide-y divide-border overflow-hidden rounded-2xl">
            <Button
              v-for="doc in dossier.documents"
              :key="doc.id"
              type="button"
              variant="ghost"
              class="flex h-auto min-h-[68px] w-full items-center justify-between gap-3 rounded-none px-4 py-3 text-left font-normal"
              @click="previewDoc = doc"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span
                  :class="
                    cn(
                      'flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border border-border',
                      doc.mimeType === 'application/pdf'
                        ? 'bg-error-container text-error'
                        : 'bg-surface-variant text-primary',
                    )
                  "
                  aria-hidden="true"
                >
                  <FileText v-if="doc.mimeType === 'application/pdf'" class="size-4" />
                  <FileImage v-else class="size-4" />
                  <span class="text-[10px] font-semibold uppercase">
                    {{ doc.mimeType === 'application/pdf' ? 'PDF' : 'IMG' }}
                  </span>
                </span>
                <div class="flex min-w-0 flex-col gap-0.5">
                  <span class="truncate text-sm font-normal text-foreground">
                    {{ t(`admin.dossier.documentTypes.${doc.type}`) }}
                  </span>
                  <span class="truncate text-xs text-muted-foreground tabular-nums">
                    {{ formatFileSize(doc.sizeBytes) }}
                  </span>
                </div>
              </div>
              <span
                class="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-container px-2.5 py-1 text-xs font-medium text-on-primary-container"
              >
                <Eye class="size-3.5" aria-hidden="true" />
                <span>{{ t('admin.dossier.viewDocument') }}</span>
              </span>
            </Button>
          </Card>
        </section>

        <!-- Décision de validation -->
        <section
          v-if="isReviewable"
          :aria-label="t('admin.dossier.decisionLabel')"
          class="flex flex-col gap-2.5 pt-1"
        >
          <p v-if="actionError" class="text-center text-xs text-error" role="alert">
            {{ actionError }}
          </p>

          <Button
            type="button"
            class="h-auto min-h-12 w-full gap-2 rounded-full px-5 py-3 text-sm font-medium"
            @click="
              actionError = '';
              approveDialogOpen = true
            "
          >
            <Check class="size-[18px]" aria-hidden="true" />
            <span>{{ t('admin.dossier.validateBtn') }}</span>
          </Button>

          <div class="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="secondary"
              class="h-auto min-h-12 gap-1.5 rounded-full bg-warning-container px-3.5 py-2.5 text-[13px] font-medium text-on-warning-container hover:opacity-90"
              @click="openRequestPhotoDialog"
            >
              <Camera class="size-4" aria-hidden="true" />
              <span>{{ t('admin.dossier.requestPhotoBtn') }}</span>
            </Button>

            <Button
              type="button"
              variant="destructive"
              class="h-auto min-h-12 gap-1.5 rounded-full bg-error-container px-3.5 py-2.5 text-[13px] font-medium text-error hover:opacity-90"
              @click="openRejectDialog"
            >
              <X class="size-4" aria-hidden="true" />
              <span>{{ t('admin.dossier.rejectBtn') }}</span>
            </Button>
          </div>
        </section>
      </template>
    </div>

    <!-- Aperçu du document -->
    <AlertDialog :open="previewDoc !== null" @update:open="(open) => !open && (previewDoc = null)">
      <AlertDialogContent v-if="previewDoc" class="max-w-lg rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t(`admin.dossier.documentTypes.${previewDoc.type}`) }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ formatFileSize(previewDoc.sizeBytes) }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div class="overflow-hidden rounded-xl border border-border bg-secondary">
          <img
            v-if="previewDoc.mimeType.startsWith('image/')"
            :src="previewDoc.viewUrl"
            :alt="previewDoc.fileName"
            class="max-h-80 w-full object-contain"
          />
          <iframe
            v-else
            :src="previewDoc.viewUrl"
            :title="previewDoc.fileName"
            class="h-80 w-full border-0"
          />
        </div>
        <AlertDialogFooter>
          <a
            :href="previewDoc.viewUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-primary hover:bg-secondary"
          >
            {{ t('admin.dossier.openInNewTab') }}
          </a>
          <AlertDialogCancel class="rounded-full">
            {{ t('admin.dossier.previewClose') }}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- Confirmer la validation -->
    <AlertDialog v-model:open="approveDialogOpen">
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
              {{ t('admin.dossier.approveTitle', { name: dossier?.name ?? '' }) }}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription class="text-left">
            {{ t('admin.dossier.approveDescription') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel class="mt-0 min-h-12 rounded-full">
            {{ t('admin.dossier.cancel') }}
          </AlertDialogCancel>
          <Button
            type="button"
            class="min-h-12 rounded-full"
            :disabled="approveMutation.isPending.value"
            @click="approveMutation.mutate()"
          >
            <Check class="size-[18px]" aria-hidden="true" />
            <span>{{ t('admin.dossier.confirm') }}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- Demander une photo -->
    <AlertDialog v-model:open="requestPhotoDialogOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-2xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader>
          <div class="flex items-center gap-3">
            <span
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container"
              aria-hidden="true"
            >
              <Camera class="size-5" />
            </span>
            <div class="flex flex-col text-left">
              <AlertDialogTitle>{{ t('admin.dossier.requestPhotoTitle') }}</AlertDialogTitle>
              <AlertDialogDescription>
                {{ t('admin.dossier.requestPhotoSubtitle') }}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div v-if="dossier" class="flex flex-col gap-3">
          <span class="text-xs font-medium text-muted-foreground">
            {{ t('admin.dossier.documentLabel') }}
          </span>
          <div class="flex flex-wrap gap-1.5">
            <Button
              v-for="doc in dossier.documents"
              :key="doc.id"
              type="button"
              variant="secondary"
              size="sm"
              :class="
                cn(
                  'min-h-9 rounded-full px-3 text-xs font-semibold transition-colors',
                  selectedDocType === doc.type
                    ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                    : 'bg-secondary text-foreground hover:bg-primary-container/60',
                )
              "
              @click="selectPhotoDocType(doc.type)"
            >
              {{ t(`admin.dossier.documentTypes.${doc.type}`) }}
            </Button>
          </div>
          <span class="text-xs font-medium text-muted-foreground">
            {{ t('admin.dossier.photoReasonLabel') }}
          </span>
          <div class="flex flex-wrap gap-1.5">
            <Button
              v-for="reasonCode in photoReasonCodes"
              :key="reasonCode"
              type="button"
              variant="secondary"
              size="sm"
              :class="
                cn(
                  'min-h-10 rounded-full px-3 text-xs font-semibold transition-colors',
                  selectedPhotoReasonCode === reasonCode
                    ? 'border border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                    : 'bg-secondary text-foreground hover:bg-primary-container/60',
                )
              "
              @click="selectedPhotoReasonCode = reasonCode"
            >
              {{ t(`admin.dossier.photoReasons.${reasonCode}`) }}
            </Button>
          </div>
          <Input
            v-if="selectedPhotoReasonCode === 'OTHER'"
            v-model="customPhotoMessage"
            :placeholder="t('admin.dossier.messagePlaceholder')"
            class="min-h-12 rounded-xl"
          />
        </div>

        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel class="mt-0 min-h-12 rounded-full">
            {{ t('admin.dossier.cancel') }}
          </AlertDialogCancel>
          <Button
            type="button"
            class="min-h-12 rounded-full"
            :disabled="!resolvedPhotoMessage || requestPhotoMutation.isPending.value"
            @click="requestPhotoMutation.mutate()"
          >
            {{ t('admin.dossier.sendRequest') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- Refuser / Doublon -->
    <AlertDialog v-model:open="rejectDialogOpen">
      <AlertDialogContent :class="cn('max-w-sm rounded-2xl', bottomSheetClass)">
        <div class="mx-auto h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <AlertDialogHeader>
          <div class="flex items-center gap-3">
            <span
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-error-container text-error"
              aria-hidden="true"
            >
              <Ban class="size-5" />
            </span>
            <div class="flex flex-col text-left">
              <AlertDialogTitle>{{ t('admin.dossier.rejectTitle') }}</AlertDialogTitle>
              <AlertDialogDescription>
                {{ dossier?.name }} · {{ dossier?.neighborhood }}
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap gap-1.5">
            <Button
              v-for="code in rejectionReasonCodes"
              :key="code"
              type="button"
              variant="secondary"
              size="sm"
              :class="
                cn(
                  'min-h-9 rounded-full px-3 text-xs font-semibold transition-colors',
                  selectedRejectCode === code
                    ? 'border border-error bg-error-container text-error hover:bg-error-container'
                    : 'bg-secondary text-foreground hover:bg-error-container/50',
                )
              "
              @click="selectedRejectCode = code"
            >
              {{ t(`admin.dossier.rejectionReasons.${code}`) }}
            </Button>
          </div>
          <Input
            v-if="selectedRejectCode === 'OTHER'"
            v-model="customRejectReason"
            :placeholder="t('admin.dossier.reasonPlaceholder')"
            class="min-h-12 rounded-xl"
          />
        </div>

        <AlertDialogFooter class="grid grid-cols-2 gap-2 sm:space-x-0">
          <AlertDialogCancel class="mt-0 min-h-12 rounded-full">
            {{ t('admin.dossier.cancel') }}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            class="min-h-12 rounded-full"
            :disabled="
              (selectedRejectCode === 'OTHER' && !customRejectReason.trim()) ||
              rejectMutation.isPending.value
            "
            @click="rejectMutation.mutate()"
          >
            {{ t('admin.dossier.confirmReject') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
