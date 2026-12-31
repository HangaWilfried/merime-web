<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Globe,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Settings,
} from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { clearPostAuthRedirect, logout, setPostAuthRedirect } from '@/features/auth'
import { AppShell } from '@/shared/layout'
import { useLocale } from '@/shared/composables/useLocale'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Badge,
  Button,
  buttonVariants,
  Card,
} from '@/shared/ui'
import { formatCameroonPhone } from '../lib/phone-format'
import { useProfileNavItems } from '../lib/profile-nav'
import { getMyProfile, myProfileQueryKey, ProfileError } from '../services/profile-api'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { toggleLocale } = useLocale()

const profileQuery = useQuery({
  queryKey: myProfileQueryKey,
  queryFn: getMyProfile,
  retry: false,
})

const logoutMutation = useMutation({
  mutationFn: logout,
  onSuccess: async () => {
    clearPostAuthRedirect()
    queryClient.clear()
    await router.replace({ name: 'login' })
  },
})

const profile = computed(() => profileQuery.data.value)
const selectedPharmacyId = ref<string | null>(null)
const activePharmacy = computed(() => {
  const list = profile.value?.pharmacies ?? []
  if (list.length === 0) {
    return null
  }
  return list.find((item) => item.id === selectedPharmacyId.value) ?? list[0]
})

function pharmacyTargetRoute(pharmacy: { id: string; status: string }) {
  if (pharmacy.status === 'ACTIVE') {
    return { name: 'pharmacy-workspace', params: { pharmacyId: pharmacy.id } }
  }
  return { name: 'pharmacy-dossier', params: { pharmacyId: pharmacy.id } }
}

function pharmacyStatusVariant(status: string): 'success' | 'warning' | 'destructive' {
  if (status === 'ACTIVE') {
    return 'success'
  }
  if (status === 'PENDING_VERIFICATION') {
    return 'warning'
  }
  return 'destructive'
}

const isAdmin = computed(() => profile.value?.platformRole === 'ADMIN')
const headerUser = computed(() =>
  profile.value
    ? {
        name: profile.value.name,
        subtitle: formatCameroonPhone(profile.value.phone),
      }
    : null,
)

const navItems = useProfileNavItems()

const locationText = computed(() => {
  const city = profile.value?.city
  const neighborhood = profile.value?.neighborhood

  if (city && neighborhood) {
    return `${city} · ${neighborhood}`
  }
  return city || neighborhood || t('profile.locationMissing')
})

const sessionLocationText = computed(() => {
  const city = profile.value?.city
  return city
    ? t('profile.sessionCard.connectedWithCity', { city })
    : t('profile.sessionCard.connected')
})

const initials = computed(
  () =>
    profile.value?.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase())
      .join('') ?? '',
)

const loadError = computed(() => (profileQuery.error.value ? t('profile.loadFailed') : ''))
const logoutError = computed(() => (logoutMutation.error.value ? t('profile.logoutFailed') : ''))

watch(
  () => profileQuery.error.value,
  (error) => {
    if (error instanceof ProfileError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
    }
  },
)

async function retryProfile(): Promise<void> {
  await profileQuery.refetch()
}

function signOut(): void {
  logoutMutation.mutate()
}
</script>

<template>
  <AppShell :title="t('profile.title')" :nav-items="navItems" :user="headerUser">
    <template v-if="isAdmin" #header>
      <RouterLink
        :to="{ name: 'session-preparation' }"
        :aria-label="t('profile.back')"
        class="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ArrowLeft class="size-5" aria-hidden="true" />
      </RouterLink>
      <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
        {{ t('profile.title') }}
      </h1>
    </template>

    <div class="mx-auto flex w-full max-w-[390px] flex-col gap-6 lg:max-w-none" aria-live="polite">
      <p v-if="profileQuery.isPending.value" class="py-8 text-center text-sm text-muted-foreground">
        {{ t('profile.loading') }}
      </p>

      <div v-else-if="loadError" class="flex flex-col items-center gap-4 py-8 text-center">
        <p class="text-sm text-error" role="alert">{{ loadError }}</p>
        <Button type="button" size="lg" class="rounded-full" @click="retryProfile">
          {{ t('profile.retry') }}
        </Button>
      </div>

      <div
        v-else-if="profile"
        class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)] lg:items-start lg:gap-6"
      >
        <!-- 1. En-tête identité (mobile #1, desktop gauche #1) -->
        <Card
          role="region"
          :aria-label="isAdmin ? t('profile.adminIdentity') : t('profile.identity')"
          class="flex items-center justify-between gap-3 p-4 lg:col-start-1 lg:row-start-1 lg:p-5"
        >
          <div class="flex min-w-0 items-center gap-3 lg:gap-4">
            <img
              v-if="profile.avatarUrl"
              :src="profile.avatarUrl"
              :alt="profile.name"
              class="size-12 shrink-0 rounded-full object-cover"
            />
            <div
              v-else
              class="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-base font-semibold text-on-primary-container"
              aria-hidden="true"
            >
              {{ initials }}
            </div>
            <div class="flex min-w-0 flex-col gap-0.5 lg:gap-1">
              <h2 class="truncate text-base font-semibold text-foreground">{{ profile.name }}</h2>
              <p class="inline-flex max-w-full items-center gap-1 text-sm text-muted-foreground lg:gap-2">
                <Phone class="size-[15px] shrink-0" aria-hidden="true" />
                <span class="truncate tabular-nums">{{
                  formatCameroonPhone(profile.phone)
                }}</span>
              </p>
              <p class="inline-flex max-w-full items-center gap-1 text-xs text-muted-foreground lg:gap-2">
                <Mail v-if="isAdmin" class="size-[15px] shrink-0" aria-hidden="true" />
                <MapPin v-else class="size-[15px] shrink-0" aria-hidden="true" />
                <span class="truncate">{{
                  isAdmin ? profile.email || t('profile.emptyValue') : locationText
                }}</span>
              </p>
            </div>
          </div>
          <RouterLink
            :to="{ name: 'profile-edit' }"
            :class="
              cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-12 shrink-0 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-container lg:px-4',
              )
            "
          >
            {{ t('profile.edit') }}
          </RouterLink>
        </Card>

        <!-- 2. Carte Session en cours (mobile #2, desktop droite #1, masquée pour un admin) -->
        <Card
          v-if="profile.platformRole !== 'ADMIN'"
          role="region"
          :aria-label="t('profile.sessionCard.title')"
          class="flex flex-col gap-2 p-4 lg:col-start-2 lg:row-start-1 lg:gap-3 lg:p-5"
        >
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-foreground">
              {{ t('profile.sessionCard.title') }}
            </h2>
            <Badge variant="success" class="shrink-0 tabular-nums">
              <Clock class="size-3.5" aria-hidden="true" />
              {{ t('profile.sessionCard.activePass') }}
            </Badge>
          </div>
          <p class="text-sm text-muted-foreground">
            {{ sessionLocationText }}
          </p>
          <RouterLink
            :to="{ name: 'session-preparation' }"
            class="mt-1 inline-flex min-h-12 items-center justify-between border-t border-border pt-2 text-xs font-semibold text-primary hover:opacity-80 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span>{{ t('profile.sessionCard.accessHistory') }}</span>
            <ChevronRight class="size-[18px]" aria-hidden="true" />
          </RouterLink>
        </Card>

        <!-- 3. Liste préférences compacte (mobile #3, desktop gauche #2) -->
        <Card
          role="region"
          :aria-label="t('profile.preferences.title')"
          class="divide-y divide-border overflow-hidden lg:col-start-1 lg:row-start-2"
        >
          <RouterLink
            :to="{ name: 'profile-edit' }"
            class="flex min-h-[52px] items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary lg:px-5"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Bell class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="text-base text-foreground">{{
                t('profile.preferences.notifications')
              }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1">
              <span class="text-sm text-muted-foreground">{{
                t('profile.preferences.notificationsEnabled')
              }}</span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </RouterLink>

          <Button
            type="button"
            variant="ghost"
            class="flex h-auto min-h-[52px] w-full items-center justify-between gap-3 rounded-none px-4 py-0 font-normal hover:bg-secondary lg:px-5"
            @click="toggleLocale"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Globe class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="text-base text-foreground">{{
                t('profile.preferences.language')
              }}</span>
            </span>
            <span class="flex shrink-0 items-center gap-1">
              <span class="text-sm text-muted-foreground">{{
                t('profile.preferences.languageFrench')
              }}</span>
              <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
            </span>
          </Button>

          <RouterLink
            :to="{ name: 'profile-edit' }"
            class="flex min-h-[52px] items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary lg:px-5"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Settings class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="text-base text-foreground">{{
                t('profile.preferences.settings')
              }}</span>
            </span>
            <ChevronRight class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
          </RouterLink>
        </Card>

        <!-- 4. Carte Officine (mobile #4, desktop droite #2) -->
        <Card
          v-if="!isAdmin"
          role="region"
          :aria-label="t('profile.pharmacy.title')"
          class="overflow-hidden lg:col-start-2 lg:row-start-2"
        >
          <RouterLink
            v-if="!activePharmacy"
            :to="{ name: 'pharmacy-register' }"
            class="flex min-h-14 items-center justify-between gap-3 px-4 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary lg:px-5"
          >
            <span class="truncate text-sm font-semibold text-primary">
              {{ t('profile.pharmacy.register') }}
            </span>
            <ChevronRight class="size-[18px] shrink-0 text-primary" aria-hidden="true" />
          </RouterLink>

          <div
            v-else
            class="flex min-h-16 items-center justify-between gap-3 p-4 lg:p-5"
          >
            <RouterLink
              :to="pharmacyTargetRoute(activePharmacy)"
              class="flex min-w-0 flex-1 flex-col gap-1 rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span class="truncate text-sm font-semibold text-foreground">
                {{ activePharmacy.name }}
              </span>
              <span class="truncate text-xs text-muted-foreground">
                {{ activePharmacy.neighborhood }}, {{ activePharmacy.city }}
              </span>
              <Badge
                :variant="pharmacyStatusVariant(activePharmacy.status)"
                class="self-start"
              >
                {{ t(`profile.pharmacy.statuses.${activePharmacy.status}`) }}
              </Badge>
            </RouterLink>

            <AlertDialog v-if="profile.pharmacies.length > 1">
              <AlertDialogTrigger as-child>
                <Button
                  type="button"
                  variant="ghost"
                  class="min-h-12 shrink-0 gap-1 px-2 text-xs font-semibold text-primary tabular-nums hover:bg-transparent hover:opacity-80"
                >
                  <span>{{ t('profile.pharmacy.change', { count: profile.pharmacies.length }) }}</span>
                  <ChevronRight class="size-[18px]" aria-hidden="true" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{{ t('profile.pharmacy.selectTitle') }}</AlertDialogTitle>
                </AlertDialogHeader>
                <div class="flex flex-col gap-2">
                  <AlertDialogAction
                    v-for="item in profile.pharmacies"
                    :key="item.id"
                    variant="outline"
                    :class="
                      cn(
                        'h-auto justify-between rounded-xl px-3 py-2.5 text-left',
                        item.id === activePharmacy.id && 'border-primary bg-primary-container/35',
                      )
                    "
                    @click="selectedPharmacyId = item.id"
                  >
                    <span class="flex min-w-0 flex-col">
                      <span class="truncate text-sm font-semibold text-foreground">{{ item.name }}</span>
                      <span class="truncate text-xs text-muted-foreground">
                        {{ item.neighborhood }}, {{ item.city }}
                      </span>
                    </span>
                    <span class="flex items-center gap-2 shrink-0">
                      <Badge :variant="pharmacyStatusVariant(item.status)">
                        {{ t(`profile.pharmacy.statuses.${item.status}`) }}
                      </Badge>
                      <CheckCircle2
                        v-if="item.id === activePharmacy.id"
                        class="size-5 text-primary"
                        aria-hidden="true"
                      />
                    </span>
                  </AlertDialogAction>
                  <RouterLink
                    :to="{ name: 'pharmacy-register' }"
                    :class="
                      cn(
                        buttonVariants({ variant: 'secondary' }),
                        'mt-1 min-h-11 w-full rounded-full text-xs font-semibold text-primary',
                      )
                    "
                  >
                    {{ t('profile.pharmacy.registerAnother') }}
                  </RouterLink>
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel class="rounded-full">
                    {{ t('profile.logoutCancel') }}
                  </AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <RouterLink
              v-else
              :to="pharmacyTargetRoute(activePharmacy)"
              :aria-label="activePharmacy.name"
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
            >
              <ChevronRight class="size-[18px]" aria-hidden="true" />
            </RouterLink>
          </div>
        </Card>

        <!-- 5. Action basse : Déconnexion (mobile #5, desktop gauche #3) -->
        <div class="flex flex-col gap-2 pt-1 lg:col-start-1 lg:row-start-3 lg:pt-0">
          <p v-if="logoutError" class="text-center text-sm text-error lg:text-left" role="alert">
            {{ logoutError }}
          </p>
          <AlertDialog>
            <AlertDialogTrigger as-child>
              <Button
                type="button"
                variant="outline"
                size="lg"
                :disabled="logoutMutation.isPending.value"
                class="w-full rounded-full border-border bg-card text-error hover:bg-error-container hover:text-on-error-container focus-visible:outline-error disabled:cursor-wait disabled:opacity-70 lg:w-auto lg:self-start lg:border-error lg:px-6"
              >
                <LogOut class="size-5" aria-hidden="true" />
                {{ logoutMutation.isPending.value ? t('profile.loggingOut') : t('profile.logout') }}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{{ t('profile.logoutConfirmTitle') }}</AlertDialogTitle>
                <AlertDialogDescription>
                  {{ t('profile.logoutConfirmDescription') }}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel class="rounded-full">
                  {{ t('profile.logoutCancel') }}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  class="rounded-full"
                  @click="signOut"
                >
                  {{ t('profile.logoutConfirmAction') }}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  </AppShell>
</template>
