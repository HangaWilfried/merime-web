<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { getSession, SessionError } from '../services/auth-api'

const { t } = useI18n()
const router = useRouter()

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const isLoading = computed(() => sessionQuery.isPending.value)
const isAdmin = computed(() => user.value?.platformRole === 'ADMIN')
const errorMessage = computed(() =>
  sessionQuery.error.value ? t('auth.session.unavailable') : '',
)

watch(
  () => sessionQuery.error.value,
  (error) => {
    if (error instanceof SessionError && error.reason === 'unauthenticated') {
      void router.replace({ name: 'login' })
    }
  },
)

async function retrySession(): Promise<void> {
  await sessionQuery.refetch()
}
</script>

<template>
  <main
    class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center"
    aria-live="polite"
  >
    <p v-if="isLoading" class="text-sm text-on-surface-variant">
      {{ t('auth.session.loading') }}
    </p>

    <template v-else-if="user">
      <h1 class="text-xl font-semibold text-on-surface">
        {{ isAdmin ? t('auth.session.adminWorkspace') : t('auth.session.userWorkspace') }}
      </h1>
      <p class="text-sm text-on-surface-variant">
        {{ t('auth.session.welcome', { name: user.name }) }}
      </p>
      <p class="text-sm text-on-surface-variant">{{ user.phone }}</p>
    </template>

    <div v-else-if="errorMessage" class="flex flex-col items-center gap-4">
      <p class="text-sm text-error" role="alert">{{ errorMessage }}</p>
      <button
        type="button"
        class="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary"
        @click="retrySession"
      >
        {{ t('auth.session.retry') }}
      </button>
    </div>
  </main>
</template>
