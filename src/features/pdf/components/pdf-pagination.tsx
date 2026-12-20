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
  type Ref,
  type SubmitEvent,
} from 'react'

const controlClass =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 enabled:hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40'

export function PdfPagination({
  ref,
  pageNumbers,
  pageIndex,
  onPageChange,
}: {
  ref?: Ref<HTMLElement>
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
      ref={ref}
      aria-label="Page navigation"
      className="workspace:static sticky top-0 z-10 mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-slate-200 bg-white py-2"
    >
      <div className="flex min-w-0 flex-[1_1_16rem] items-center justify-between gap-1.5">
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
          className="text-center text-sm font-medium text-slate-800 tabular-nums"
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
        <label className="flex items-center gap-2 text-sm text-slate-700">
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
            className="h-11 w-18 rounded-lg border border-slate-300 px-2 text-base text-slate-900 tabular-nums focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          />
        </label>
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-blue-50 px-3 text-sm font-semibold text-blue-800 hover:bg-blue-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          Go
        </button>
      </form>
    </nav>
  )
}
