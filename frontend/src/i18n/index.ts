import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { STORAGE_LANG_KEY } from '@/lib/constants'
import fa from '@/locales/fa.json'
import en from '@/locales/en.json'

function readSavedLang(): 'fa' | 'en' {
  try {
    const v = localStorage.getItem(STORAGE_LANG_KEY)
    if (v === 'en') return 'en'
  } catch {
    /* ignore */
  }
  return 'fa'
}

function applyDocumentLang(lng: string) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.lang = lng === 'en' ? 'en' : 'fa'
  root.dir = lng === 'en' ? 'ltr' : 'rtl'
}

const lng = readSavedLang()
applyDocumentLang(lng)

void i18n.use(initReactI18next).init({
  resources: {
    fa: { translation: fa },
    en: { translation: en },
  },
  lng,
  fallbackLng: 'fa',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (next) => {
  applyDocumentLang(next)
  try {
    localStorage.setItem(STORAGE_LANG_KEY, next === 'en' ? 'en' : 'fa')
  } catch {
    /* ignore */
  }
})

export default i18n
