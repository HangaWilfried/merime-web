<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  FileUp,
  Package,
  Pill,
  ShieldCheck,
  Users,
} from '@lucide/vue'
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { getPharmacyWorkspace, PharmacyError } from '../services/pharmacy-api'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const pharmacyId = computed(() =>
  typeof route.params.pharmacyId === 'string' ? route.params.pharmacyId : '',
)

const comingSoonMessage = ref<string | null>(null)

const workspaceQuery = useQuery({
  queryKey: computed(() => ['pharmacy-workspace', pharmacyId.value]),
  queryFn: () => getPharmacyWorkspace(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

watchEffect(() => {
  const err = workspaceQuery.error.value
  if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
    setPostAuthRedirect(route.fullPath)
    void router.replace({ name: 'login' })
  }
})

const workspace = computed(() => workspaceQuery.data.value)

const errorMessage = computed(() => {
  const err = workspaceQuery.error.value
  if (!err) return null
  if (err instanceof PharmacyError && (err.reason === 'forbidden' || err.reason === 'not-found')) {
    return t('pharmacy.workspace.forbiddenError')
  }
  return t('pharmacy.workspace.unavailableError')
})

function notifyComingSoon() {
  comingSoonMessage.value = t('pharmacy.workspace.comingSoon')
}
</script>

<template>
  <div class="min-h-screen w-full max-w-[390px] lg:max-w-3xl mx-auto bg-surface text-foreground flex flex-col">
    <!-- Top App Bar sticky opaque -->
    <header
      class="sticky top-0 z-20 bg-surface px-4 py-3 border-b border-outline flex items-center justify-between gap-2"
    >
      <div class="flex items-center gap-2 min-w-0">
        <RouterLink
          :to="{ name: 'profile' }"
          :aria-label="t('pharmacy.workspace.backToProfile')"
          class="inline-flex items-center justify-center min-h-12 min-w-12 -ml-2 rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary shrink-0"
        >
          <ArrowLeft class="size-6" aria-hidden="true" />
        </RouterLink>
        <div class="flex flex-col min-w-0">
          <h1 class="text-base font-semibold text-foreground truncate">
            {{ workspace?.pharmacy.name ?? t('pharmacy.workspace.pageTitle') }}
          </h1>
          <span v-if="workspace" class="text-xs text-muted-foreground truncate">
            {{ workspace.pharmacy.neighborhood }}, {{ workspace.pharmacy.city }}
          </span>
        </div>
      </div>

      <Badge
        v-if="workspace"
        :variant="workspace.isOpenNow ? 'success' : 'secondary'"
        class="shrink-0"
      >
        {{
          workspace.isOpenNow
            ? t('pharmacy.workspace.openStatus')
            : t('pharmacy.workspace.closedStatus')
        }}
      </Badge>
    </header>

    <main class="flex-1 px-4 py-4 flex flex-col gap-4">
      <div
        v-if="workspaceQuery.isPending.value"
        class="py-12 text-center text-sm text-muted-foreground"
        role="status"
      >
        {{ t('pharmacy.workspace.loading') }}
      </div>

      <Card v-else-if="errorMessage" class="p-4 flex flex-col gap-3 items-start">
        <p class="text-sm text-error" role="alert">
          {{ errorMessage }}
        </p>
        <div class="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="rounded-full"
            @click="workspaceQuery.refetch()"
          >
            {{ t('pharmacy.workspace.retry') }}
          </Button>
          <RouterLink
            :to="{ name: 'profile' }"
            class="inline-flex items-center justify-center min-h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold"
          >
            {{ t('pharmacy.workspace.backToProfile') }}
          </RouterLink>
        </div>
      </Card>

      <template v-else-if="workspace">
        <!-- Résumé KPI (2 colonnes) -->
        <section :aria-label="t('pharmacy.workspace.kpiAriaLabel')" class="grid grid-cols-2 gap-3">
          <div class="p-4 rounded-2xl bg-card border border-outline flex flex-col gap-1">
            <span class="text-xs font-semibold text-muted-foreground">
              {{ t('pharmacy.workspace.pendingConfirmationsLabel') }}
            </span>
            <span class="text-2xl font-bold text-primary tabular-nums">
              {{ workspace.kpis.pendingConfirmationsCount }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{ t('pharmacy.workspace.pendingConfirmationsUnit') }}
            </span>
          </div>

          <div class="p-4 rounded-2xl bg-card border border-outline flex flex-col gap-1">
            <span class="text-xs font-semibold text-muted-foreground">
              {{ t('pharmacy.workspace.readyPickupsLabel') }}
            </span>
            <span class="text-2xl font-bold text-success tabular-nums">
              {{ workspace.kpis.readyPickupsCount }}
            </span>
            <span class="text-xs text-muted-foreground">
              {{ t('pharmacy.workspace.readyPickupsUnit') }}
            </span>
          </div>
        </section>

        <!-- File des réservations à traiter -->
        <section :aria-label="t('pharmacy.workspace.reservationsTitle')" class="flex flex-col gap-2">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold text-foreground">
              {{ t('pharmacy.workspace.reservationsTitle') }}
            </h2>
            <RouterLink
              :to="pharmacyId ? { name: 'pharmacy-reservations', params: { pharmacyId } } : { name: 'profile' }"
              class="inline-flex min-h-12 items-center gap-1 text-xs font-semibold text-primary hover:opacity-80"
            >
              <span>{{ t('pharmacy.workspace.seeAll') }}</span>
              <ChevronRight class="size-[18px]" aria-hidden="true" />
            </RouterLink>
          </div>

          <div
            v-if="workspace.pendingReservations.length === 0"
            class="p-4 rounded-2xl bg-card border border-outline text-sm text-muted-foreground"
          >
            {{ t('pharmacy.workspace.emptyReservations') }}
          </div>

          <template v-else>
            <article
              v-for="item in workspace.pendingReservations"
              :key="item.id"
              class="p-4 rounded-2xl bg-card border border-outline flex flex-col gap-3"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1 min-w-0">
                  <span class="text-sm font-semibold text-foreground truncate">
                    {{ item.medicineLabel }}
                  </span>
                  <span class="text-xs text-muted-foreground truncate tabular-nums">
                    {{ item.patientName }}
                    <template v-if="item.pickupCode"> · {{ item.pickupCode }}</template>
                  </span>
                </div>
                <Badge
                  :variant="item.status === 'READY_FOR_PICKUP' ? 'success' : 'warning'"
                  class="shrink-0"
                >
                  {{
                    item.status === 'READY_FOR_PICKUP'
                      ? t('pharmacy.workspace.readyBadge')
                      : t('pharmacy.workspace.pendingBadge')
                  }}
                </Badge>
              </div>
            </article>
          </template>
        </section>

        <p
          v-if="comingSoonMessage"
          role="status"
          class="rounded-xl bg-primary-container px-4 py-2.5 text-xs font-medium text-on-primary-container"
        >
          {{ comingSoonMessage }}
        </p>

        <!-- Gestion de l'officine -->
        <section
          :aria-label="t('pharmacy.workspace.managementAriaLabel')"
          class="rounded-2xl bg-card border border-outline divide-y divide-outline overflow-hidden"
        >
          <RouterLink
            :to="pharmacyId ? { name: 'pharmacy-catalog', params: { pharmacyId } } : { name: 'profile' }"
            class="flex w-full min-h-14 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary"
          >
            <span class="flex items-center gap-3 min-w-0">
              <Pill class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.catalogTitle') }}
              </span>
            </span>
            <span class="flex items-center gap-1 shrink-0">
              <span class="text-sm text-muted-foreground tabular-nums">
                {{ workspace.modules.productsCount }}
              </span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <RouterLink
            :to="pharmacyId ? { name: 'pharmacy-stock', params: { pharmacyId } } : { name: 'profile' }"
            class="flex w-full min-h-14 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary"
          >
            <span class="flex items-center gap-3 min-w-0">
              <Package class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.stockTitle') }}
              </span>
            </span>
            <span class="flex items-center gap-1 shrink-0">
              <Badge
                v-if="workspace.modules.lowStockAlertsCount > 0"
                variant="warning"
                class="tabular-nums"
              >
                {{ t('pharmacy.workspace.stockAlerts', { count: workspace.modules.lowStockAlertsCount }) }}
              </Badge>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <Button
            type="button"
            variant="ghost"
            class="w-full h-auto min-h-14 rounded-none px-4 py-3 justify-between gap-3 text-left font-normal hover:bg-secondary"
            @click="notifyComingSoon"
          >
            <span class="flex items-center gap-3 min-w-0">
              <FileUp class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.importTitle') }}
              </span>
            </span>
            <ChevronRight class="size-[18px] text-muted-foreground shrink-0" aria-hidden="true" />
          </Button>

          <RouterLink
            :to="{ name: 'pharmacy-schedules', params: { pharmacyId } }"
            class="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex items-center gap-3 min-w-0">
              <Clock class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.schedulesTitle') }}
              </span>
            </span>
            <span class="flex items-center gap-1 shrink-0">
              <span
                v-if="workspace.todayScheduleLabel"
                class="text-sm text-muted-foreground tabular-nums"
              >
                {{ workspace.todayScheduleLabel }}
              </span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <RouterLink
            :to="{ name: 'pharmacy-team', params: { pharmacyId } }"
            class="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex items-center gap-3 min-w-0">
              <Users class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.teamTitle') }}
              </span>
            </span>
            <span class="flex items-center gap-1 shrink-0">
              <span class="text-sm text-muted-foreground tabular-nums">
                {{ workspace.modules.membersCount }}
              </span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <RouterLink
            :to="{ name: 'pharmacy-dossier', params: { pharmacyId } }"
            class="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span class="flex items-center gap-3 min-w-0">
              <ShieldCheck class="size-5 text-primary shrink-0" aria-hidden="true" />
              <span class="text-base text-foreground truncate">
                {{ t('pharmacy.workspace.dossierTitle') }}
              </span>
            </span>
            <ChevronRight class="size-[18px] text-muted-foreground shrink-0" aria-hidden="true" />
          </RouterLink>
        </section>
      </template>
    </main>
  </div>
</template>
