<script setup lang="ts">
import { Bookmark, ChevronRight, Clock } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import type { PatientReservationDto } from '@/shared/api/generated/types.gen'
import { AppShell } from '@/shared/layout'
import { Button, Card } from '@/shared/ui'
import { usePatientNavItems } from '../lib/patient-nav'
import { listPatientReservations, PatientError } from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const navItems = usePatientNavItems()

const activeTab = ref<'active' | 'done'>('active')
const nowMs = ref(Date.now())
let timerId: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  timerId = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timerId !== null) {
    clearInterval(timerId)
  }
})

const reservationsQuery = useQuery({
  queryKey: ['patient-reservations'],
  queryFn: listPatientReservations,
  retry: false,
})

const isUnauthenticated = computed(
  () =>
    reservationsQuery.error.value instanceof PatientError &&
    reservationsQuery.error.value.reason === 'unauthenticated',
)

function isActiveStatus(status: PatientReservationDto['status']): boolean {
  return status === 'PENDING' || status === 'READY'
}

const filteredItems = computed(() => {
  const items = reservationsQuery.data.value?.items ?? []
  return items.filter((item) =>
    activeTab.value === 'active' ? isActiveStatus(item.status) : !isActiveStatus(item.status),
  )
})

function formatCountdown(expiresAt: string): string {
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs.value) / 1000))
  const hours = Math.floor(diffSec / 3600)
  const minutes = Math.floor((diffSec % 3600) / 60)
  const seconds = diffSec % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}

function formatShortDate(iso: string): string {
  const dateLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short' }).format(
    new Date(iso),
  )
}

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}

function statusLabel(status: PatientReservationDto['status']): string {
  if (status === 'PENDING') return t('patient.reservations.status.pending')
  if (status === 'READY') return t('patient.reservations.status.ready')
  if (status === 'COMPLETED') return t('patient.reservations.status.completed')
  if (status === 'UNAVAILABLE') return t('patient.reservations.status.unavailable')
  if (status === 'EXPIRED') return t('patient.reservations.status.expired')
  return t('patient.reservations.status.cancelled')
}

function goToLogin() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'login' })
}

function goToRegister() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'register' })
}
</script>

<template>
  <AppShell :nav-items="navItems">
    <div class="mx-auto flex w-full max-w-[390px] flex-1 flex-col lg:max-w-2xl">
      <!-- Header Stitch Mes réservations -->
      <div class="sticky top-0 z-20 -mx-4 bg-background/95 px-4 py-3 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-0">
        <h1 class="text-xl font-semibold text-foreground">
          {{ t('patient.reservations.title') }}
        </h1>
      </div>

      <!-- Loading -->
      <div v-if="reservationsQuery.isPending.value" class="flex flex-col gap-3 pt-2">
        <div
          v-for="idx in 2"
          :key="idx"
          role="progressbar"
          aria-busy="true"
          class="animate-pulse rounded-2xl border border-border bg-card p-4 space-y-2.5"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="h-5 w-1/2 rounded-full bg-secondary" />
            <div class="h-6 w-20 rounded-full bg-secondary" />
          </div>
          <div class="h-4 w-2/3 rounded-full bg-secondary" />
          <div class="flex items-center justify-between pt-1">
            <div class="h-4 w-20 rounded-full bg-secondary" />
            <div class="h-4 w-28 rounded-full bg-secondary" />
          </div>
        </div>
      </div>

      <!-- État Non connecté (Stitch Mes réservations — Non connecté) -->
      <div v-else-if="isUnauthenticated" class="flex flex-1 flex-col justify-center py-6">
        <section
          :aria-label="t('patient.reservations.loginRequiredTitle')"
          class="flex flex-col items-center gap-5 rounded-2xl border border-border bg-card p-6 text-center"
        >
          <span class="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Bookmark class="size-6" aria-hidden="true" />
          </span>

          <h2 class="text-base font-semibold text-foreground">
            {{ t('patient.reservations.loginRequiredTitle') }}
          </h2>

          <div class="flex w-full flex-col gap-2">
            <Button
              type="button"
              class="min-h-12 w-full rounded-full text-sm font-semibold"
              @click="goToLogin"
            >
              {{ t('patient.reservations.loginButton') }}
            </Button>
            <Button
              type="button"
              variant="secondary"
              class="min-h-12 w-full rounded-full text-sm font-semibold text-primary hover:bg-primary-container"
              @click="goToRegister"
            >
              {{ t('patient.reservations.registerButton') }}
            </Button>
          </div>
        </section>
      </div>

      <!-- Error -->
      <Card
        v-else-if="reservationsQuery.isError.value"
        class="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <p class="text-sm text-destructive">{{ t('patient.reservations.unavailableError') }}</p>
        <Button type="button" variant="outline" class="min-h-12 rounded-full px-6" @click="reservationsQuery.refetch()">
          {{ t('patient.reservations.retry') }}
        </Button>
      </Card>

      <!-- Connecté : Filtres En cours | Terminées + cartes compactes -->
      <div v-else class="flex flex-col gap-5 pt-1">
        <div
          class="flex items-center gap-2"
          role="tablist"
          :aria-label="t('patient.reservations.filterLabel')"
        >
          <Button
            type="button"
            role="tab"
            variant="outline"
            :aria-selected="activeTab === 'active'"
            :class="[
              'min-h-12 rounded-full px-4 text-xs font-semibold',
              activeTab === 'active'
                ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border-border bg-card text-foreground hover:bg-secondary',
            ]"
            @click="activeTab = 'active'"
          >
            {{ t('patient.reservations.tabActive') }}
          </Button>
          <Button
            type="button"
            role="tab"
            variant="outline"
            :aria-selected="activeTab === 'done'"
            :class="[
              'min-h-12 rounded-full px-4 text-xs font-semibold',
              activeTab === 'done'
                ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                : 'border-border bg-card text-foreground hover:bg-secondary',
            ]"
            @click="activeTab = 'done'"
          >
            {{ t('patient.reservations.tabDone') }}
          </Button>
        </div>

        <!-- Empty tab state -->
        <Card
          v-if="filteredItems.length === 0"
          class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
        >
          <span class="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Bookmark class="size-6" aria-hidden="true" />
          </span>
          <p class="text-base font-semibold text-foreground">{{ t('patient.reservations.emptyTitle') }}</p>
          <p class="text-xs text-muted-foreground">
            {{
              activeTab === 'active'
                ? t('patient.reservations.emptyActiveDescription')
                : t('patient.reservations.emptyDoneDescription')
            }}
          </p>
          <RouterLink
            v-if="activeTab === 'active'"
            :to="{ name: 'patient-home' }"
            class="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
          >
            {{ t('patient.reservations.exploreButton') }}
          </RouterLink>
        </Card>

        <!-- Liste des cartes compactes (max 3 lignes, Stitch) -->
        <section v-else :aria-label="t('patient.reservations.title')" class="flex flex-col gap-3">
          <RouterLink
            v-for="item in filteredItems"
            :key="item.id"
            :to="{ name: 'patient-pickup-code', params: { reservationId: item.id } }"
            class="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary active:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div class="flex items-center justify-between gap-2">
              <h2 class="truncate text-base font-semibold text-foreground">
                {{ item.pharmacyName }}
              </h2>

              <span
                v-if="isActiveStatus(item.status)"
                class="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 text-xs font-semibold text-on-success-container tabular-nums"
              >
                <Clock class="size-3.5" aria-hidden="true" />
                <span>{{ formatCountdown(item.expiresAt) }}</span>
              </span>
              <span
                v-else
                class="inline-flex shrink-0 items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
              >
                {{ statusLabel(item.status) }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-2">
              <p class="truncate text-sm text-muted-foreground tabular-nums">
                {{ item.medicineName }} · ×{{ item.quantity }}
              </p>
              <span
                v-if="item.requiresPrescription && isActiveStatus(item.status)"
                class="inline-flex shrink-0 items-center rounded-full bg-warning-container px-2 py-0.5 text-xs font-semibold text-on-warning-container"
              >
                {{ t('patient.home.prescriptionBadge') }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-2 pt-1">
              <span
                :class="[
                  'text-xs font-medium tabular-nums',
                  isActiveStatus(item.status) ? 'text-foreground' : 'text-muted-foreground',
                ]"
              >
                <template v-if="!isActiveStatus(item.status)">
                  {{ formatShortDate(item.createdAt) }} ·
                </template>
                {{ formatPrice(item.totalPriceFcfa) }}
              </span>
              <span
                :class="[
                  'inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold tabular-nums',
                  isActiveStatus(item.status) ? 'text-primary' : 'text-muted-foreground',
                ]"
              >
                <span>{{ t('patient.reservations.codePrefix', { code: item.pickupCode }) }}</span>
                <ChevronRight class="size-4" aria-hidden="true" />
              </span>
            </div>
          </RouterLink>
        </section>
      </div>
    </div>
  </AppShell>
</template>
