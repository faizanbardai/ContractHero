import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { THEME_STORAGE_KEY } from '@/constants/theme'
import './globals.css'

export const metadata: Metadata = {
  title: 'ContractHero | PDF text extractor',
  description: 'Extract text from PDFs in your browser.',
}

// Apply a saved override before the page paints. CSS handles System mode.
const initializeTheme = `
  try {
    const theme = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
        {children}
      </body>
    </html>
  )
}
