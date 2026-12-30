import { createI18n } from 'vue-i18n'
import { en as authEn, fr as authFr } from '@/features/auth/locales'
import { en as pharmacyEn, fr as pharmacyFr } from '@/features/pharmacy/locales'
import { en as profileEn, fr as profileFr } from '@/features/profile/locales'
import { readInitialLocale } from '@/shared/composables/useLocale'
import { en as sharedEn } from '@/shared/locales/en'
import { fr as sharedFr } from '@/shared/locales/fr'

const initialLocale = readInitialLocale()
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLocale
}

export default createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'fr',
  messages: {
    fr: { ...sharedFr, ...authFr, ...profileFr, ...pharmacyFr },
    en: { ...sharedEn, ...authEn, ...profileEn, ...pharmacyEn },
  },
})
