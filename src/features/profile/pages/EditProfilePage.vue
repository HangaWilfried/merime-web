<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { toTypedSchema } from '@vee-validate/yup'
import { ArrowLeft, Camera, Trash2 } from '@lucide/vue'
import { useForm } from 'vee-validate'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import type { UpdateMyProfileDto } from '@/shared/api/generated/types.gen'
import { AppShell } from '@/shared/layout'
import {
  Button,
  FormField,
  Input,
  PhoneInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui'
import { formatCameroonNationalNumber, formatCameroonPhone } from '../lib/phone-format'
import { useProfileNavItems } from '../lib/profile-nav'
import {
  deleteUserAvatar,
  getMyProfile,
  myProfileQueryKey,
  ProfileError,
  updateMyProfile,
  uploadUserAvatar,
} from '../services/profile-api'
import { createProfileSchema } from '../validation/profile-schema'

const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useProfileNavItems()
const profileQuery = useQuery({
  queryKey: myProfileQueryKey,
  queryFn: getMyProfile,
  retry: false,
})

const validationSchema = computed(() =>
  toTypedSchema(
    createProfileSchema({
      nameRequired: t('profile.nameRequired'),
      phoneRequired: t('profile.phoneRequired'),
      emailInvalid: t('profile.emailInvalid'),
      fieldTooLong: t('profile.fieldTooLong'),
    }),
  ),
)

const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema,
  initialValues: {
    name: '',
    nationalNumber: '',
    email: '',
    city: '',
    neighborhood: '',
  },
})

const [name] = defineField('name')
const [nationalNumber] = defineField('nationalNumber')
const [email] = defineField('email')
const [city] = defineField('city')
const [neighborhood] = defineField('neighborhood')

const formattedNationalNumber = computed({
  get: () => formatCameroonNationalNumber(nationalNumber.value ?? ''),
  set: (value: string) => {
    nationalNumber.value = value.replace(/\D/g, '').slice(0, 9)
  },
})

const profile = computed(() => profileQuery.data.value)
const isAdmin = computed(() => profile.value?.platformRole === 'ADMIN')
const headerUser = computed(() =>
  profile.value
    ? {
        name: profile.value.name,
        subtitle: formatCameroonPhone(profile.value.phone),
      }
    : null,
)
const initials = computed(
  () =>
    profile.value?.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase())
      .join('') ?? '',
)
const cities = ['Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Bamenda', 'Kribi', 'Limbé']
const neighborhoods = ['Akwa', 'Bonapriso', 'Deïdo', 'Makepe', 'Bépanda', 'Bonanjo', 'Kotto']
const cityOptions = computed(() =>
  city.value && !cities.includes(city.value) ? [city.value, ...cities] : cities,
)
const neighborhoodOptions = computed(() =>
  neighborhood.value && !neighborhoods.includes(neighborhood.value)
    ? [neighborhood.value, ...neighborhoods]
    : neighborhoods,
)
const loadError = computed(() => (profileQuery.error.value ? t('profile.loadFailed') : ''))
const avatarInputRef = ref<HTMLInputElement | null>(null)
const pendingAvatarStorageKey = ref<string | null | undefined>(undefined)
const localAvatarPreviewUrl = ref<string | null>(null)
const avatarError = ref('')
const isUploadingAvatar = ref(false)

const displayedAvatarUrl = computed(() => {
  if (pendingAvatarStorageKey.value === null) {
    return null
  }
  return localAvatarPreviewUrl.value ?? profile.value?.avatarUrl ?? null
})

function revokeLocalPreview(): void {
  if (localAvatarPreviewUrl.value) {
    URL.revokeObjectURL(localAvatarPreviewUrl.value)
    localAvatarPreviewUrl.value = null
  }
}

onBeforeUnmount(() => {
  revokeLocalPreview()
})

function openAvatarPicker(): void {
  avatarError.value = ''
  avatarInputRef.value?.click()
}

async function handleAvatarSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) {
    return
  }

  avatarError.value = ''
  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type.toLowerCase())) {
    avatarError.value = t('profile.photoInvalidType')
    return
  }
  if (file.size < 1 || file.size > MAX_AVATAR_SIZE_BYTES) {
    avatarError.value = t('profile.photoTooLarge')
    return
  }

  isUploadingAvatar.value = true
  try {
    const storageKey = await uploadUserAvatar(file)
    revokeLocalPreview()
    localAvatarPreviewUrl.value = URL.createObjectURL(file)
    pendingAvatarStorageKey.value = storageKey
  } catch (error) {
    if (error instanceof ProfileError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    avatarError.value = t('profile.photoUploadFailed')
  } finally {
    isUploadingAvatar.value = false
  }
}

async function removeAvatar(): Promise<void> {
  avatarError.value = ''
  revokeLocalPreview()
  const unsavedKey =
    typeof pendingAvatarStorageKey.value === 'string' ? pendingAvatarStorageKey.value : null
  pendingAvatarStorageKey.value = null
  if (unsavedKey) {
    try {
      await deleteUserAvatar(unsavedKey)
    } catch {
      // L'objet temporaire S3 sera ignoré côté profil si la suppression distante échoue.
    }
  }
}

const updateError = computed(() => {
  if (updateMutation.error.value instanceof ProfileError) {
    if (updateMutation.error.value.reason === 'phone-conflict') {
      return t('profile.phoneConflict')
    }
    if (updateMutation.error.value.reason === 'avatar-invalid') {
      return t('profile.photoVerifyFailed')
    }
    return t('profile.updateFailed')
  }
  return updateMutation.error.value ? t('profile.updateFailed') : ''
})

const updateMutation = useMutation({
  mutationFn: updateMyProfile,
  onSuccess: async (updatedProfile) => {
    queryClient.setQueryData(myProfileQueryKey, updatedProfile)
    queryClient.setQueryData(['auth', 'session'], {
      id: updatedProfile.id,
      name: updatedProfile.name,
      phone: updatedProfile.phone,
      platformRole: updatedProfile.platformRole,
    })
    await router.push({ name: 'profile' })
  },
})

watch(
  () => profile.value,
  (value) => {
    if (!value) {
      return
    }
    resetForm({
      values: {
        name: value.name,
        nationalNumber: value.phone.startsWith('+237') ? value.phone.slice(4) : value.phone,
        email: value.email ?? '',
        city: value.city ?? '',
        neighborhood: value.neighborhood ?? '',
      },
    })
  },
  { immediate: true },
)

watch(
  () => [profileQuery.error.value, updateMutation.error.value] as const,
  (errorsList) => {
    if (
      errorsList.some(
        (error) => error instanceof ProfileError && error.reason === 'unauthenticated',
      )
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
    }
  },
)

const submitProfile = handleSubmit((values) => {
  updateMutation.reset()
  const update: UpdateMyProfileDto = {
    name: values.name,
    phone: `+237${values.nationalNumber}`,
    email: values.email || null,
  }
  if (!isAdmin.value) {
    update.city = values.city || null
    update.neighborhood = values.neighborhood || null
  }
  if (pendingAvatarStorageKey.value !== undefined) {
    update.avatarStorageKey = pendingAvatarStorageKey.value
  }
  updateMutation.mutate(update)
})

async function retryProfile(): Promise<void> {
  await profileQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('profile.editTitle')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <RouterLink
        :to="{ name: 'profile' }"
        :aria-label="t('profile.back')"
        class="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ArrowLeft class="size-5" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
        {{ t('profile.editTitle') }}
      </h1>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-6 lg:max-w-xl" aria-live="polite">
      <p v-if="profileQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('profile.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryProfile">
          {{ t('profile.retry') }}
        </Button>
      </div>

      <form
        id="profile-form"
        v-else-if="profile"
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="submitProfile"
      >
        <section
          :aria-label="t('profile.photoSection')"
          class="flex flex-col items-center gap-2 pt-2"
        >
          <img
            v-if="displayedAvatarUrl"
            :src="displayedAvatarUrl"
            :alt="t('profile.photoPreviewAlt')"
            class="size-20 rounded-full object-cover"
          />
          <div
            v-else
            class="inline-flex size-20 items-center justify-center rounded-full bg-primary-container text-2xl font-bold text-on-primary-container"
            aria-hidden="true"
          >
            {{ initials }}
          </div>
          <!-- eslint-disable-next-line vue/no-restricted-html-elements -- sélecteur de fichier natif masqué pour l'upload S3 -->
          <input
            ref="avatarInputRef"
            id="profile-avatar-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="sr-only"
            @change="handleAvatarSelected"
          />
          <div class="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              :disabled="isUploadingAvatar || updateMutation.isPending.value"
              class="min-h-12 gap-1 rounded-full px-3 text-xs font-semibold text-primary"
              @click="openAvatarPicker"
            >
              <Camera class="size-[18px]" aria-hidden="true" />
              {{ isUploadingAvatar ? t('profile.uploadingPhoto') : t('profile.changePhoto') }}
            </Button>
            <Button
              v-if="displayedAvatarUrl"
              type="button"
              variant="ghost"
              :disabled="isUploadingAvatar || updateMutation.isPending.value"
              class="min-h-12 gap-1 rounded-full px-3 text-xs font-semibold text-error hover:bg-error-container hover:text-on-error-container"
              @click="removeAvatar"
            >
              <Trash2 class="size-4" aria-hidden="true" />
              {{ t('profile.removePhoto') }}
            </Button>
          </div>
          <p v-if="avatarError" class="text-center text-xs text-error" role="alert">
            {{ avatarError }}
          </p>
        </section>

        <FormField id="profile-name" :label="t('profile.name')" :error="errors.name">
          <template #default="{ errorId, hasError }">
            <Input
              id="profile-name"
              v-model="name"
              autocomplete="name"
              maxlength="100"
              :aria-invalid="hasError"
              :aria-describedby="errorId"
            />
          </template>
        </FormField>

        <FormField id="profile-phone" :label="t('profile.phone')" :error="errors.nationalNumber">
          <template #default="{ errorId, hasError }">
            <PhoneInput
              id="profile-phone"
              v-model="formattedNationalNumber"
              :country-code-label="t('profile.countryCode')"
              :placeholder="t('profile.phonePlaceholder')"
              :maxlength="12"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <FormField id="profile-email" :label="t('profile.email')" :error="errors.email">
          <template #default="{ errorId, hasError }">
            <Input
              id="profile-email"
              v-model="email"
              type="email"
              autocomplete="email"
              maxlength="254"
              :aria-invalid="hasError"
              :aria-describedby="errorId"
            />
          </template>
        </FormField>

        <template v-if="!isAdmin">
          <FormField id="profile-city" :label="t('profile.city')" :error="errors.city">
            <template #default="{ errorId, hasError }">
              <Select v-model="city">
                <SelectTrigger
                  id="profile-city"
                  :aria-invalid="hasError"
                  :aria-describedby="errorId"
                >
                  <SelectValue :placeholder="t('profile.chooseCity')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="option in cityOptions" :key="option" :value="option">
                    {{ option }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </template>
          </FormField>

          <FormField
            id="profile-neighborhood"
            :label="t('profile.neighborhood')"
            :error="errors.neighborhood"
          >
            <template #default="{ errorId, hasError }">
              <Select v-model="neighborhood">
                <SelectTrigger
                  id="profile-neighborhood"
                  :aria-invalid="hasError"
                  :aria-describedby="errorId"
                >
                  <SelectValue :placeholder="t('profile.chooseNeighborhood')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="option in neighborhoodOptions" :key="option" :value="option">
                    {{ option }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </template>
          </FormField>
        </template>

        <p v-if="updateError" class="text-sm text-error" role="alert">{{ updateError }}</p>
      </form>

      <div v-if="profile && !loadError" class="pt-2">
        <Button
          type="submit"
          form="profile-form"
          size="lg"
          :disabled="updateMutation.isPending.value"
          class="min-h-[52px] w-full rounded-full text-sm font-semibold disabled:cursor-wait"
        >
          {{ updateMutation.isPending.value ? t('profile.saving') : t('profile.save') }}
        </Button>
      </div>
    </div>
  </AppShell>
</template>
