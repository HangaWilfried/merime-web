<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { LoginError, login } from '../services/auth-api'
import { loginSchema } from '../validation/login-schema'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const nationalNumber = ref('')
const password = ref('')
const showPassword = ref(false)
const phoneError = ref('')
const passwordError = ref('')
const feedback = ref('')

const loginMutation = useMutation({
  mutationFn: login,
  onSuccess: async () => {
    const redirect = route.query.redirect
    if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
      await router.replace(redirect)
      return
    }

    feedback.value = t('auth.login.success')
    password.value = ''
  },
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

async function submitLogin(): Promise<void> {
  phoneError.value = ''
  passwordError.value = ''
  feedback.value = ''
  loginMutation.reset()

  const result = loginSchema.safeParse({
    nationalNumber: nationalNumber.value.replace(/\s/g, ''),
    password: password.value,
  })

  if (!result.success) {
    for (const issue of result.error.issues) {
      if (issue.path[0] === 'nationalNumber') {
        phoneError.value = t('auth.login.requiredPhone')
      } else if (issue.path[0] === 'password') {
        passwordError.value = t('auth.login.requiredPassword')
      }
    }
    return
  }

  loginMutation.mutate({
    phone: `+237${result.data.nationalNumber}`,
    password: result.data.password,
  })
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-surface">
    <header class="sticky top-0 z-10 flex min-h-16 items-center gap-2 bg-surface/95 px-4 py-2">
      <button
        type="button"
        :aria-label="t('auth.login.back')"
        class="-ml-2 inline-flex size-12 items-center justify-center rounded-full text-on-surface hover:bg-surface-variant focus-visible:outline-2 focus-visible:outline-primary"
        @click="router.back()"
      >
        <svg viewBox="0 0 24 24" class="size-6" fill="none" aria-hidden="true">
          <path
            d="M19 12H5m0 0 7 7m-7-7 7-7"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </svg>
      </button>
      <h1 class="text-xl font-semibold">{{ t('auth.login.title') }}</h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 pb-6 pt-6">
      <form class="flex flex-col gap-6" novalidate @submit.prevent="submitLogin">
        <div class="flex flex-col gap-1">
          <label for="national-number" class="text-xs font-semibold text-on-surface-variant">
            {{ t('auth.login.phone') }}
          </label>
          <div
            class="flex min-h-14 items-center overflow-hidden rounded-2xl border border-outline bg-surface-container focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          >
            <span class="shrink-0 px-4 text-sm font-semibold tabular-nums">
              +237
            </span>
            <span class="h-6 w-px shrink-0 bg-outline" aria-hidden="true"></span>
            <input
              id="national-number"
              v-model="nationalNumber"
              name="phone"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              maxlength="11"
              :placeholder="t('auth.login.phonePlaceholder')"
              :aria-invalid="Boolean(phoneError)"
              :aria-describedby="phoneError ? 'phone-error' : undefined"
              class="min-w-0 flex-1 border-0 bg-transparent px-3 py-4 text-sm tabular-nums placeholder:text-on-surface-variant focus:ring-0"
            />
          </div>
          <p v-if="phoneError" id="phone-error" class="text-sm text-error" role="alert">
            {{ phoneError }}
          </p>
        </div>

        <div class="flex flex-col gap-1">
          <label for="password" class="text-xs font-semibold text-on-surface-variant">
            {{ t('auth.login.password') }}
          </label>
          <div
            class="flex min-h-14 items-center overflow-hidden rounded-2xl border border-outline bg-surface-container focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
          >
            <input
              id="password"
              v-model="password"
              name="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              :aria-invalid="Boolean(passwordError)"
              :aria-describedby="passwordError ? 'password-error' : undefined"
              class="min-w-0 flex-1 border-0 bg-transparent py-4 pl-4 pr-1 text-base focus:ring-0"
            />
            <button
              type="button"
              :aria-label="t(showPassword ? 'auth.login.hidePassword' : 'auth.login.showPassword')"
              :aria-pressed="showPassword"
              class="mr-1 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
              @click="showPassword = !showPassword"
            >
              <svg
                v-if="showPassword"
                viewBox="0 0 24 24"
                class="size-5"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c5.5 0 9 7 9 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.9 7.7 3 12 3 12s3.5 7 9 7c1.1 0 2.1-.3 3-.7"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.8"
                />
              </svg>
              <svg v-else viewBox="0 0 24 24" class="size-5" fill="none" aria-hidden="true">
                <path
                  d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z"
                  stroke="currentColor"
                  stroke-width="1.8"
                />
                <circle cx="12" cy="12" r="2.5" stroke="currentColor" stroke-width="1.8" />
              </svg>
            </button>
          </div>
          <p v-if="passwordError" id="password-error" class="text-sm text-error" role="alert">
            {{ passwordError }}
          </p>
          <div class="flex justify-end">
            <button
              type="button"
              disabled
              class="-mr-2 inline-flex min-h-12 cursor-not-allowed items-center rounded-full px-2 text-xs font-semibold text-primary opacity-60"
            >
              {{ t('auth.login.forgotPassword') }}
            </button>
          </div>
        </div>

        <p v-if="errorMessage" class="text-sm text-error" role="alert">
          {{ errorMessage }}
        </p>
        <p v-if="feedback" class="text-sm font-medium text-primary" role="status">
          {{ feedback }}
        </p>

        <button
          type="submit"
          :disabled="isSubmitting"
          class="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70"
        >
          {{ isSubmitting ? t('auth.login.submitting') : t('auth.login.submit') }}
        </button>
      </form>

      <footer class="flex items-center justify-center">
        <button
          type="button"
          disabled
          class="inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-full border border-outline px-6 text-sm font-semibold text-primary opacity-60"
        >
          {{ t('auth.login.createAccount') }}
        </button>
      </footer>
    </main>
  </div>
</template>
