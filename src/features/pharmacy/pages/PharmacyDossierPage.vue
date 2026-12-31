<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  ChevronRight,
  Clock,
  FileUp,
  X,
} from '@lucide/vue'
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import { myProfileQueryKey } from '@/features/profile/services/profile-api'
import type {
  CreatePharmacyDocumentDto,
  PharmacyDossierDocumentDto,
} from '@/shared/api/generated/types.gen'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { StatusToast } from '@/shared/ui/toast'
import {
  getPharmacyDossier,
  PharmacyError,
  updatePharmacyDocument,
  uploadPharmacyDocument,
} from '../services/pharmacy-api'

type DocumentType = CreatePharmacyDocumentDto['type']

const MANDATORY_TYPES: readonly DocumentType[] = [
  'EXERCISE_AUTHORIZATION',
  'ONPC_ATTESTATION',
  'PROFESSIONAL_INSURANCE',
]

const OPTIONAL_TYPES: readonly DocumentType[] = [
  'ONPC_RECEIPT',
  'OPENING_CONFORMITY',
  'RCCM_NIU',
]

const ALL_DOCUMENT_TYPES: readonly DocumentType[] = [
  ...MANDATORY_TYPES,
  ...OPTIONAL_TYPES,
]

const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() =>
  typeof route.params.pharmacyId === 'string' ? route.params.pharmacyId : '',
)

const dossierQuery = useQuery({
  queryKey: computed(() => ['pharmacy-dossier', pharmacyId.value]),
  queryFn: () => getPharmacyDossier(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

watchEffect(() => {
  const err = dossierQuery.error.value
  if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
    setPostAuthRedirect(route.fullPath)
    void router.replace({ name: 'login' })
  }
})

const dossier = computed(() => dossierQuery.data.value)

const backRoute = computed(() => {
  if (dossier.value?.status === 'ACTIVE') {
    return { name: 'pharmacy-workspace', params: { pharmacyId: pharmacyId.value } }
  }
  return { name: 'profile' }
})

const backLabel = computed(() =>
  dossier.value?.status === 'ACTIVE'
    ? t('pharmacy.dossier.backToWorkspace')
    : t('pharmacy.dossier.backToProfile'),
)

const errorMessage = computed(() => {
  const err = dossierQuery.error.value
  if (!err) return null
  if (err instanceof PharmacyError && (err.reason === 'forbidden' || err.reason === 'not-found')) {
    return t('pharmacy.dossier.forbiddenError')
  }
  return t('pharmacy.dossier.unavailableError')
})

function findDocByType(type: DocumentType): PharmacyDossierDocumentDto | undefined {
  return dossier.value?.documents.find((doc) => doc.type === type)
}

function formatFileSize(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024))
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(1).replace('.', ',')} Mo`
  }
  return `${kb} Ko`
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso))
}

const REJECTION_REASON_CODES = new Set([
  'DUPLICATE_PHARMACY',
  'NON_COMPLIANT_LICENSE',
  'FAKE_PHARMACY',
  'OTHER',
])

function formatActionMessage(raw: string): string {
  if (REJECTION_REASON_CODES.has(raw)) {
    return t(`pharmacy.dossier.rejectionReasons.${raw}`)
  }
  return raw
}

function documentStatusVariant(
  status: PharmacyDossierDocumentDto['status'] | 'MISSING',
): 'success' | 'warning' | 'destructive' | 'secondary' {
  if (status === 'APPROVED') return 'success'
  if (status === 'PENDING') return 'warning'
  if (status === 'REJECTED') return 'destructive'
  return 'secondary'
}

const sheetOpen = ref(false)
const selectedDocType = ref<DocumentType>('EXERCISE_AUTHORIZATION')
const selectedFile = ref<File | null>(null)
const uploadError = ref<string | null>(null)
const toastMessage = ref('')

const selectedDocRecord = computed(() => findDocByType(selectedDocType.value))

function openUpdateSheet(type?: DocumentType) {
  const defaultType =
    type ??
    dossier.value?.documents.find((doc) => doc.status === 'REJECTED')?.type ??
    'EXERCISE_AUTHORIZATION'
  selectedDocType.value = defaultType
  selectedFile.value = null
  uploadError.value = null
  sheetOpen.value = true
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  uploadError.value = null
  if (!file) {
    selectedFile.value = null
    return
  }
  if (!ACCEPTED_MIME_TYPES.has(file.type)) {
    uploadError.value = t('pharmacy.register.errors.fileInvalidType')
    selectedFile.value = null
    return
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    uploadError.value = t('pharmacy.register.errors.fileTooLarge')
    selectedFile.value = null
    return
  }
  selectedFile.value = file
}

const updateMutation = useMutation({
  mutationFn: async () => {
    if (!selectedFile.value) {
      throw new PharmacyError('document-invalid')
    }
    const uploaded = await uploadPharmacyDocument(selectedDocType.value, selectedFile.value)
    return updatePharmacyDocument(pharmacyId.value, uploaded)
  },
  onSuccess: async (updated) => {
    queryClient.setQueryData(['pharmacy-dossier', pharmacyId.value], updated)
    await queryClient.invalidateQueries({ queryKey: myProfileQueryKey })
    sheetOpen.value = false
    selectedFile.value = null
    toastMessage.value = t('pharmacy.dossier.updatedSuccess')
  },
  onError: (err) => {
    if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    uploadError.value =
      err instanceof PharmacyError && err.reason === 'upload-failed'
        ? t('pharmacy.register.errors.uploadFailed')
        : t('pharmacy.register.errors.submitFailed')
  },
})

function submitDocumentUpdate() {
  if (!selectedFile.value || updateMutation.isPending.value) return
  uploadError.value = null
  updateMutation.mutate()
}
</script>

<template>
  <div class="min-h-screen w-full max-w-[390px] lg:max-w-3xl mx-auto bg-surface text-foreground flex flex-col">
    <!-- Top App Bar sticky opaque -->
    <header
      class="sticky top-0 z-20 bg-surface px-4 py-3 border-b border-outline flex items-center gap-2"
    >
      <RouterLink
        :to="backRoute"
        :aria-label="backLabel"
        class="inline-flex items-center justify-center min-h-12 min-w-12 -ml-2 rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary shrink-0"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="text-base font-semibold text-foreground truncate">
        {{ t('pharmacy.dossier.title') }}
      </h1>
    </header>

    <main class="flex-1 px-4 py-4 flex flex-col gap-4">
      <div
        v-if="dossierQuery.isPending.value"
        class="py-12 text-center text-sm text-muted-foreground"
        role="status"
      >
        {{ t('pharmacy.dossier.loading') }}
      </div>

      <Card v-else-if="errorMessage" class="p-4 flex flex-col gap-3 items-start">
        <p class="text-sm text-error" role="alert">
          {{ errorMessage }}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="rounded-full"
          @click="dossierQuery.refetch()"
        >
          {{ t('pharmacy.dossier.retry') }}
        </Button>
      </Card>

      <template v-else-if="dossier">
        <StatusToast v-model="toastMessage" />

        <!-- Statut de vérification -->
        <section
          :aria-label="t('pharmacy.dossier.statusAriaLabel')"
          class="p-4 rounded-2xl bg-card border border-outline flex items-start gap-3"
        >
          <span
            class="size-11 rounded-full flex items-center justify-center shrink-0"
            :class="
              dossier.status === 'ACTIVE'
                ? 'bg-success-container text-success'
                : dossier.status === 'PENDING_VERIFICATION'
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-error-container text-error'
            "
          >
            <BadgeCheck v-if="dossier.status === 'ACTIVE'" class="size-5" aria-hidden="true" />
            <Clock
              v-else-if="dossier.status === 'PENDING_VERIFICATION'"
              class="size-5"
              aria-hidden="true"
            />
            <AlertTriangle v-else class="size-5" aria-hidden="true" />
          </span>
          <div class="flex flex-col gap-1 min-w-0">
            <span class="text-sm font-semibold text-foreground">
              {{ t(`pharmacy.dossier.statuses.${dossier.status}`) }}
            </span>
            <span class="text-xs text-muted-foreground tabular-nums truncate">
              {{ dossier.name }} ·
              {{
                dossier.verifiedAt
                  ? t('pharmacy.dossier.verifiedAt', { date: formatDate(dossier.verifiedAt) })
                  : t('pharmacy.dossier.submittedAt', { date: formatDate(dossier.createdAt) })
              }}
            </span>
            <p
              v-if="dossier.actionRequiredMessage"
              class="mt-1 rounded-xl bg-error-container/60 px-3 py-2 text-xs text-on-error-container"
            >
              {{ formatActionMessage(dossier.actionRequiredMessage) }}
            </p>
          </div>
        </section>

        <!-- Pharmacien responsable -->
        <section :aria-label="t('pharmacy.dossier.pharmacistTitle')" class="flex flex-col gap-2">
          <h2 class="text-xs font-semibold text-muted-foreground px-1">
            {{ t('pharmacy.dossier.pharmacistTitle') }}
          </h2>
          <div class="p-4 rounded-2xl bg-card border border-outline flex flex-col gap-1">
            <span class="text-sm font-semibold text-foreground">
              {{ dossier.pharmacistName }}
            </span>
            <span class="text-sm text-muted-foreground tabular-nums">
              {{ t('pharmacy.dossier.onpcPrefix', { number: dossier.onpcNumber }) }}
            </span>
          </div>
        </section>

        <!-- Pièces obligatoires -->
        <section :aria-label="t('pharmacy.dossier.mandatoryDocsTitle')" class="flex flex-col gap-2">
          <h2 class="text-xs font-semibold text-muted-foreground px-1">
            {{ t('pharmacy.dossier.mandatoryDocsTitle') }}
          </h2>
          <div class="rounded-2xl bg-card border border-outline divide-y divide-outline overflow-hidden">
            <Button
              v-for="docType in MANDATORY_TYPES"
              :key="docType"
              type="button"
              variant="ghost"
              class="w-full h-auto min-h-16 rounded-none px-4 py-3 justify-between gap-3 text-left font-normal hover:bg-secondary"
              @click="openUpdateSheet(docType)"
            >
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="text-base text-foreground truncate">
                  {{ t(`pharmacy.register.docs.${docType}`) }}
                </span>
                <span class="text-xs text-muted-foreground tabular-nums truncate">
                  <template v-if="findDocByType(docType)">
                    {{ findDocByType(docType)!.fileName }} ·
                    {{ formatFileSize(findDocByType(docType)!.sizeBytes) }}
                  </template>
                  <template v-else>
                    {{ t('pharmacy.dossier.missingFile') }}
                  </template>
                </span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <Badge
                  :variant="documentStatusVariant(findDocByType(docType)?.status ?? 'MISSING')"
                >
                  {{
                    t(
                      `pharmacy.dossier.docStatuses.${findDocByType(docType)?.status ?? 'MISSING'}`,
                    )
                  }}
                </Badge>
                <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
              </div>
            </Button>
          </div>
        </section>

        <!-- Pièces complémentaires -->
        <section :aria-label="t('pharmacy.dossier.optionalDocsTitle')" class="flex flex-col gap-2">
          <h2 class="text-xs font-semibold text-muted-foreground px-1">
            {{ t('pharmacy.dossier.optionalDocsTitle') }}
          </h2>
          <div class="rounded-2xl bg-card border border-outline divide-y divide-outline overflow-hidden">
            <Button
              v-for="docType in OPTIONAL_TYPES"
              :key="docType"
              type="button"
              variant="ghost"
              class="w-full h-auto min-h-16 rounded-none px-4 py-3 justify-between gap-3 text-left font-normal hover:bg-secondary"
              @click="openUpdateSheet(docType)"
            >
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="text-base text-foreground truncate">
                  {{ t(`pharmacy.register.docs.${docType}`) }}
                </span>
                <span class="text-xs text-muted-foreground tabular-nums truncate">
                  <template v-if="findDocByType(docType)">
                    {{ findDocByType(docType)!.fileName }} ·
                    {{ formatFileSize(findDocByType(docType)!.sizeBytes) }}
                  </template>
                  <template v-else>
                    {{ t('pharmacy.dossier.missingFile') }}
                  </template>
                </span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <Badge
                  :variant="documentStatusVariant(findDocByType(docType)?.status ?? 'MISSING')"
                >
                  {{
                    t(
                      `pharmacy.dossier.docStatuses.${findDocByType(docType)?.status ?? 'MISSING'}`,
                    )
                  }}
                </Badge>
                <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
              </div>
            </Button>
          </div>
        </section>
      </template>
    </main>

    <!-- Action fixe en bas (opaque) -->
    <footer
      v-if="dossier"
      class="sticky bottom-0 z-20 bg-surface px-4 py-3 border-t border-outline"
    >
      <Button
        type="button"
        size="lg"
        class="w-full min-h-12 rounded-full gap-2 font-semibold"
        @click="openUpdateSheet()"
      >
        <FileUp class="size-5" aria-hidden="true" />
        <span>{{ t('pharmacy.dossier.updateButton') }}</span>
      </Button>
    </footer>

    <!-- Modale / Bottom Sheet : Mettre à jour un document -->
    <AlertDialog v-model:open="sheetOpen">
      <AlertDialogContent class="max-w-md rounded-3xl p-6">
        <AlertDialogHeader>
          <div class="flex items-center justify-between gap-2">
            <AlertDialogTitle class="text-lg font-semibold">
              {{ t('pharmacy.dossier.sheetTitle') }}
            </AlertDialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('pharmacy.dossier.closeSheet')"
              class="rounded-full"
              @click="sheetOpen = false"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <AlertDialogDescription class="sr-only">
            {{ t('pharmacy.dossier.documentSelectLabel') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="dossier-doc-select">
                {{ t('pharmacy.dossier.documentSelectLabel') }}
              </Label>
              <Badge
                :variant="documentStatusVariant(selectedDocRecord?.status ?? 'MISSING')"
              >
                {{
                  t(
                    `pharmacy.dossier.docStatuses.${selectedDocRecord?.status ?? 'MISSING'}`,
                  )
                }}
              </Badge>
            </div>
            <Select v-model="selectedDocType">
              <SelectTrigger id="dossier-doc-select" class="min-h-12 rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="docType in ALL_DOCUMENT_TYPES"
                  :key="docType"
                  :value="docType"
                >
                  {{ t(`pharmacy.register.docs.${docType}`) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="flex flex-col gap-1.5">
            <Label for="dossier-doc-file-input">
              {{ t('pharmacy.dossier.newFileLabel') }}
            </Label>
            <label
              for="dossier-doc-file-input"
              class="min-h-28 p-4 rounded-2xl bg-surface border border-dashed border-outline hover:border-primary hover:bg-primary-container/20 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors"
            >
              <span class="size-10 rounded-full bg-primary-container text-primary flex items-center justify-center">
                <FileUp class="size-5" aria-hidden="true" />
              </span>
              <span class="text-sm font-semibold text-foreground">
                {{ selectedFile ? selectedFile.name : t('pharmacy.dossier.chooseFile') }}
              </span>
              <span class="text-xs text-muted-foreground tabular-nums">
                <template v-if="selectedFile">
                  {{
                    t('pharmacy.dossier.readyToUploadMeta', {
                      size: formatFileSize(selectedFile.size),
                    })
                  }}
                </template>
                <template v-else-if="selectedDocRecord">
                  {{
                    t('pharmacy.dossier.currentFileMeta', {
                      file: `${selectedDocRecord.fileName} (${formatFileSize(selectedDocRecord.sizeBytes)})`,
                    })
                  }}
                </template>
                <template v-else>
                  {{ t('pharmacy.dossier.noCurrentFileMeta') }}
                </template>
              </span>
              <!-- eslint-disable-next-line vue/no-restricted-html-elements -- input file natif requis pour le sélecteur de pièce justificative -->
              <input
                id="dossier-doc-file-input"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                class="sr-only"
                @change="onFileChange"
              >
            </label>
          </div>

          <p v-if="uploadError" class="text-xs text-error" role="alert">
            {{ uploadError }}
          </p>
        </div>

        <AlertDialogFooter class="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            class="flex-1 min-h-12 rounded-full"
            :disabled="updateMutation.isPending.value"
            @click="sheetOpen = false"
          >
            {{ t('pharmacy.dossier.cancel') }}
          </Button>
          <Button
            type="button"
            class="flex-1 min-h-12 rounded-full"
            :disabled="!selectedFile || updateMutation.isPending.value"
            @click="submitDocumentUpdate"
          >
            {{
              updateMutation.isPending.value
                ? t('pharmacy.dossier.submitting')
                : t('pharmacy.dossier.submit')
            }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
