<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { CheckCircle2, Circle, CloudOff, Loader2 } from '@lucide/vue'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Button } from '@/shared/ui'
import { resolvePostAuthTarget } from '../lib/post-auth-redirect'
import { getSession, SessionError } from '../services/auth-api'

const { t } = useI18n()
const router = useRouter()

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const errorMessage = computed(() => (sessionQuery.error.value ? t('auth.session.unavailable') : ''))
const showLoading = computed(() => !errorMessage.value)

watch(
  () => sessionQuery.data.value,
  (currentUser) => {
    if (currentUser) {
      void router.replace(resolvePostAuthTarget(currentUser))
    }
  },
  { immediate: true },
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
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background">
    <main
      class="flex flex-1 flex-col items-center justify-center px-4 py-8"
      aria-live="polite"
    >
      <!-- État nominal : préparation de la session (fidèle au design Stitch) -->
      <section
        v-if="showLoading"
        :aria-label="t('auth.session.loadingTitle')"
        class="flex w-full flex-col items-center gap-6 text-center"
      >
        <div class="flex flex-col items-center gap-4">
          <span class="inline-flex items-baseline text-primary select-none" :aria-label="t('auth.session.brand')">
            <svg class="h-10 w-12 shrink-0 translate-y-0.5" viewBox="0 0 52 44" fill="none" aria-hidden="true">
              <path
                d="M 6 38 C 6 15, 10 6, 16 6 C 21.5 6, 24.5 18, 26 32 C 27.5 18, 30.5 6, 36 6 C 42 6, 46 15, 46 38"
                stroke="currentColor"
                stroke-width="7.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span
              class="-ml-px text-[54px] leading-[54px] font-bold tracking-[-0.02em]"
              style="font-family: 'Fredoka', sans-serif"
            >
              erime
            </span>
          </span>

          <div class="flex max-w-prose flex-col items-center gap-1">
            <h1 class="text-xl font-semibold tracking-tight text-foreground text-balance">
              {{ t('auth.session.loadingTitle') }}
            </h1>
            <p class="text-sm text-muted-foreground text-pretty">
              {{ t('auth.session.loadingSubtitle') }}
            </p>
          </div>
        </div>

        <div
          role="progressbar"
          :aria-label="t('auth.session.loadingProgressLabel')"
          aria-busy="true"
          class="h-1 w-48 overflow-hidden rounded-full bg-surface-variant"
        >
          <div class="animate-m3-progress h-full w-full rounded-full bg-primary" />
        </div>

        <ul
          :aria-label="t('auth.session.stepsLabel')"
          class="flex w-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-left"
        >
          <li class="flex items-center gap-3">
            <CheckCircle2 class="size-5 shrink-0 text-success" aria-hidden="true" />
            <span class="text-sm text-foreground">
              {{ t('auth.session.stepAccountVerified') }}
            </span>
          </li>
          <li class="flex items-center gap-3">
            <Loader2 class="size-5 shrink-0 animate-spin text-primary" aria-hidden="true" />
            <span class="text-sm text-foreground">
              {{ t('auth.session.stepLoadingReservations') }}
            </span>
          </li>
          <li class="flex items-center gap-3">
            <Circle class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="text-sm text-muted-foreground">
              {{ t('auth.session.stepSyncPreferences') }}
            </span>
          </li>
        </ul>
      </section>

      <!-- État d'erreur (échec d'initialisation de session) -->
      <section
        v-else
        :aria-label="t('auth.session.errorTitle')"
        class="flex w-full flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center"
      >
        <span
          class="inline-flex size-12 items-center justify-center rounded-full bg-error-container text-on-error-container"
          aria-hidden="true"
        >
          <CloudOff class="size-6" />
        </span>
        <div class="flex flex-col gap-1">
          <h2 class="text-base font-semibold text-foreground">
            {{ t('auth.session.errorTitle') }}
          </h2>
          <p class="text-sm text-muted-foreground text-pretty" role="alert">
            {{ errorMessage }}
          </p>
        </div>
        <Button type="button" size="lg" class="min-h-[48px] w-full rounded-full" @click="retrySession">
          {{ t('auth.session.retry') }}
        </Button>
      </section>
    </main>
  </div>
</template>
