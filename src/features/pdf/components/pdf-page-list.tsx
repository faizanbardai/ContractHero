import { useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { PdfExtractionStatusBadge } from './pdf-extraction-status-badge'

export function PdfPageList({
  pages,
  pageIndex,
  onPageChange,
}: {
  pages: readonly PdfPageExtractionResult[]
  pageIndex: number
  onPageChange: (index: number) => void
}) {
  const headingId = useId()
  const instructionsId = useId()
  const listRef = useRef<HTMLOListElement>(null)
  const currentRef = useRef<HTMLButtonElement>(null)

  // Reveal the current page within the sidebar, including after a layout change.
  useLayoutEffect(() => {
    const list = listRef.current
    const current = currentRef.current
    if (!list || !current) return

    function revealCurrentPage() {
      if (!list || !current || !list.clientHeight) return
      const bounds = list.getBoundingClientRect()
      const row = current.getBoundingClientRect()
      if (row.top < bounds.top) list.scrollTop += row.top - bounds.top
      if (row.bottom > bounds.bottom)
        list.scrollTop += row.bottom - bounds.bottom
    }

    revealCurrentPage()
    const observer = new ResizeObserver(revealCurrentPage)
    observer.observe(list)
    return () => observer.disconnect()
  }, [pageIndex])

  // Tab enters on the current page. These keys move focus within the list.
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let index: number
    switch (event.key) {
      case 'ArrowUp':
        index = Math.max(0, pageIndex - 1)
        break
      case 'ArrowDown':
        index = Math.min(pages.length - 1, pageIndex + 1)
        break
      case 'Home':
        index = 0
        break
      case 'End':
        index = pages.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    listRef.current
      ?.querySelectorAll('button')
      [index]?.focus({ preventScroll: true })
    onPageChange(index)
  }

  if (!pages.length) return null

  return (
    <nav
      aria-labelledby={headingId}
      className="workspace:block mt-3 hidden rounded-xl border border-slate-200 bg-white"
    >
      <h2
        id={headingId}
        className="border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
      >
        Pages
      </h2>
      <p id={instructionsId} className="sr-only">
        Use the up and down arrow keys to change pages, or Home and End to go to
        the first and last pages.
      </p>
      <ol
        ref={listRef}
        role="list"
        className="max-h-[clamp(10rem,calc(100dvh-23rem),32rem)] space-y-0.5 overflow-y-auto overscroll-contain p-1.5"
      >
        {pages.map((page, index) => {
          const current = index === pageIndex
          return (
            <li key={page.pageNumber}>
              <button
                ref={current ? currentRef : undefined}
                type="button"
                aria-current={current ? 'page' : undefined}
                aria-describedby={current ? instructionsId : undefined}
                tabIndex={current ? 0 : -1}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md border border-transparent px-2 py-1 text-start text-sm text-slate-800 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset aria-[current=page]:border-blue-200 aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-900"
                onClick={() => onPageChange(index)}
                onKeyDown={handleKeyDown}
              >
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold tabular-nums">
                    Page {page.pageNumber}
                  </span>
                  <span className="text-xs text-slate-600">
                    {page.method === 'embedded' ? 'PDF.js' : 'OCR'}
                  </span>
                </span>
                <PdfExtractionStatusBadge indicator={page.status} />
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
