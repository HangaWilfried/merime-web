<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import {
  Bell,
  ChevronRight,
  ClipboardCheck,
  Cross,
  LayoutDashboard,
  Pill,
  Search,
  User,
} from '@lucide/vue'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, SessionError, setPostAuthRedirect } from '@/features/auth'
import { AppShell, type AppNavItem } from '@/shared/layout'
import { cn } from '@/shared/lib/utils'
import { Badge, Button, Card } from '@/shared/ui'
import { AdminError, adminDashboardQueryKey, getAdminDashboard } from '../services/admin-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const sessionQuery = useQuery({
  queryKey: ['auth', 'session'],
  queryFn: getSession,
  retry: false,
})

const dashboardQuery = useQuery({
  queryKey: adminDashboardQueryKey,
  queryFn: getAdminDashboard,
  retry: false,
})

const user = computed(() => sessionQuery.data.value)
const dashboard = computed(() => dashboardQuery.data.value)

const headerUser = computed(() =>
  user.value
    ? {
        name: user.value.name,
        subtitle: user.value.phone,
      }
    : null,
)

const navItems = computed<AppNavItem[]>(() => [
  {
    id: 'admin-home',
    label: t('admin.nav.home'),
    to: { name: 'admin-dashboard' },
    icon: LayoutDashboard,
    activeNames: ['admin-dashboard'],
  },
  {
    id: 'admin-applications',
    label: t('admin.nav.applications'),
    to: { name: 'admin-dashboard' },
    icon: ClipboardCheck,
    activeStyle: 'stroke',
  },
  {
    id: 'admin-pharmacies',
    label: t('admin.nav.pharmacies'),
    to: { name: 'admin-dashboard' },
    icon: Cross,
  },
  {
    id: 'admin-catalog',
    label: t('admin.nav.catalog'),
    to: { name: 'admin-dashboard' },
    icon: Pill,
    activeStyle: 'stroke',
  },
])

const dateRangeLabel = computed(() => {
  const series = dashboard.value?.reservationsByDay ?? []
  if (series.length === 0) {
    return ''
  }
  const first = new Date(`${series[0]!.date}T00:00:00Z`)
  const last = new Date(`${series[series.length - 1]!.date}T00:00:00Z`)
  const formatter = new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  return `${formatter.format(first)} – ${formatter.format(last)}`
})

const dayLetters = computed(() => {
  const series = dashboard.value?.reservationsByDay ?? []
  if (series.length === 0) {
    return ['L', 'M', 'M', 'J', 'V', 'S', 'D']
  }
  const labels = ['D', 'L', 'M', 'M', 'J', 'V', 'S']
  const labelsEn = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  return series.map((item) => {
    const dayIdx = new Date(`${item.date}T00:00:00Z`).getUTCDay()
    return locale.value === 'en' ? labelsEn[dayIdx]! : labels[dayIdx]!
  })
})

const maxDailyCount = computed(() => {
  const series = dashboard.value?.reservationsByDay ?? []
  return Math.max(1, ...series.map((item) => item.count))
})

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

const loadError = computed(() => (dashboardQuery.error.value ? t('admin.dashboard.loadFailed') : ''))

watch(
  () => [sessionQuery.error.value, dashboardQuery.error.value, user.value] as const,
  ([sessionErr, dashErr, currentUser]) => {
    if (
      (sessionErr instanceof SessionError && sessionErr.reason === 'unauthenticated') ||
      (dashErr instanceof AdminError && dashErr.reason === 'unauthenticated')
    ) {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    if (
      (dashErr instanceof AdminError && dashErr.reason === 'forbidden') ||
      (currentUser && currentUser.platformRole !== 'ADMIN')
    ) {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

async function retryDashboard(): Promise<void> {
  await dashboardQuery.refetch()
}
</script>

<template>
  <AppShell :title="t('admin.dashboard.title')" :nav-items="navItems" :user="headerUser">
    <template #header>
      <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
        {{ t('admin.dashboard.title') }}
      </h1>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-5 lg:max-w-none" aria-live="polite">
      <p v-if="dashboardQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('admin.dashboard.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryDashboard">
          {{ t('admin.dashboard.retry') }}
        </Button>
      </div>

      <div
        v-else-if="dashboard"
        class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)] lg:items-start lg:gap-6"
      >
        <!-- KPIs prioritaires -->
        <section
          :aria-label="t('admin.dashboard.kpisLabel')"
          class="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-2 lg:gap-4"
        >
          <Card class="flex flex-col gap-3 rounded-2xl p-4">
            <div class="flex items-center justify-between gap-2">
              <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container"
                aria-hidden="true"
              >
                <ClipboardCheck class="size-5" />
              </span>
              <Badge variant="warning" class="whitespace-nowrap">
                {{ t('admin.dashboard.pendingBadge') }}
              </Badge>
            </div>
            <div class="flex flex-col">
              <span class="text-xl font-semibold text-foreground tabular-nums">
                {{ dashboard.pendingApplicationsCount }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ t('admin.dashboard.pendingLabel') }}
              </span>
            </div>
          </Card>

          <Card class="flex flex-col gap-3 rounded-2xl p-4">
            <div class="flex items-center justify-between gap-2">
              <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary"
                aria-hidden="true"
              >
                <Cross class="size-5" />
              </span>
              <Badge variant="destructive" class="whitespace-nowrap tabular-nums">
                {{
                  t('admin.dashboard.suspendedBadge', {
                    count: dashboard.suspendedPharmaciesCount,
                  })
                }}
              </Badge>
            </div>
            <div class="flex flex-col">
              <span class="text-xl font-semibold text-foreground tabular-nums">
                {{ dashboard.activePharmaciesCount }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ t('admin.dashboard.activeLabel') }}
              </span>
            </div>
          </Card>
        </section>

        <!-- Activité plateforme (7 jours) -->
        <Card class="flex flex-col gap-4 rounded-2xl p-4 lg:col-start-2 lg:row-start-2">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-foreground">
              {{ t('admin.dashboard.activityTitle') }}
            </h2>
            <span class="text-xs font-medium text-muted-foreground tabular-nums">
              {{ dateRangeLabel }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div class="flex flex-col">
              <span class="text-base font-semibold text-foreground tabular-nums">
                {{ dashboard.searches7d }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ t('admin.dashboard.searchesLabel') }}
              </span>
            </div>
            <div class="flex flex-col">
              <span class="text-base font-semibold text-foreground tabular-nums">
                {{ dashboard.reservations7d }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ t('admin.dashboard.reservationsLabel') }}
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-2 border-t border-border pt-3">
            <span class="text-xs font-semibold text-muted-foreground">
              {{ t('admin.dashboard.reservationsPerDay') }}
            </span>
            <div class="grid h-[68px] grid-cols-7 items-end gap-1.5" aria-hidden="true">
              <div
                v-for="(item, idx) in dashboard.reservationsByDay"
                :key="item.date"
                class="flex h-full flex-col items-center justify-end gap-1"
              >
                <div
                  :class="
                    cn(
                      'w-full rounded-t-md',
                      item.count > 0 ? 'bg-primary' : 'bg-primary-container',
                    )
                  "
                  :style="{
                    height: `${Math.max(12, Math.round((item.count / maxDailyCount) * 100))}%`,
                  }"
                />
                <span class="text-[11px] font-semibold text-muted-foreground">
                  {{ dayLetters[idx] }}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <!-- Derniers dossiers soumis -->
        <section
          :aria-label="t('admin.dashboard.recentTitle')"
          class="flex flex-col gap-2 lg:col-start-1 lg:row-start-2"
        >
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-foreground">
              {{ t('admin.dashboard.recentTitle') }}
            </h2>
            <RouterLink
              :to="{ name: 'admin-dashboard' }"
              class="text-xs font-semibold text-primary hover:underline"
            >
              {{ t('admin.dashboard.viewAll') }}
            </RouterLink>
          </div>

          <Card class="divide-y divide-border overflow-hidden rounded-2xl">
            <p
              v-if="dashboard.recentPendingPharmacies.length === 0"
              class="p-4 text-sm text-muted-foreground"
            >
              {{ t('admin.dashboard.emptyPending') }}
            </p>
            <RouterLink
              v-for="item in dashboard.recentPendingPharmacies"
              :key="item.id"
              :to="{ name: 'admin-dashboard' }"
              class="flex items-center justify-between gap-3 p-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <h3 class="truncate text-sm font-semibold text-foreground">
                  {{ item.name }}
                </h3>
                <p class="truncate text-xs text-muted-foreground tabular-nums">
                  {{ item.neighborhood }}, {{ item.city }} · {{ formatRelativeDate(item.createdAt) }}
                </p>
                <Badge variant="warning" class="self-start">
                  {{ t('admin.dashboard.pendingStatus') }}
                </Badge>
              </div>
              <ChevronRight class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </RouterLink>
          </Card>
        </section>

        <!-- Accès rapides -->
        <Card
          role="region"
          :aria-label="t('admin.dashboard.quickAccess')"
          class="divide-y divide-border overflow-hidden rounded-2xl lg:col-start-2 lg:row-start-3"
        >
          <RouterLink
            :to="{ name: 'admin-dashboard' }"
            class="flex min-h-14 items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Search class="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span class="truncate text-base text-foreground">
                {{ t('admin.dashboard.medicineSearch') }}
              </span>
            </span>
            <ChevronRight class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
          </RouterLink>

          <RouterLink
            :to="{ name: 'admin-dashboard' }"
            class="flex min-h-14 items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Bell class="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span class="truncate text-base text-foreground">
                {{ t('admin.dashboard.notifications') }}
              </span>
            </span>
            <span class="flex shrink-0 items-center gap-1.5">
              <Badge variant="secondary" class="bg-primary-container text-on-primary-container tabular-nums">
                {{
                  t('admin.dashboard.unreadNotifications', {
                    count: dashboard.unreadNotificationsCount,
                  })
                }}
              </Badge>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <RouterLink
            :to="{ name: 'profile' }"
            class="flex min-h-14 items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex min-w-0 items-center gap-3">
              <User class="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span class="truncate text-base text-foreground">
                {{ t('admin.dashboard.profile') }}
              </span>
            </span>
            <span class="flex shrink-0 items-center gap-1.5">
              <span v-if="user" class="text-sm text-muted-foreground">{{ user.name }}</span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>
        </Card>
      </div>
    </div>
  </AppShell>
</template>
