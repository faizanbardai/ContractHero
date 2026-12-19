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
      className={`grid items-start gap-3 sm:gap-4 ${
        children
          ? 'workspace:grid-cols-[minmax(16rem,1fr)_minmax(0,2.4fr)]'
          : ''
      }`}
    >
      <div className="min-w-0">{controls}</div>
      {children}
    </div>
  )
}
