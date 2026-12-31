<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { ArrowLeft, CheckCircle2, ChevronRight } from '@lucide/vue'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import { AppShell } from '@/shared/layout'
import { Badge, Button } from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'
import {
  AdminError,
  adminPendingPharmaciesQueryKey,
  listPendingPharmacies,
} from '../services/admin-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const navItems = useAdminNavItems()

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const pendingQuery = useQuery({
  queryKey: adminPendingPharmaciesQueryKey,
  queryFn: listPendingPharmacies,
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const pendingData = computed(() => pendingQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const loadError = computed(() => (pendingQuery.error.value ? t('admin.pending.loadFailed') : ''))

function formatCameroonPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '')
  if (digits.startsWith('237') && digits.length === 12) {
    const national = digits.slice(3)
    return `+237 ${national.slice(0, 1)} ${national.slice(1, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`
  }
  return rawPhone
}

function formatRelativeDate(iso: string): string {
  const diffMinutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  const rtf = new Intl.RelativeTimeFormat(locale.value === 'en' ? 'en' : 'fr', {
    numeric: 'auto',
  })
  if (diffMinutes < 60) {
    return rtf.format(-diffMinutes, 'minute')
  }
  const diffHours = Math.round(diffMinutes / 60)
  if (diffHours < 24) {
    return rtf.format(-diffHours, 'hour')
  }
  return rtf.format(-Math.round(diffHours / 24), 'day')
}

watch(
  () => [sessionQuery.error.value, pendingQuery.error.value, user.value] as const,
  ([sessionErr, listErr, currentUser]) => {
    if (
      (sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (listErr instanceof AdminError && listErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    if (
      (listErr instanceof AdminError && listErr.reason === 'forbidden') ||
      (currentUser && currentUser.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

async function retryList(): Promise<void> {
  await pendingQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('admin.pending.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-dashboard' }"
          :aria-label="t('admin.pending.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.pending.title') }}
        </h1>
      </div>
    </template>

    <template #header-actions>
      <Badge
        v-if="pendingData && pendingData.total > 0"
        variant="warning"
        class="whitespace-nowrap tabular-nums"
      >
        {{ t('admin.pending.queueCount', { count: pendingData.total }) }}
      </Badge>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-3 lg:max-w-3xl" aria-live="polite">
      <p v-if="pendingQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.pending.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryList">
          {{ t('admin.pending.retry') }}
        </Button>
      </div>

      <template v-else-if="pendingData">
        <div
          v-if="pendingData.items.length === 0"
          class="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center lg:flex-none lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-xs"
        >
          <span
            class="inline-flex size-12 items-center justify-center rounded-full bg-success-container text-on-success-container"
            aria-hidden="true"
          >
            <CheckCircle2 class="size-6" />
          </span>
          <h2 class="text-sm font-medium text-muted-foreground">
            {{ t('admin.pending.emptyTitle') }}
          </h2>
        </div>

        <RouterLink
          v-for="item in pendingData.items"
          :key="item.id"
          :to="{ name: 'admin-pharmacy-dossier', params: { id: item.id } }"
          class="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <h2 class="truncate text-base font-semibold text-foreground">
              {{ item.name }}
            </h2>
            <p class="truncate text-sm text-muted-foreground tabular-nums">
              {{ item.neighborhood }} · {{ formatCameroonPhone(item.counterPhone) }}
            </p>
            <div class="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant="warning">
                {{ t(`admin.pending.statuses.${item.status}`) }}
              </Badge>
              <span class="text-xs text-muted-foreground tabular-nums">
                {{ formatRelativeDate(item.createdAt) }}
              </span>
            </div>
          </div>
          <ChevronRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </RouterLink>
      </template>
    </div>
  </AppShell>
</template>
