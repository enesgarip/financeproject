import { v2 } from '../v2/enabled'
import { useCallback, useEffect, useState } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'
const THEME_KEY = 'denge:theme-preference'

export function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = v2 ? (isDark ? '#0c191e' : '#f3f6f6') : isDark ? '#101623' : '#f7f7f3'
  })
}

/** Eski `theme` anahtarı otomatik yazılıyordu; açık kullanıcı tercihi sayılmaz. */
export function useTheme() {
  const [preference, setPreference] = useState(readThemePreference)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const isDark = preference === 'dark' || (preference === 'system' && systemDark)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const sync = () => setSystemDark(media.matches)
    sync()
    media.addEventListener('change', sync)
    window.addEventListener('focus', sync)
    return () => {
      media.removeEventListener('change', sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) setPreference(readThemePreference())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    applyTheme(isDark)
  }, [isDark])

  const chooseTheme = useCallback((next: ThemePreference) => {
    setPreference(next)
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      // Depolama kapalıysa seçim bu oturum boyunca uygulanır.
    }
  }, [])

  return { preference, isDark, chooseTheme }
}
