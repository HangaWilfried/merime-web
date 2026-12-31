import { onMounted, ref } from 'vue'

export type ThemeMode = 'light' | 'dark'

const THEME_STORAGE_KEY = 'merime-theme'

function applyThemeClass(mode: ThemeMode): void {
  if (typeof document === 'undefined') {
    return
  }
  document.documentElement.classList.toggle('dark', mode === 'dark')
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light'
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') {
      return stored
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export function useTheme() {
  const isDark = ref(false)

  onMounted(() => {
    const initial = readInitialTheme()
    isDark.value = initial === 'dark'
    applyThemeClass(initial)
  })

  function toggleTheme(): void {
    const next: ThemeMode = isDark.value ? 'light' : 'dark'
    isDark.value = next === 'dark'
    applyThemeClass(next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }

  return {
    isDark,
    toggleTheme,
  }
}
