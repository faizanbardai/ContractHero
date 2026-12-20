import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import {
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type SubmitEvent,
} from 'react'

const controlClass = 'button button-ghost size-11 px-0 text-muted'

export function PdfPagination({
  pageNumbers,
  pageIndex,
  onPageChange,
}: {
  pageNumbers: readonly number[]
  pageIndex: number
  onPageChange: (index: number) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const previousRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const focusAfterNavigation = useRef<HTMLButtonElement | null>(null)
  const pageNumber = pageNumbers[pageIndex]
  const pageCount = pageNumbers.length
  const first = pageIndex === 0
  const last = pageIndex === pageCount - 1

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.value = String(pageNumber)
    input.setCustomValidity('')
    focusAfterNavigation.current?.focus({ preventScroll: true })
    focusAfterNavigation.current = null
  }, [pageNumber])

  function handleNavigation(
    event: MouseEvent<HTMLButtonElement>,
    index: number,
  ) {
    // At either end, transfer focus when the current button becomes disabled.
    if (event.currentTarget === document.activeElement) {
      if (index === 0) focusAfterNavigation.current = nextRef.current
      if (index === pageCount - 1) {
        focusAfterNavigation.current = previousRef.current
      }
    }
    onPageChange(index)
  }

  function handleJump(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = inputRef.current
    if (!input) return

    // Match an actual page number before converting it to an array index.
    const index = pageNumbers.indexOf(input.valueAsNumber)
    if (index === -1) {
      input.setCustomValidity('Enter a page number in this document.')
      input.reportValidity()
      return
    }

    input.value = String(pageNumbers[index])
    onPageChange(index)
  }

  return (
    <nav
      aria-label="Page navigation"
      className="border-divider bg-surface flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-3 py-1.5 sm:px-4"
    >
      <div className="workspace:flex-none workspace:gap-3 flex min-w-0 flex-[1_1_16rem] items-center justify-between gap-1.5">
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="First page"
            disabled={first}
            onClick={(event) => handleNavigation(event, 0)}
            className={controlClass}
          >
            <ChevronsLeft className="size-5" aria-hidden="true" />
          </button>
          <button
            ref={previousRef}
            type="button"
            aria-label="Previous page"
            disabled={first}
            onClick={(event) => handleNavigation(event, pageIndex - 1)}
            className={controlClass}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p
          role="status"
          className="text-center text-sm font-medium tabular-nums"
        >
          Page {pageNumber} of {pageCount}
        </p>
        <div className="flex gap-1">
          <button
            ref={nextRef}
            type="button"
            aria-label="Next page"
            disabled={last}
            onClick={(event) => handleNavigation(event, pageIndex + 1)}
            className={controlClass}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Last page"
            disabled={last}
            onClick={(event) => handleNavigation(event, pageCount - 1)}
            className={controlClass}
          >
            <ChevronsRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <form className="ml-auto flex items-center gap-2" onSubmit={handleJump}>
        <label className="text-muted flex items-center gap-2 text-sm">
          Jump to page
          <input
            ref={inputRef}
            type="number"
            inputMode="numeric"
            min={pageNumbers[0]}
            max={pageNumbers[pageCount - 1]}
            step={1}
            required
            defaultValue={pageNumber}
            onChange={(event) => event.currentTarget.setCustomValidity('')}
            className="border-control bg-surface text-foreground h-11 w-16 rounded-md border px-2 text-base tabular-nums"
          />
        </label>
        <button type="submit" className="button button-outline text-accent">
          Go
        </button>
      </form>
    </nav>
  )
}
