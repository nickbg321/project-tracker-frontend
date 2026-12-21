import { useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark'

// The class on <html> is the source of truth. The script in index.html sets it before the
// first paint, from the saved choice or else the system setting.
const root = document.documentElement
const getTheme = (): Theme => (root.classList.contains('dark') ? 'dark' : 'light')

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(root, { attributeFilter: ['class'] })
  return () => observer.disconnect()
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme)
}

export function toggleTheme() {
  const theme = getTheme() === 'dark' ? 'light' : 'dark'
  root.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // Storage can be blocked. The choice then lasts until the page is reloaded.
  }
}
