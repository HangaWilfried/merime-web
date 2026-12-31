<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toTypedSchema } from '@vee-validate/yup'
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cross,
  LocateFixed,
  Plus,
  Trash2,
  Upload,
  User,
  X,
} from '@lucide/vue'
import { useForm } from 'vee-validate'
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import type {
  CreatePharmacyDocumentDto,
  CreatePharmacyScheduleDto,
} from '@/shared/api/generated/types.gen'
import { AppShell, type AppNavItem } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  FormField,
  Input,
  PhoneInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
} from '@/shared/ui'
import {
  createPharmacy,
  deleteOnboardingDocument,
  PharmacyError,
  uploadPharmacyDocument,
} from '../services/pharmacy-api'
import {
  createPharmacyStep1Schema,
  createPharmacyStep2Schema,
  createPharmacyStep3Schema,
} from '../validation/pharmacy-schema'

type DayOfWeek = CreatePharmacyScheduleDto['dayOfWeek']
type DocumentType = CreatePharmacyDocumentDto['type']

const DAYS: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]

const MANDATORY_DOCS: readonly DocumentType[] = [
  'EXERCISE_AUTHORIZATION',
  'ONPC_ATTESTATION',
  'PROFESSIONAL_INSURANCE',
]

const OPTIONAL_DOCS: readonly DocumentType[] = [
  'ONPC_RECEIPT',
  'OPENING_CONFORMITY',
  'RCCM_NIU',
]

const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024

const CITIES = ['Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Bamenda', 'Kribi', 'Limbé']
const NEIGHBORHOODS = [
  'Akwa',
  'Bonanjo',
  'Deïdo',
  'Makepe',
  'Bali',
  'Bonapriso',
  'Bépanda',
  'Kotto',
]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const navItems = computed<AppNavItem[]>(() => [
  {
    id: 'explore',
    label: t('profile.nav.explore'),
    to: { name: 'session-preparation' },
    icon: Compass,
    activeStyle: 'stroke',
  },
  { id: 'on-duty', label: t('profile.nav.onDuty'), to: { name: 'session-preparation' }, icon: Cross },
  { id: 'reservations', label: t('profile.nav.reservations'), to: { name: 'session-preparation' }, icon: Bookmark },
  {
    id: 'profile',
    label: t('profile.nav.profile'),
    to: { name: 'profile' },
    icon: User,
    activeNames: ['profile', 'profile-edit', 'pharmacy-register'],
  },
])

const step = ref<1 | 2 | 3>(1)

// Step 1 form
const step1Schema = computed(() =>
  toTypedSchema(
    createPharmacyStep1Schema({
      nameRequired: t('pharmacy.register.errors.nameRequired'),
      cityRequired: t('pharmacy.register.errors.cityRequired'),
      neighborhoodRequired: t('pharmacy.register.errors.neighborhoodRequired'),
      phoneRequired: t('pharmacy.register.errors.phoneRequired'),
    }),
  ),
)
const step1Form = useForm({
  validationSchema: step1Schema,
  initialValues: {
    name: '',
    city: 'Douala',
    neighborhood: '',
    counterNationalNumber: '',
  },
})
const [name] = step1Form.defineField('name')
const [city] = step1Form.defineField('city')
const [neighborhood] = step1Form.defineField('neighborhood')
const [counterNationalNumber] = step1Form.defineField('counterNationalNumber')

const formattedCounterPhone = computed({
  get: () => {
    const digits = (counterNationalNumber.value ?? '').replace(/\D/g, '').slice(0, 9)
    return digits.replace(/(\d{3})(?=\d)/g, '$1 ').trim()
  },
  set: (value: string) => {
    counterNationalNumber.value = value.replace(/\D/g, '').slice(0, 9)
  },
})

// Step 2 form + schedules + GPS
const step2Schema = computed(() =>
  toTypedSchema(
    createPharmacyStep2Schema({
      landmarkRequired: t('pharmacy.register.errors.landmarkRequired'),
    }),
  ),
)
const step2Form = useForm({
  validationSchema: step2Schema,
  initialValues: {
    landmark: '',
  },
})
const [landmark] = step2Form.defineField('landmark')

const latitude = ref<number | undefined>(undefined)
const longitude = ref<number | undefined>(undefined)
const isLocating = ref(false)
const locationError = ref('')

const regularSlots = ref<Array<{ days: DayOfWeek[]; openTime: string; closeTime: string }>>([
  {
    days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    openTime: '08:00',
    closeTime: '20:00',
  },
])
const guardSlots = ref<Array<{ days: DayOfWeek[]; openTime: string; closeTime: string }>>([
  {
    days: ['SATURDAY', 'SUNDAY'],
    openTime: '20:00',
    closeTime: '08:00',
  },
])
const scheduleError = ref('')

function toggleSlotDay(
  slot: { days: DayOfWeek[]; openTime: string; closeTime: string },
  day: DayOfWeek,
): void {
  scheduleError.value = ''
  const idx = slot.days.indexOf(day)
  if (idx >= 0) {
    slot.days.splice(idx, 1)
  } else {
    slot.days.push(day)
  }
}

function addTimeSlot(type: 'REGULAR' | 'GUARD'): void {
  scheduleError.value = ''
  if (type === 'REGULAR') {
    regularSlots.value.push({
      days: ['SATURDAY'],
      openTime: '14:30',
      closeTime: '20:00',
    })
    return
  }
  guardSlots.value.push({
    days: ['SUNDAY'],
    openTime: '08:00',
    closeTime: '20:00',
  })
}

function removeTimeSlot(type: 'REGULAR' | 'GUARD', index: number): void {
  scheduleError.value = ''
  if (type === 'REGULAR') {
    regularSlots.value.splice(index, 1)
  } else {
    guardSlots.value.splice(index, 1)
  }
}

function flattenSchedules(): CreatePharmacyScheduleDto[] {
  const result: CreatePharmacyScheduleDto[] = []
  for (const slot of regularSlots.value) {
    for (const dayOfWeek of slot.days) {
      result.push({
        type: 'REGULAR',
        dayOfWeek,
        openTime: slot.openTime,
        closeTime: slot.closeTime,
      })
    }
  }
  for (const slot of guardSlots.value) {
    for (const dayOfWeek of slot.days) {
      result.push({
        type: 'GUARD',
        dayOfWeek,
        openTime: slot.openTime,
        closeTime: slot.closeTime,
      })
    }
  }
  return result
}

function captureCurrentLocation(): void {
  locationError.value = ''
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    locationError.value = t('pharmacy.register.locationUnavailable')
    return
  }
  isLocating.value = true
  navigator.geolocation.getCurrentPosition(
    (position) => {
      latitude.value = Number(position.coords.latitude.toFixed(6))
      longitude.value = Number(position.coords.longitude.toFixed(6))
      isLocating.value = false
    },
    () => {
      locationError.value = t('pharmacy.register.locationUnavailable')
      isLocating.value = false
    },
    { enableHighAccuracy: true, timeout: 10_000 },
  )
}

// Step 3 form + documents
const step3Schema = computed(() =>
  toTypedSchema(
    createPharmacyStep3Schema({
      pharmacistRequired: t('pharmacy.register.errors.pharmacistRequired'),
      onpcRequired: t('pharmacy.register.errors.onpcRequired'),
    }),
  ),
)
const step3Form = useForm({
  validationSchema: step3Schema,
  initialValues: {
    pharmacistName: '',
    onpcNumber: '',
  },
})
const [pharmacistName] = step3Form.defineField('pharmacistName')
const [onpcNumber] = step3Form.defineField('onpcNumber')

const showOptionalDocs = ref(false)
const uploadedDocuments = reactive<Partial<Record<DocumentType, CreatePharmacyDocumentDto>>>({})
const uploadingDocType = ref<DocumentType | null>(null)
const documentError = ref('')
const activeDocInputType = ref<DocumentType | null>(null)
const docFileInputRef = ref<HTMLInputElement | null>(null)

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`
}

function triggerDocumentPicker(type: DocumentType): void {
  documentError.value = ''
  activeDocInputType.value = type
  docFileInputRef.value?.click()
}

async function handleDocumentSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const docType = activeDocInputType.value
  input.value = ''
  if (!file || !docType) {
    return
  }

  documentError.value = ''
  if (!ALLOWED_DOC_MIME_TYPES.has(file.type.toLowerCase())) {
    documentError.value = t('pharmacy.register.errors.fileInvalidType')
    return
  }
  if (file.size < 1 || file.size > MAX_DOC_SIZE_BYTES) {
    documentError.value = t('pharmacy.register.errors.fileTooLarge')
    return
  }

  uploadingDocType.value = docType
  try {
    uploadedDocuments[docType] = await uploadPharmacyDocument(docType, file)
  } catch (error) {
    if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    documentError.value = t('pharmacy.register.errors.uploadFailed')
  } finally {
    uploadingDocType.value = null
  }
}

async function removeDocument(type: DocumentType): Promise<void> {
  const existing = uploadedDocuments[type]
  delete uploadedDocuments[type]
  if (!existing) {
    return
  }
  try {
    await deleteOnboardingDocument(existing.storageKey)
  } catch (error) {
    if (error instanceof PharmacyError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
    }
  }
}

const createMutation = useMutation({
  mutationFn: createPharmacy,
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ['profile', 'me'] })
    await router.push({ name: 'profile' })
  },
})

const submitError = computed(() => {
  if (createMutation.error.value instanceof PharmacyError) {
    if (createMutation.error.value.reason === 'unauthenticated') {
      return ''
    }
    if (createMutation.error.value.reason === 'onpc-conflict') {
      return t('pharmacy.register.errors.onpcConflict')
    }
    return t('pharmacy.register.errors.submitFailed')
  }
  return createMutation.error.value ? t('pharmacy.register.errors.submitFailed') : ''
})

const stepTitle = computed(() => {
  if (step.value === 1) {
    return t('pharmacy.register.step1Title')
  }
  if (step.value === 2) {
    return t('pharmacy.register.step2Title')
  }
  return t('pharmacy.register.step3Title')
})

const goStep2 = step1Form.handleSubmit(() => {
  step.value = 2
})

const goStep3 = step2Form.handleSubmit(() => {
  scheduleError.value = ''
  if (regularSlots.value.length === 0) {
    scheduleError.value = t('pharmacy.register.noRegularSlots')
    return
  }

  const allSlots = [...regularSlots.value, ...guardSlots.value]
  if (regularSlots.value.some((slot) => slot.days.length === 0)) {
    scheduleError.value = t('pharmacy.register.slotDaysRequired')
    return
  }
  if (
    allSlots.some(
      (slot) =>
        slot.days.length > 0 && (!slot.openTime || !slot.closeTime || slot.openTime === slot.closeTime),
    )
  ) {
    scheduleError.value = t('pharmacy.register.errors.invalidSlotTimes')
    return
  }

  step.value = 3
})

const submitDossier = step3Form.handleSubmit((step3Values) => {
  documentError.value = ''
  createMutation.reset()

  const missingMandatory = MANDATORY_DOCS.some((docType) => !uploadedDocuments[docType])
  if (missingMandatory) {
    documentError.value = t('pharmacy.register.errors.mandatoryDocsMissing')
    return
  }

  const documents = [...MANDATORY_DOCS, ...OPTIONAL_DOCS]
    .map((docType) => uploadedDocuments[docType])
    .filter((doc): doc is CreatePharmacyDocumentDto => Boolean(doc))

  createMutation.mutate({
    name: name.value ?? '',
    city: city.value ?? '',
    neighborhood: neighborhood.value ?? '',
    counterPhone: `+237${(counterNationalNumber.value ?? '').replace(/\s/g, '')}`,
    landmark: landmark.value ?? '',
    ...(latitude.value !== undefined && longitude.value !== undefined
      ? { latitude: latitude.value, longitude: longitude.value }
      : {}),
    schedules: flattenSchedules(),
    pharmacistName: step3Values.pharmacistName,
    onpcNumber: step3Values.onpcNumber,
    documents,
  })
})

function handleBack(): void {
  if (step.value > 1) {
    step.value = (step.value - 1) as 1 | 2
    return
  }
  void router.push({ name: 'profile' })
}
</script>

<template>
  <AppShell :title="t('pharmacy.register.title')" :nav-items="navItems">
    <template #header>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('pharmacy.register.back')"
        class="-ml-2 size-11 rounded-full"
        @click="handleBack"
      >
        <ArrowLeft class="size-5" aria-hidden="true" />
      </Button>
      <div class="flex min-w-0 flex-1 items-center justify-between gap-2">
        <div class="min-w-0">
          <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
            {{ stepTitle }}
          </h1>
        </div>
        <Badge variant="secondary" class="shrink-0 tabular-nums">
          {{ t('pharmacy.register.stepBadge', { step }) }}
        </Badge>
      </div>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-5 lg:max-w-xl" aria-live="polite">
      <!-- Barre de progression 3 étapes -->
      <div class="grid grid-cols-3 gap-2" aria-hidden="true">
        <div :class="cn('h-1.5 rounded-full', step >= 1 ? 'bg-primary' : 'bg-secondary')" />
        <div :class="cn('h-1.5 rounded-full', step >= 2 ? 'bg-primary' : 'bg-secondary')" />
        <div :class="cn('h-1.5 rounded-full', step >= 3 ? 'bg-primary' : 'bg-secondary')" />
      </div>

      <!-- ÉTAPE 1/3 : Identité rapide -->
      <form
        v-if="step === 1"
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="goStep2"
      >
        <FormField
          id="pharmacy-name"
          :label="t('pharmacy.register.nameLabel')"
          :error="step1Form.errors.value.name"
        >
          <template #default="{ errorId, hasError }">
            <Input
              id="pharmacy-name"
              v-model="name"
              :placeholder="t('pharmacy.register.namePlaceholder')"
              maxlength="120"
              :aria-invalid="hasError"
              :aria-describedby="errorId"
            />
          </template>
        </FormField>

        <FormField
          id="pharmacy-city"
          :label="t('pharmacy.register.cityLabel')"
          :error="step1Form.errors.value.city"
        >
          <template #default="{ errorId, hasError }">
            <Select v-model="city">
              <SelectTrigger
                id="pharmacy-city"
                :aria-invalid="hasError"
                :aria-describedby="errorId"
              >
                <SelectValue :placeholder="t('pharmacy.register.cityPlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in CITIES" :key="option" :value="option">
                  {{ option }}
                </SelectItem>
              </SelectContent>
            </Select>
          </template>
        </FormField>

        <FormField
          id="pharmacy-neighborhood"
          :label="t('pharmacy.register.neighborhoodLabel')"
          :error="step1Form.errors.value.neighborhood"
        >
          <template #default="{ errorId, hasError }">
            <Select v-model="neighborhood">
              <SelectTrigger
                id="pharmacy-neighborhood"
                :aria-invalid="hasError"
                :aria-describedby="errorId"
              >
                <SelectValue :placeholder="t('pharmacy.register.neighborhoodPlaceholder')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in NEIGHBORHOODS" :key="option" :value="option">
                  {{ option }}
                </SelectItem>
              </SelectContent>
            </Select>
          </template>
        </FormField>

        <FormField
          id="counter-phone"
          :label="t('pharmacy.register.counterPhoneLabel')"
          :error="step1Form.errors.value.counterNationalNumber"
        >
          <template #default="{ errorId, hasError }">
            <PhoneInput
              id="counter-phone"
              v-model="formattedCounterPhone"
              :country-code-label="t('pharmacy.register.countryCode')"
              :placeholder="t('pharmacy.register.phonePlaceholder')"
              :maxlength="12"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <div class="flex flex-col gap-2 pt-2">
          <Button type="submit" size="lg" class="min-h-[52px] w-full rounded-full text-sm font-semibold">
            {{ t('pharmacy.register.continue') }}
          </Button>
          <RouterLink
            :to="{ name: 'profile' }"
            :class="
              cn(
                buttonVariants({ variant: 'ghost', size: 'lg' }),
                'min-h-12 w-full rounded-full text-sm font-medium text-muted-foreground',
              )
            "
          >
            {{ t('pharmacy.register.saveLater') }}
          </RouterLink>
        </div>
      </form>

      <!-- ÉTAPE 2/3 : Repère, horaires & garde -->
      <form
        v-else-if="step === 2"
        class="flex flex-col gap-5"
        novalidate
        @submit.prevent="goStep3"
      >
        <Card class="flex flex-col gap-3 p-4">
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.register.locationSection') }}
          </h2>
          <FormField
            id="landmark-input"
            :label="t('pharmacy.register.landmarkLabel')"
            :error="step2Form.errors.value.landmark"
          >
            <template #default="{ errorId, hasError }">
              <Input
                id="landmark-input"
                v-model="landmark"
                :placeholder="t('pharmacy.register.landmarkPlaceholder')"
                maxlength="200"
                :aria-invalid="hasError"
                :aria-describedby="errorId"
              />
            </template>
          </FormField>

          <Button
            type="button"
            variant="secondary"
            :disabled="isLocating"
            class="min-h-12 w-full justify-center gap-2 rounded-full text-xs font-semibold text-primary"
            @click="captureCurrentLocation"
          >
            <LocateFixed class="size-4" aria-hidden="true" />
            {{
              isLocating
                ? t('pharmacy.register.locating')
                : t('pharmacy.register.useCurrentLocation')
            }}
          </Button>
          <p v-if="latitude !== undefined && longitude !== undefined" class="text-xs text-primary">
            {{ t('pharmacy.register.locationCaptured', { lat: latitude, lng: longitude }) }}
          </p>
          <p v-if="locationError" class="text-xs text-error" role="alert">
            {{ locationError }}
          </p>
        </Card>

        <!-- Horaires réguliers -->
        <Card class="flex flex-col gap-4 rounded-2xl p-4">
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.register.schedulesSection') }}
          </h2>
          <div class="flex flex-col gap-3">
            <div
              v-for="(slot, index) in regularSlots"
              :key="`reg-slot-${index}`"
              :class="
                cn(
                  'flex flex-col gap-3',
                  regularSlots.length > 1 && 'rounded-xl border border-border bg-background p-3',
                )
              "
            >
              <div v-if="regularSlots.length > 1" class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-foreground">
                  {{ t('pharmacy.register.slotLabel', { index: index + 1 }) }}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  :aria-label="t('pharmacy.register.removeSlot', { index: index + 1 })"
                  class="-my-2 -mr-2 size-10 shrink-0 rounded-full text-muted-foreground"
                  @click="removeTimeSlot('REGULAR', index)"
                >
                  <X class="size-5" aria-hidden="true" />
                </Button>
              </div>
              <div
                class="grid grid-cols-7 justify-items-center gap-1"
                role="group"
                :aria-label="`${t('pharmacy.register.schedulesSection')} ${t('pharmacy.register.slotLabel', { index: index + 1 })}`"
              >
                <Button
                  v-for="day in DAYS"
                  :key="`reg-${index}-${day}`"
                  type="button"
                  :aria-label="t(`pharmacy.register.dayNames.${day}`)"
                  :aria-pressed="slot.days.includes(day)"
                  variant="outline"
                  :class="
                    cn(
                      'h-12 w-full max-w-12 rounded-xl px-0 text-xs font-semibold',
                      slot.days.includes(day)
                        ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                        : 'border-border bg-background text-muted-foreground',
                    )
                  "
                  @click="toggleSlotDay(slot, day)"
                >
                  {{ t(`pharmacy.register.days.${day}`) }}
                </Button>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <FormField :id="`slot-open-${index}`" :label="t('pharmacy.register.openTimeLabel')">
                  <TimePicker :id="`slot-open-${index}`" v-model="slot.openTime" />
                </FormField>
                <FormField :id="`slot-close-${index}`" :label="t('pharmacy.register.closeTimeLabel')">
                  <TimePicker :id="`slot-close-${index}`" v-model="slot.closeTime" />
                </FormField>
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            class="min-h-12 self-start gap-1.5 rounded-lg px-1 text-xs font-semibold text-primary hover:bg-transparent hover:opacity-80"
            @click="addTimeSlot('REGULAR')"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('pharmacy.register.addSlot') }}
          </Button>
        </Card>

        <!-- Horaires de garde -->
        <Card class="flex flex-col gap-4 rounded-2xl p-4">
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.register.guardSection') }}
          </h2>
          <div class="flex flex-col gap-3">
            <div
              v-for="(slot, index) in guardSlots"
              :key="`guard-slot-${index}`"
              :class="
                cn(
                  'flex flex-col gap-3',
                  guardSlots.length > 1 && 'rounded-xl border border-border bg-background p-3',
                )
              "
            >
              <div v-if="guardSlots.length > 1" class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-foreground">
                  {{ t('pharmacy.register.slotLabel', { index: index + 1 }) }}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  :aria-label="t('pharmacy.register.removeSlot', { index: index + 1 })"
                  class="-my-2 -mr-2 size-10 shrink-0 rounded-full text-muted-foreground"
                  @click="removeTimeSlot('GUARD', index)"
                >
                  <X class="size-5" aria-hidden="true" />
                </Button>
              </div>
              <div
                class="grid grid-cols-7 justify-items-center gap-1"
                role="group"
                :aria-label="`${t('pharmacy.register.guardSection')} ${t('pharmacy.register.slotLabel', { index: index + 1 })}`"
              >
                <Button
                  v-for="day in DAYS"
                  :key="`guard-${index}-${day}`"
                  type="button"
                  :aria-label="`${t('pharmacy.register.guardSection')} ${t(`pharmacy.register.dayNames.${day}`)}`"
                  :aria-pressed="slot.days.includes(day)"
                  variant="outline"
                  :class="
                    cn(
                      'h-12 w-full max-w-12 rounded-xl px-0 text-xs font-semibold',
                      slot.days.includes(day)
                        ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                        : 'border-border bg-background text-muted-foreground',
                    )
                  "
                  @click="toggleSlotDay(slot, day)"
                >
                  {{ t(`pharmacy.register.days.${day}`) }}
                </Button>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <FormField :id="`guard-start-${index}`" :label="t('pharmacy.register.guardStartLabel')">
                  <TimePicker :id="`guard-start-${index}`" v-model="slot.openTime" />
                </FormField>
                <FormField :id="`guard-end-${index}`" :label="t('pharmacy.register.guardEndLabel')">
                  <TimePicker :id="`guard-end-${index}`" v-model="slot.closeTime" />
                </FormField>
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            class="min-h-12 self-start gap-1.5 rounded-lg px-1 text-xs font-semibold text-primary hover:bg-transparent hover:opacity-80"
            @click="addTimeSlot('GUARD')"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('pharmacy.register.addSlot') }}
          </Button>
        </Card>

        <p v-if="scheduleError" class="text-sm text-error" role="alert">{{ scheduleError }}</p>

        <Button type="submit" size="lg" class="min-h-[52px] w-full rounded-full text-sm font-semibold">
          {{ t('pharmacy.register.continue') }}
        </Button>
      </form>

      <!-- ÉTAPE 3/3 : Pièce & soumission -->
      <form
        v-else
        class="flex flex-col gap-5"
        novalidate
        @submit.prevent="submitDossier"
      >
        <!-- eslint-disable-next-line vue/no-restricted-html-elements -- sélecteur de fichier natif masqué pour l'upload S3 -->
        <input
          ref="docFileInputRef"
          id="pharmacy-doc-input"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          class="sr-only"
          @change="handleDocumentSelected"
        />

        <Card class="flex flex-col gap-3 p-4">
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.register.pharmacistSection') }}
          </h2>
          <FormField
            id="pharmacist-name"
            :label="t('pharmacy.register.pharmacistNameLabel')"
            :error="step3Form.errors.value.pharmacistName"
          >
            <template #default="{ errorId, hasError }">
              <Input
                id="pharmacist-name"
                v-model="pharmacistName"
                :placeholder="t('pharmacy.register.pharmacistNamePlaceholder')"
                maxlength="120"
                :aria-invalid="hasError"
                :aria-describedby="errorId"
              />
            </template>
          </FormField>

          <FormField
            id="onpc-number"
            :label="t('pharmacy.register.onpcNumberLabel')"
            :error="step3Form.errors.value.onpcNumber"
          >
            <template #default="{ errorId, hasError }">
              <Input
                id="onpc-number"
                v-model="onpcNumber"
                :placeholder="t('pharmacy.register.onpcNumberPlaceholder')"
                maxlength="60"
                :aria-invalid="hasError"
                :aria-describedby="errorId"
              />
            </template>
          </FormField>
        </Card>

        <!-- Pièces obligatoires -->
        <Card class="flex flex-col gap-3 rounded-2xl p-4">
          <h2 class="text-sm font-semibold text-foreground">
            {{ t('pharmacy.register.mandatoryDocsSection') }}
          </h2>
          <div class="flex flex-col divide-y divide-border">
            <div
              v-for="docType in MANDATORY_DOCS"
              :key="docType"
              class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <span
                  v-if="uploadedDocuments[docType]"
                  class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success-container text-on-success-container"
                  aria-hidden="true"
                >
                  <CheckCircle2 class="size-[18px]" />
                </span>
                <div class="flex min-w-0 flex-col gap-0.5">
                  <p class="truncate text-sm text-foreground">
                    {{ t(`pharmacy.register.docs.${docType}`) }}
                  </p>
                  <p
                    v-if="uploadedDocuments[docType]"
                    class="truncate text-xs text-primary tabular-nums"
                  >
                    {{ uploadedDocuments[docType]!.fileName }} ·
                    {{ formatFileSize(uploadedDocuments[docType]!.sizeBytes) }}
                  </p>
                </div>
              </div>
              <Button
                v-if="uploadedDocuments[docType]"
                type="button"
                variant="ghost"
                size="icon"
                :aria-label="t('pharmacy.register.removeFile')"
                class="-mr-2 size-12 shrink-0 rounded-full text-muted-foreground hover:bg-secondary hover:text-error"
                @click="removeDocument(docType)"
              >
                <Trash2 class="size-5" aria-hidden="true" />
              </Button>
              <Button
                v-else
                type="button"
                variant="secondary"
                :disabled="uploadingDocType === docType"
                class="min-h-12 shrink-0 gap-1.5 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-container"
                @click="triggerDocumentPicker(docType)"
              >
                <Upload class="size-[18px]" aria-hidden="true" />
                {{
                  uploadingDocType === docType
                    ? t('pharmacy.register.uploadingFile')
                    : t('pharmacy.register.addFile')
                }}
              </Button>
            </div>
          </div>
        </Card>

        <!-- Pièces complémentaires -->
        <Card class="overflow-hidden rounded-2xl">
          <Button
            type="button"
            variant="ghost"
            class="flex h-auto min-h-14 w-full items-center justify-between rounded-none px-4 py-0 text-sm font-semibold text-foreground hover:bg-secondary"
            @click="showOptionalDocs = !showOptionalDocs"
          >
            <span>{{ t('pharmacy.register.optionalDocsSection') }}</span>
            <ChevronUp v-if="showOptionalDocs" class="size-5 text-muted-foreground" aria-hidden="true" />
            <ChevronDown v-else class="size-5 text-muted-foreground" aria-hidden="true" />
          </Button>
          <div
            v-if="showOptionalDocs"
            class="flex flex-col divide-y divide-border border-t border-border px-4 pb-4 pt-1"
          >
            <div
              v-for="docType in OPTIONAL_DOCS"
              :key="docType"
              class="flex items-center justify-between gap-3 py-2.5 last:pb-0"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <span
                  v-if="uploadedDocuments[docType]"
                  class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success-container text-on-success-container"
                  aria-hidden="true"
                >
                  <CheckCircle2 class="size-[18px]" />
                </span>
                <div class="flex min-w-0 flex-col gap-0.5">
                  <p class="truncate text-sm text-foreground">
                    {{ t(`pharmacy.register.docs.${docType}`) }}
                  </p>
                  <p
                    v-if="uploadedDocuments[docType]"
                    class="truncate text-xs text-primary tabular-nums"
                  >
                    {{ uploadedDocuments[docType]!.fileName }} ·
                    {{ formatFileSize(uploadedDocuments[docType]!.sizeBytes) }}
                  </p>
                </div>
              </div>
              <Button
                v-if="uploadedDocuments[docType]"
                type="button"
                variant="ghost"
                size="icon"
                :aria-label="t('pharmacy.register.removeFile')"
                class="-mr-2 size-12 shrink-0 rounded-full text-muted-foreground hover:bg-secondary hover:text-error"
                @click="removeDocument(docType)"
              >
                <Trash2 class="size-5" aria-hidden="true" />
              </Button>
              <Button
                v-else
                type="button"
                variant="secondary"
                :disabled="uploadingDocType === docType"
                class="min-h-12 shrink-0 gap-1.5 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-container"
                @click="triggerDocumentPicker(docType)"
              >
                <Upload class="size-[18px]" aria-hidden="true" />
                {{
                  uploadingDocType === docType
                    ? t('pharmacy.register.uploadingFile')
                    : t('pharmacy.register.addFile')
                }}
              </Button>
            </div>
          </div>
        </Card>

        <p v-if="documentError" class="text-sm text-error" role="alert">{{ documentError }}</p>
        <p v-if="submitError" class="text-sm text-error" role="alert">{{ submitError }}</p>

        <Button
          type="submit"
          size="lg"
          :disabled="createMutation.isPending.value || uploadingDocType !== null"
          class="min-h-[52px] w-full rounded-full text-sm font-semibold"
        >
          {{
            createMutation.isPending.value
              ? t('pharmacy.register.submitting')
              : t('pharmacy.register.submit')
          }}
        </Button>
      </form>
    </div>
  </AppShell>
</template>
