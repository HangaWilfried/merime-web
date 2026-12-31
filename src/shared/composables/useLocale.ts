import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

export type SupportedLocale = 'fr' | 'en'

const LOCALE_STORAGE_KEY = 'merime-locale'

export function readInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') {
    return 'fr'
  }
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (stored === 'fr' || stored === 'en') {
      return stored
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return 'fr'
}

export function useLocale() {
  const { locale } = useI18n()

  const currentLocale = computed<SupportedLocale>(() =>
    locale.value === 'en' ? 'en' : 'fr',
  )

  function setLocale(next: SupportedLocale): void {
    locale.value = next
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next
    }
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }

  function toggleLocale(): void {
    setLocale(currentLocale.value === 'fr' ? 'en' : 'fr')
  }

  return {
    currentLocale,
    setLocale,
    toggleLocale,
  }
}
