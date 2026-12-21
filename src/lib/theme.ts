import { useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark'
export type ThemeChoice = Theme | 'auto'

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

const systemDark = matchMedia('(prefers-color-scheme: dark)')
let choice = readChoice()

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage can be blocked. There is then no saved choice.
  }
  return 'auto'
}

function applyChoice() {
  root.classList.toggle('dark', choice === 'auto' ? systemDark.matches : choice === 'dark')
}

systemDark.addEventListener('change', applyChoice)

export const getThemeChoice = () => choice

export function setThemeChoice(next: ThemeChoice) {
  choice = next
  applyChoice()
  try {
    // Nothing saved means auto, which is how the script in index.html reads it too.
    if (next === 'auto') localStorage.removeItem('theme')
    else localStorage.setItem('theme', next)
  } catch {
    // Storage can be blocked. The choice then lasts until the page is reloaded.
  }
}
