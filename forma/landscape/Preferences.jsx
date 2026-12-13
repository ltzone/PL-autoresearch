import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
} from 'react'
import { Languages, Moon, Sun } from 'lucide-react'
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
  const [theme, setTheme] = usePreference(
    'theme',
    ['light', 'dark'],
    window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
  )
  const tr = (key) => translate(locale, key)
  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dataset.theme = theme
  }, [locale, theme])
  return (
    <PreferencesContext.Provider
      value={{ locale, setLocale, tr, theme, setTheme }}
    >
      {children}
    </PreferencesContext.Provider>
  )
}

export default function Preferences() {
  const { locale, setLocale, tr, theme, setTheme } = useUI()
  const dark = theme === 'dark'
  const colorLabel = tr(dark ? 'Switch to light mode' : 'Switch to dark mode')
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
      <button
        type="button"
        aria-label={colorLabel}
        title={colorLabel}
        onClick={() => setTheme(dark ? 'light' : 'dark')}
      >
        {dark ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </div>
  )
}
