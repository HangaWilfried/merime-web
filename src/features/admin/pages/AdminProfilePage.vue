<script setup lang="ts">
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, Bell, ChevronRight, Globe, Lock, LogOut, Mail, Phone } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { clearPostAuthRedirect, logout, setPostAuthRedirect } from '@/features/auth'
import { formatCameroonPhone } from '@/features/profile/lib/phone-format'
import { getMyProfile, myProfileQueryKey, ProfileError } from '@/features/profile/services/profile-api'
import { AppShell } from '@/shared/layout'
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
  Button,
  buttonVariants,
  Card,
} from '@/shared/ui'
import { useAdminNavItems } from '../lib/admin-nav'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const navItems = useAdminNavItems()

const profileQuery = useQuery({
  queryKey: myProfileQueryKey,
  queryFn: getMyProfile,
  retry: false,
})

const profile = computed(() => profileQuery.data.value ?? null)

watch(
  () => [profileQuery.error.value, profile.value] as const,
  ([error, currentProfile]) => {
    if (error instanceof ProfileError && error.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'session-preparation' })
      return
    }
    if (currentProfile && currentProfile.platformRole !== 'ADMIN') {
      void router.replace({ name: 'profile' })
    }
  },
  { immediate: true },
)

const isAdmin = computed(() => profile.value?.platformRole === 'ADMIN')

const initials = computed(() => {
  if (!profile.value?.name) return 'AD'
  return profile.value.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join('')
})

const formattedPhone = computed(() => (profile.value ? formatCameroonPhone(profile.value.phone) : ''))

const currentLanguageLabel = computed(() =>
  locale.value === 'en' ? t('admin.profile.languageEn') : t('admin.profile.languageFr'),
)

function toggleLanguage(): void {
  locale.value = locale.value === 'en' ? 'fr' : 'en'
}

const logoutDialogOpen = ref(false)
const loggingOut = ref(false)

async function confirmLogout(): Promise<void> {
  loggingOut.value = true
  try {
    await logout()
    clearPostAuthRedirect()
    queryClient.clear()
    await router.replace({ name: 'login' })
  } finally {
    loggingOut.value = false
    logoutDialogOpen.value = false
  }
}
</script>

<template>
  <AppShell
    v-if="isAdmin"
    :nav-items="navItems"
    :title="t('admin.profile.title')"
    hide-mobile-nav
  >
    <template #header>
      <div class="flex min-w-0 items-center gap-2">
        <RouterLink
          :to="{ name: 'admin-dashboard' }"
          :aria-label="t('admin.profile.back')"
          class="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft class="size-5" aria-hidden="true" />
        </RouterLink>
        <h1 class="truncate text-base font-semibold text-foreground lg:text-lg">
          {{ t('admin.profile.title') }}
        </h1>
      </div>
    </template>

    <div
      v-if="profile"
      class="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-6 lg:max-w-xl"
    >
      <!-- En-tête identité (Stitch : Admin — Profil) -->
      <Card
        role="region"
        :aria-label="t('admin.profile.identityLabel')"
        class="flex items-center justify-between gap-4 rounded-2xl p-4 sm:p-5"
      >
        <div class="flex min-w-0 items-center gap-3.5">
          <img
            v-if="profile.avatarUrl"
            :src="profile.avatarUrl"
            :alt="profile.name"
            class="size-12 shrink-0 rounded-full object-cover"
          />
          <div
            v-else
            class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-base font-semibold text-on-primary-container"
            aria-hidden="true"
          >
            {{ initials }}
          </div>
          <div class="flex min-w-0 flex-col gap-0.5">
            <h2 class="truncate text-base font-semibold text-foreground">
              {{ profile.name }}
            </h2>
            <p class="inline-flex items-center gap-1.5 truncate text-sm text-muted-foreground tabular-nums">
              <Phone class="size-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">{{ formattedPhone }}</span>
            </p>
            <p
              v-if="profile.email"
              class="inline-flex items-center gap-1.5 truncate text-xs text-muted-foreground"
            >
              <Mail class="size-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">{{ profile.email }}</span>
            </p>
          </div>
        </div>

        <RouterLink
          :to="{ name: 'profile-edit' }"
          :class="
            cn(
              buttonVariants({ variant: 'secondary' }),
              'min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold text-primary hover:bg-primary-container',
            )
          "
        >
          {{ t('profile.edit') }}
        </RouterLink>
      </Card>

      <!-- Liste préférences & sécurité -->
      <Card
        role="region"
        :aria-label="t('admin.profile.preferencesLabel')"
        class="divide-y divide-border overflow-hidden rounded-2xl"
      >
        <RouterLink
          :to="{ name: 'session-preparation' }"
          class="flex min-h-[52px] items-center justify-between gap-4 px-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span class="flex min-w-0 items-center gap-3">
            <Bell class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="text-base text-foreground">{{ t('admin.profile.notifications') }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5">
            <span class="text-sm text-muted-foreground">
              {{ t('admin.profile.notificationsEnabled') }}
            </span>
            <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
          </span>
        </RouterLink>

        <RouterLink
          :to="{ name: 'profile-edit' }"
          class="flex min-h-[52px] items-center justify-between gap-4 px-4 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span class="flex min-w-0 items-center gap-3">
            <Lock class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="text-base text-foreground">{{ t('admin.profile.security') }}</span>
          </span>
          <ChevronRight class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        </RouterLink>

        <Button
          type="button"
          variant="ghost"
          class="flex h-auto min-h-[52px] w-full items-center justify-between gap-4 rounded-none px-4 font-normal hover:bg-secondary"
          @click="toggleLanguage"
        >
          <span class="flex min-w-0 items-center gap-3">
            <Globe class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="text-base text-foreground">{{ t('admin.profile.language') }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5">
            <span class="text-sm text-muted-foreground">{{ currentLanguageLabel }}</span>
            <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
          </span>
        </Button>
      </Card>

      <!-- Action basse : Déconnexion outlined sobre -->
      <section class="pt-1">
        <Button
          type="button"
          variant="outline"
          class="min-h-12 w-full gap-2 rounded-full border-error text-sm font-semibold text-error hover:bg-error-container/40 hover:text-error"
          @click="logoutDialogOpen = true"
        >
          <LogOut class="size-5" aria-hidden="true" />
          <span>{{ t('admin.profile.logout') }}</span>
        </Button>
      </section>
    </div>

    <AlertDialog v-model:open="logoutDialogOpen">
      <AlertDialogContent class="max-w-sm rounded-3xl p-6">
        <AlertDialogHeader>
          <AlertDialogTitle>{{ t('profile.logoutConfirm.title') }}</AlertDialogTitle>
          <AlertDialogDescription>
            {{ t('profile.logoutConfirm.description') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter class="gap-2 sm:gap-2">
          <AlertDialogCancel :disabled="loggingOut" class="rounded-full">
            {{ t('profile.logoutConfirm.cancel') }}
          </AlertDialogCancel>
          <AlertDialogAction
            :disabled="loggingOut"
            class="rounded-full bg-error text-on-error hover:bg-error/90"
            @click="confirmLogout"
          >
            {{ t('profile.logoutConfirm.confirm') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>
</template>
