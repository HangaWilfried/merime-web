import { createI18n } from 'vue-i18n'
import { en as adminEn, fr as adminFr } from '@/features/admin/locales'
import { en as authEn, fr as authFr } from '@/features/auth/locales'
import { en as patientEn, fr as patientFr } from '@/features/patient/locales'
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
    fr: { ...sharedFr, ...authFr, ...profileFr, ...pharmacyFr, ...adminFr, ...patientFr },
    en: { ...sharedEn, ...authEn, ...profileEn, ...pharmacyEn, ...adminEn, ...patientEn },
  },
})
