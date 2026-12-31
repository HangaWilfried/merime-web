<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { toTypedSchema } from '@vee-validate/yup'
import { ArrowLeft } from '@lucide/vue'
import { useForm } from 'vee-validate'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Button, FormField, PasswordInput, PhoneInput } from '@/shared/ui'
import {
  LoginError,
  login,
  redirectToSessionPreparation,
} from '../services/auth-api'
import { createLoginSchema } from '../validation/login-schema'

const { t } = useI18n()
const router = useRouter()

const loginMutation = useMutation({
  mutationFn: login,
  onSuccess: redirectToSessionPreparation,
})
const isSubmitting = computed(() => loginMutation.isPending.value)

const errorMessage = computed(() => {
  if (loginMutation.error.value instanceof LoginError) {
    return loginMutation.error.value.reason === 'invalid-credentials'
      ? t('auth.login.invalidCredentials')
      : t('auth.login.unavailable')
  }

  return loginMutation.error.value ? t('auth.login.unavailable') : ''
})

const validationSchema = computed(() =>
  toTypedSchema(
    createLoginSchema({
      requiredPhone: t('auth.login.requiredPhone'),
      requiredPassword: t('auth.login.requiredPassword'),
    }),
  ),
)

const { defineField, errors, handleSubmit } = useForm({
  validationSchema,
  initialValues: {
    nationalNumber: '',
    password: '',
  },
})

const [nationalNumber] = defineField('nationalNumber')
const [password] = defineField('password')

const submitLogin = handleSubmit((values) => {
  loginMutation.reset()
  loginMutation.mutate({
    phone: `+237${values.nationalNumber}`,
    password: values.password,
  })
})
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-md">
    <header class="sticky top-0 z-10 flex min-h-16 items-center gap-2 px-4 py-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('auth.login.back')"
        class="-ml-2 size-12 rounded-full text-foreground"
        @click="router.back()"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </Button>
      <h1 class="text-xl font-semibold">{{ t('auth.login.title') }}</h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 pb-6 pt-6">
      <form class="flex flex-col gap-6" novalidate @submit.prevent="submitLogin">
        <FormField
          id="national-number"
          error-id="phone-error"
          :label="t('auth.login.phone')"
          :error="errors.nationalNumber"
        >
          <template #default="{ errorId, hasError }">
            <PhoneInput
              id="national-number"
              v-model="nationalNumber"
              :placeholder="t('auth.login.phonePlaceholder')"
              :maxlength="11"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <FormField
          id="password"
          error-id="password-error"
          :label="t('auth.login.password')"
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
          <template #hint>
            <div class="flex justify-end">
              <Button
                type="button"
                variant="link"
                disabled
                class="-mr-2 min-h-12 px-2 text-xs font-semibold"
              >
                {{ t('auth.login.forgotPassword') }}
              </Button>
            </div>
          </template>
        </FormField>

        <p v-if="errorMessage" class="text-sm text-error" role="alert">
          {{ errorMessage }}
        </p>
        <Button
          type="submit"
          size="lg"
          :disabled="isSubmitting"
          class="min-h-[52px] w-full rounded-full text-sm font-semibold disabled:cursor-wait"
        >
          {{ isSubmitting ? t('auth.login.submitting') : t('auth.login.submit') }}
        </Button>
      </form>

      <footer class="flex items-center justify-center">
        <RouterLink
          :to="{ name: 'register' }"
          class="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-input bg-background px-4 text-sm font-semibold text-primary shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          {{ t('auth.login.createAccount') }}
        </RouterLink>
      </footer>
    </main>
  </div>
</template>
