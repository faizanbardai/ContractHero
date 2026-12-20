import type { ReactNode } from 'react'

export function PdfWorkspace({
  controls,
  children,
}: {
  controls: ReactNode
  children?: ReactNode
}) {
  return (
    <div
      className={`grid items-start gap-4 sm:gap-6 ${
        children
          ? 'workspace:grid-cols-[minmax(16rem,1fr)_minmax(0,2.6fr)] reader:h-full reader:grid-rows-[minmax(0,1fr)]'
          : ''
      }`}
    >
      <div
        className={`min-w-0 ${children ? 'reader:flex reader:max-h-full reader:flex-col' : ''}`}
      >
        {controls}
      </div>
      {children}
    </div>
  )
}
