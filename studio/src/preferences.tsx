import { useState, useLayoutEffect, useRef, useEffect } from 'react'
import { Languages, Minus, Plus, Check, RotateCcw } from 'lucide-react'
import { useText, type Locale } from './locale.ts'

const settingsKey = 'forma-display-v1'
const fonts = ['Default', 'Sans serif', 'Serif', 'Monospace'] as const
const defaults = { size: 100, font: fonts[0] }
type Display = { lang: Locale; size: number; font: (typeof fonts)[number] }
function read(): Display {
  const initial: Display = { lang: navigator.language.startsWith('zh') ? 'zh' : 'en', ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? '{}')
    if (saved.lang === 'en' || saved.lang === 'zh') initial.lang = saved.lang
    if (fonts.includes(saved.font)) initial.font = saved.font
    if (Number.isInteger(saved.size) && saved.size >= 85 && saved.size <= 140) initial.size = saved.size
  } catch {}
  return initial
}
export function usePreferences() {
  const [settings, set] = useState(read)
  useLayoutEffect(() => {
    const root = document.documentElement
    root.lang = settings.lang === 'zh' ? 'zh-CN' : 'en'
    root.style.fontSize = settings.size + '%'
    root.dataset.reading = settings.font
    document.title =
      settings.lang === 'zh' ? 'Forma · 程序设计语言理论工作台' : 'Forma · PL Theory Studio'
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings))
    } catch {}
  }, [settings])
  return { settings, change: (next: Partial<Display>) => set((p) => ({ ...p, ...next })) }
}
export function Preferences({ settings, change }: ReturnType<typeof usePreferences>) {
  const t = useText()
  const [open, toggle] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(e: Event) {
      if (!area.current?.contains(e.target as Node)) toggle(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        toggle(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const { size, font, lang } = settings
  const switchLabel = lang === 'zh' ? 'Switch to English' : '切换为中文'
  return (
    <div className="displayControls">
      <button
        lang={lang === 'zh' ? 'en' : 'zh-CN'}
        title={switchLabel}
        onClick={() => change({ lang: lang === 'zh' ? 'en' : 'zh' })}
      >
        <Languages />
        {lang === 'zh' ? 'EN' : '中文'}
      </button>
      <div ref={area}>
        <button
          className="aa"
          aria-label={t('Font settings')}
          title={t('Font settings')}
          aria-expanded={open}
          ref={trigger}
          onClick={() => toggle(!open)}
        >
          Aa
        </button>
        {open && (
          <section className="fontBox" aria-label={t('Font settings')}>
            <div className="line">
              <strong>{t('Text size')}</strong>
              <output>{size}%</output>
            </div>
            <div className="sizeRow">
              <button
                disabled={size <= 85}
                onClick={() => change({ size: size - 5 })}
                aria-label={t('Decrease text size')}
              >
                <Minus />
              </button>
              <input
                type="range"
                min="85"
                max="140"
                step="5"
                value={size}
                aria-label={t('Text size')}
                aria-valuetext={size + '%'}
                onChange={(e) => change({ size: e.target.valueAsNumber })}
              />
              <button
                disabled={size >= 140}
                onClick={() => change({ size: size + 5 })}
                aria-label={t('Increase text size')}
              >
                <Plus />
              </button>
            </div>
            <strong>{t('Reading font')}</strong>
            <div className="fontOptions">
              {fonts.map((f) => (
                <button
                  key={f}
                  data-face={f}
                  aria-pressed={f === font}
                  onClick={() => change({ font: f })}
                >
                  {t(f)}
                  {f === font && <Check />}
                </button>
              ))}
            </div>
            <button className="reset" onClick={() => change(defaults)}>
              <RotateCcw />
              {t('Reset fonts')}
            </button>
            <small>{t('Settings apply to all projects on this device.')}</small>
          </section>
        )}
      </div>
    </div>
  )
}
