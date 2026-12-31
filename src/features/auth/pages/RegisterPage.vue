<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { useMutation } from '@tanstack/vue-query'
import { toTypedSchema } from '@vee-validate/yup'
import { useForm } from 'vee-validate'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import * as yup from 'yup'
import { Button, FormField, Input, PasswordInput, PhoneInput } from '@/shared/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import {
  redirectToSessionPreparation,
  register,
  RegisterError,
} from '../services/auth-api'

const CITY_NEIGHBORHOODS: Record<string, string[]> = {
  Douala: ['Akwa', 'Bonapriso', 'Deïdo', 'Makepe', 'Bépanda', 'Bonanjo', 'Kotto'],
  Yaoundé: ['Bastos', 'Mvan', 'Nlongkak', 'Essos', 'Biyem-Assi', 'Odza'],
  Bafoussam: ['Tamdja', 'Djeleng', 'Banengo', 'Kamkop'],
  Garoua: ['Marouaré', 'Poumpoumré', 'Yelwa'],
  Bamenda: ['Commercial Avenue', 'Nkwen', 'Mankon'],
  Kribi: ['Mpalla', 'Talla', 'Dombe'],
  Limbé: ['Down Beach', 'Bota', 'Mile 4'],
}

const CITIES = Object.keys(CITY_NEIGHBORHOODS)

const { t } = useI18n()
const router = useRouter()

const registerMutation = useMutation({
  mutationFn: register,
  onSuccess: redirectToSessionPreparation,
})

const isSubmitting = computed(() => registerMutation.isPending.value)

const errorMessage = computed(() => {
  if (registerMutation.error.value instanceof RegisterError) {
    return registerMutation.error.value.reason === 'phone-conflict'
      ? t('auth.register.phoneConflict')
      : t('auth.register.unavailable')
  }
  return registerMutation.error.value ? t('auth.register.unavailable') : ''
})

const validationSchema = computed(() =>
  toTypedSchema(
    yup.object({
      name: yup.string().trim().required(t('auth.register.requiredName')),
      nationalNumber: yup
        .string()
        .transform((value: unknown) =>
          typeof value === 'string' ? value.replace(/\D/g, '') : value,
        )
        .matches(/^6\d{8}$/, t('auth.register.requiredPhone'))
        .required(t('auth.register.requiredPhone')),
      city: yup.string().required(t('auth.register.requiredCity')),
      neighborhood: yup.string().required(t('auth.register.requiredNeighborhood')),
      password: yup
        .string()
        .min(8, t('auth.register.requiredPassword'))
        .required(t('auth.register.requiredPassword')),
    }),
  ),
)

const { defineField, errors, handleSubmit, setFieldValue } = useForm({
  validationSchema,
  initialValues: {
    name: '',
    nationalNumber: '',
    city: '',
    neighborhood: '',
    password: '',
  },
})

const [name] = defineField('name')
const [nationalNumber] = defineField('nationalNumber')
const [city] = defineField('city')
const [neighborhood] = defineField('neighborhood')
const [password] = defineField('password')

const availableNeighborhoods = computed(
  () => CITY_NEIGHBORHOODS[city.value ?? ''] ?? CITY_NEIGHBORHOODS.Douala ?? [],
)

watch(city, (nextCity) => {
  const allowed = CITY_NEIGHBORHOODS[nextCity ?? ''] ?? []
  if (!allowed.includes(neighborhood.value ?? '')) {
    setFieldValue('neighborhood', '')
  }
})

const submitRegister = handleSubmit((values) => {
  registerMutation.reset()
  registerMutation.mutate({
    name: values.name.trim(),
    phone: `+237${values.nationalNumber.replace(/\D/g, '')}`,
    city: values.city,
    neighborhood: values.neighborhood,
    password: values.password,
  })
})
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-md">
    <header class="sticky top-0 z-10 flex min-h-16 items-center gap-2 bg-surface px-4 py-2 border-b border-border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('auth.register.backToLogin')"
        class="-ml-2 size-12 rounded-full text-foreground"
        @click="router.push({ name: 'login' })"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </Button>
      <h1 class="text-xl font-semibold">{{ t('auth.register.title') }}</h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 pb-6 pt-6">
      <form class="flex flex-col gap-5" novalidate @submit.prevent="submitRegister">
        <FormField
          id="full-name"
          error-id="name-error"
          :label="t('auth.register.fullName')"
          :error="errors.name"
        >
          <template #default="{ errorId, hasError }">
            <Input
              id="full-name"
              v-model="name"
              type="text"
              autocomplete="name"
              :placeholder="t('auth.register.fullNamePlaceholder')"
              :aria-invalid="hasError || undefined"
              :aria-describedby="errorId"
            />
          </template>
        </FormField>

        <FormField
          id="national-number"
          error-id="phone-error"
          :label="t('auth.register.phone')"
          :error="errors.nationalNumber"
        >
          <template #default="{ errorId, hasError }">
            <PhoneInput
              id="national-number"
              v-model="nationalNumber"
              :placeholder="t('auth.register.phonePlaceholder')"
              :maxlength="11"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <FormField
          id="city-select"
          error-id="city-error"
          :label="t('auth.register.city')"
          :error="errors.city"
        >
          <Select v-model="city">
            <SelectTrigger id="city-select">
              <SelectValue :placeholder="t('auth.register.cityPlaceholder')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="option in CITIES" :key="option" :value="option">
                {{ option }}
              </SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          id="neighborhood-select"
          error-id="neighborhood-error"
          :label="t('auth.register.neighborhood')"
          :error="errors.neighborhood"
        >
          <Select v-model="neighborhood">
            <SelectTrigger id="neighborhood-select">
              <SelectValue :placeholder="t('auth.register.neighborhoodPlaceholder')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in availableNeighborhoods"
                :key="option"
                :value="option"
              >
                {{ option }}
              </SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          id="password"
          error-id="password-error"
          :label="t('auth.register.password')"
          :error="errors.password"
        >
          <template #default="{ errorId, hasError }">
            <PasswordInput
              id="password"
              v-model="password"
              :show-label="t('auth.login.showPassword')"
              :hide-label="t('auth.login.hidePassword')"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <p v-if="errorMessage" class="text-sm text-destructive" role="alert">
          {{ errorMessage }}
        </p>

        <Button
          type="submit"
          size="lg"
          :disabled="isSubmitting"
          class="min-h-[52px] w-full rounded-full text-sm font-semibold"
        >
          {{ isSubmitting ? t('auth.register.submitting') : t('auth.register.submit') }}
        </Button>
      </form>

      <footer class="flex items-center justify-center">
        <RouterLink
          :to="{ name: 'login' }"
          class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm text-muted-foreground hover:bg-secondary"
        >
          <span>{{ t('auth.register.alreadyAccount') }}</span>
          <span class="font-semibold text-primary">{{ t('auth.register.signIn') }}</span>
        </RouterLink>
      </footer>
    </main>
  </div>
</template>
