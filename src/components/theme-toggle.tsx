'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { THEME_STORAGE_KEY } from '@/constants/theme'

export function ThemeToggle() {
  function cycleTheme() {
    const { dataset } = document.documentElement
    const prefersDark = window.matchMedia(
      '(prefers-color-scheme: dark)',
    ).matches
    const systemTheme = prefersDark ? 'dark' : 'light'

    if (!dataset.theme) {
      dataset.theme = prefersDark ? 'light' : 'dark'
    } else if (dataset.theme === systemTheme) {
      delete dataset.theme
    } else {
      dataset.theme = systemTheme
    }

    try {
      if (dataset.theme) {
        localStorage.setItem(THEME_STORAGE_KEY, dataset.theme)
      } else {
        localStorage.removeItem(THEME_STORAGE_KEY)
      }
    } catch {
      // The selected theme still applies when browser storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      title="Change color theme"
      className="icon-control"
      onClick={cycleTheme}
    >
      <span data-theme-indicator="system">
        <Monitor className="size-4" aria-hidden="true" />
        <span className="sr-only">Color theme (System)</span>
      </span>
      <span data-theme-indicator="light">
        <Sun className="size-4" aria-hidden="true" />
        <span className="sr-only">Color theme (Light)</span>
      </span>
      <span data-theme-indicator="dark">
        <Moon className="size-4" aria-hidden="true" />
        <span className="sr-only">Color theme (Dark)</span>
      </span>
    </button>
  )
}
