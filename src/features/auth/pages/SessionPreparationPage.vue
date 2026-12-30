<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { CheckCircle2, Circle, CloudOff, Loader2, ShieldCheck } from '@lucide/vue'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { cn } from '@/shared/lib/utils'
import { Button, buttonVariants, Card } from '@/shared/ui'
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
const errorMessage = computed(() => (sessionQuery.error.value ? t('auth.session.unavailable') : ''))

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
  <div class="flex min-h-screen w-full flex-col bg-background">
    <main
      class="mx-auto flex w-full max-w-[390px] flex-1 flex-col items-center justify-center px-4 py-8 lg:max-w-md"
      aria-live="polite"
    >
      <!-- État nominal : préparation de la session -->
      <section
        v-if="isLoading"
        :aria-label="t('auth.session.loadingTitle')"
        class="flex w-full flex-col items-center gap-6 text-center"
      >
        <div class="flex flex-col items-center gap-4">
          <div
            class="inline-flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm"
            aria-hidden="true"
          >
            <ShieldCheck class="size-8" />
          </div>

          <div class="flex max-w-prose flex-col items-center gap-1">
            <h1 class="text-xl font-semibold tracking-tight text-foreground">
              {{ t('auth.session.loadingTitle') }}
            </h1>
            <p class="text-sm text-muted-foreground">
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
          <div class="h-full w-2/3 animate-pulse rounded-full bg-primary" />
        </div>

        <Card class="w-full p-4 text-left">
          <ul :aria-label="t('auth.session.stepsLabel')" class="flex flex-col gap-3">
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
        </Card>
      </section>

      <!-- Session prête -->
      <Card
        v-else-if="user"
        class="flex w-full flex-col items-center gap-4 p-6 text-center shadow-xs"
      >
        <div
          class="inline-flex size-12 items-center justify-center rounded-full bg-success-container text-on-success-container"
          aria-hidden="true"
        >
          <CheckCircle2 class="size-6" />
        </div>
        <div class="flex flex-col gap-1">
          <h1 class="text-xl font-semibold text-foreground">
            {{ isAdmin ? t('auth.session.adminWorkspace') : t('auth.session.userWorkspace') }}
          </h1>
          <p class="text-sm text-muted-foreground">
            {{ t('auth.session.welcome', { name: user.name }) }}
          </p>
          <p class="text-sm tabular-nums text-muted-foreground">{{ user.phone }}</p>
        </div>
        <RouterLink
          :to="{ name: 'profile' }"
          :class="cn(buttonVariants({ size: 'lg' }), 'w-full rounded-full')"
        >
          {{ t('auth.session.openProfile') }}
        </RouterLink>
      </Card>

      <!-- État d'erreur -->
      <Card
        v-else-if="errorMessage"
        :aria-label="t('auth.session.errorTitle')"
        class="flex w-full flex-col items-center gap-4 p-6 text-center"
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
          <p class="text-xs text-muted-foreground" role="alert">{{ errorMessage }}</p>
        </div>
        <Button type="button" size="lg" class="w-full rounded-full" @click="retrySession">
          {{ t('auth.session.retry') }}
        </Button>
      </Card>
    </main>
  </div>
</template>
