import { useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { getPageExtractionCategory } from '../utils/get-extraction-statistics'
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
      className="workspace:block reader:flex reader:min-h-0 reader:flex-col border-divider mt-4 hidden border-t pt-2"
    >
      <h2 id={headingId} className="shrink-0 px-2 py-1.5 text-sm font-semibold">
        Pages
      </h2>
      <p id={instructionsId} className="sr-only">
        Use the up and down arrow keys to change pages, or Home and End to go to
        the first and last pages.
      </p>
      <ol
        ref={listRef}
        role="list"
        className="reader:max-h-none max-h-64 space-y-0.5 overflow-y-auto overscroll-contain"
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
                className="hover:bg-subtle aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md px-2 py-1 text-start text-sm focus-visible:-outline-offset-2"
                onClick={() => onPageChange(index)}
                onKeyDown={handleKeyDown}
              >
                <span className="font-medium tabular-nums">
                  Page {page.pageNumber}
                </span>
                <PdfExtractionStatusBadge
                  indicator={getPageExtractionCategory(page)}
                />
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
