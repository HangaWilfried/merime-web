<script setup lang="ts">
import type { Component } from 'vue'
import { Bell, Moon, Sun } from '@lucide/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useTheme } from '@/shared/composables/useTheme'
import { cn } from '@/shared/lib/utils'
import { Button, buttonVariants } from '@/shared/ui'

export interface AppNavItem {
  id: string
  label: string
  to: string | { name: string }
  icon?: Component
  activeIcon?: Component
  activeStyle?: 'fill' | 'stroke'
  activeNames?: string[]
}

export interface AppHeaderUser {
  name: string
  subtitle?: string
}

interface Props {
  title?: string
  navItems?: AppNavItem[]
  hideMobileNav?: boolean
  user?: AppHeaderUser | null
  notificationsTo?: string | { name: string }
  profileTo?: string | { name: string }
  loginTo?: string | { name: string }
  registerTo?: string | { name: string }
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  navItems: () => [],
  hideMobileNav: false,
  user: null,
  notificationsTo: () => ({ name: 'session-preparation' }),
  profileTo: () => ({ name: 'profile' }),
  loginTo: () => ({ name: 'login' }),
  registerTo: undefined,
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { isDark, toggleTheme } = useTheme()

const resolvedRegisterTo = computed(
  () => props.registerTo ?? (router.hasRoute('register') ? { name: 'register' } : props.loginTo),
)

const userInitials = computed(() => {
  if (!props.user?.name) {
    return ''
  }
  return props.user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join('')
})

function isActive(item: AppNavItem): boolean {
  if (item.activeNames && typeof route.name === 'string') {
    return item.activeNames.includes(route.name)
  }
  if (typeof item.to === 'string') {
    return route.path === item.to
  }
  return route.name === item.to.name
}

function navIcon(item: AppNavItem): Component | undefined {
  return isActive(item) && item.activeIcon ? item.activeIcon : item.icon
}

function isIconFilled(item: AppNavItem): boolean {
  return isActive(item) && (item.activeStyle ?? 'fill') === 'fill'
}

function navIconStrokeWidth(item: AppNavItem): number {
  return isActive(item) && item.activeStyle === 'stroke' ? 2.6 : 2
}
</script>

<template>
  <div class="flex min-h-screen w-full bg-background text-foreground">
    <!-- Desktop Sidebar (240px fixe) -->
    <aside
      v-if="props.navItems.length > 0"
      :aria-label="t('shared.navigation.primary')"
      class="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar"
    >
      <div class="flex h-16 items-center px-5">
        <slot name="brand">
          <span
            class="font-sans text-[20px] font-semibold leading-[28px] tracking-[-0.15px] text-primary"
          >
            {{ t('shared.brand') }}
          </span>
        </slot>
      </div>

      <nav class="flex flex-1 flex-col gap-1.5 px-3 py-2">
        <RouterLink
          v-for="item in props.navItems"
          :key="item.id"
          :to="item.to"
          :aria-current="isActive(item) ? 'page' : undefined"
          :class="
            cn(
              'flex min-h-11 items-center gap-3 rounded-full px-4 py-2 text-sm font-medium transition-colors',
              isActive(item)
                ? 'bg-primary-container text-on-primary-container font-semibold'
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )
          "
        >
          <component
            :is="navIcon(item)"
            v-if="navIcon(item)"
            :fill="isIconFilled(item) ? 'currentColor' : 'none'"
            :stroke-width="navIconStrokeWidth(item)"
            :class="cn('size-4 shrink-0', isIconFilled(item) && 'fill-current')"
            aria-hidden="true"
          />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div v-if="$slots['sidebar-footer']" class="border-t border-sidebar-border p-3">
        <slot name="sidebar-footer" />
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header
        :class="
          cn(
            'sticky top-0 z-30 min-h-14 items-center justify-between gap-4 bg-background px-4 py-2 lg:flex lg:min-h-16 lg:bg-card lg:px-10 lg:py-3.5 lg:shadow-xs',
            props.title || $slots.header || $slots['header-actions'] ? 'flex' : 'hidden',
          )
        "
      >
        <div class="flex min-w-0 items-center gap-3">
          <slot name="header">
            <h1 v-if="props.title" class="truncate text-base font-semibold text-foreground lg:text-lg">
              {{ props.title }}
            </h1>
          </slot>
        </div>

        <div class="flex shrink-0 items-center gap-2 lg:gap-3">
          <slot name="header-actions" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="isDark ? t('shared.header.lightMode') : t('shared.header.darkMode')"
            :aria-pressed="isDark"
            class="hidden size-10 rounded-full text-foreground lg:inline-flex"
            @click="toggleTheme"
          >
            <Sun v-if="isDark" class="size-5" aria-hidden="true" />
            <Moon v-else class="size-5" aria-hidden="true" />
          </Button>

          <template v-if="props.user">
            <RouterLink
              :to="props.notificationsTo"
              :aria-label="t('shared.header.notifications')"
              class="hidden size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary lg:inline-flex"
            >
              <Bell class="size-5" aria-hidden="true" />
            </RouterLink>

            <RouterLink
              :to="props.profileTo"
              :aria-label="t('shared.header.profileMenu')"
              class="hidden size-10 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-on-primary-container transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary lg:inline-flex"
            >
              {{ userInitials }}
            </RouterLink>
          </template>

          <div v-else class="hidden items-center gap-2 lg:flex">
            <RouterLink
              :to="resolvedRegisterTo"
              :class="cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'rounded-full')"
            >
              {{ t('shared.header.register') }}
            </RouterLink>
            <RouterLink
              :to="props.loginTo"
              :class="cn(buttonVariants({ variant: 'default', size: 'sm' }), 'rounded-full')"
            >
              {{ t('shared.header.login') }}
            </RouterLink>
          </div>
        </div>
      </header>

      <main
        :class="
          cn(
            'mx-auto flex w-full max-w-[1040px] flex-1 flex-col px-4 py-4 lg:px-10 lg:py-8 lg:pb-10',
            props.hideMobileNav ? 'pb-6' : 'pb-24',
          )
        "
      >
        <slot />
      </main>
    </div>

    <!-- Mobile Bottom Navigation (Stitch 390px M3 pattern) -->
    <nav
      v-if="props.navItems.length > 0 && !props.hideMobileNav"
      :aria-label="t('shared.navigation.mobile')"
      class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-border bg-card px-1 py-1 lg:hidden"
    >
      <RouterLink
        v-for="item in props.navItems"
        :key="item.id"
        :to="item.to"
        :aria-current="isActive(item) ? 'page' : undefined"
        class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span
          :class="
            cn(
              'inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors',
              isActive(item)
                ? 'bg-primary-container text-on-primary-container'
                : 'text-muted-foreground',
            )
          "
        >
          <component
            :is="navIcon(item)"
            v-if="navIcon(item)"
            :fill="isIconFilled(item) ? 'currentColor' : 'none'"
            :stroke-width="navIconStrokeWidth(item)"
            :class="cn('size-[22px] shrink-0', isIconFilled(item) && 'fill-current')"
            aria-hidden="true"
          />
        </span>
        <span :class="cn('truncate', isActive(item) ? 'text-foreground' : 'text-muted-foreground')">
          {{ item.label }}
        </span>
      </RouterLink>
    </nav>
  </div>
</template>
