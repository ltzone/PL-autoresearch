import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
} from 'react'
import { Languages } from 'lucide-react'
import { translate } from './translations.mjs'

const PreferencesContext = createContext(null)
export const useUI = () => useContext(PreferencesContext)

function usePreference(key, options, fallback) {
  const name = 'forma.landscape.' + key
  const [value, set] = useState(() => {
    try {
      const saved = localStorage.getItem(name)
      if (options.includes(saved)) return saved
    } catch {}
    return fallback
  })
  return [
    value,
    (next) => {
      set(next)
      try {
        localStorage.setItem(name, next)
      } catch {}
    },
  ]
}

export function PreferencesProvider({ children }) {
  const [locale, setLocale] = usePreference(
    'language',
    ['zh-CN', 'en'],
    navigator.language.startsWith('zh') ? 'zh-CN' : 'en',
  )
  const tr = (key) => translate(locale, key)
  useLayoutEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <PreferencesContext.Provider value={{ locale, setLocale, tr }}>
      {children}
    </PreferencesContext.Provider>
  )
}

export default function Preferences() {
  const { locale, setLocale, tr } = useUI()
  const chinese = locale === 'zh-CN'
  return (
    <div
      className="preferences"
      role="group"
      aria-label={tr('Display settings')}
    >
      <button
        type="button"
        onClick={() => setLocale(chinese ? 'en' : 'zh-CN')}
        aria-label={chinese ? 'Switch to English' : '切换到中文'}
        title={chinese ? 'Switch to English' : '切换到中文'}
      >
        <Languages size={16} />
        {chinese ? 'EN' : '中文'}
      </button>
    </div>
  )
}
