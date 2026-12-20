import { Download } from 'lucide-react'
import {
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type Ref,
} from 'react'
import { CopyTextButton } from '@/components/copy-text-button'
import { PDF_PROCESSING_STATUS } from '@/constants/pdf'
import { downloadTextFile } from '@/helpers/download-text-file'
import {
  getPdfPageText,
  getPdfTextFileName,
  serializePdfText,
} from '@/helpers/pdf-text-export'
import type { PdfExtractionResult } from '@/types/pdf'
import { PdfPageResult } from './pdf-page-result'
import { PdfPagination } from './pdf-pagination'

export function PdfExtractionResults({
  fileName,
  result,
  headingRef,
  pageIndex,
  onPageChange,
}: {
  fileName: string
  result: PdfExtractionResult
  headingRef: Ref<HTMLHeadingElement>
  pageIndex: number
  onPageChange: (index: number) => void
}) {
  const headingId = useId()
  const paginationRef = useRef<HTMLElement>(null)
  const { pages } = result
  const page = pages[pageIndex]
  const singlePage = result.pageCount === 1
  const copyLabel = singlePage ? 'Copy text' : 'Copy all'
  const pageNumbers = useMemo(
    () => pages.map(({ pageNumber }) => pageNumber),
    [pages],
  )
  const completed = result.status === PDF_PROCESSING_STATUS.COMPLETED
  const text = useMemo(() => serializePdfText(pages), [pages])
  const [downloadStatus, setDownloadStatus] = useState<
    'idle' | 'requested' | 'failed'
  >('idle')

  function handleDownload() {
    try {
      downloadTextFile(text, getPdfTextFileName(fileName))
      setDownloadStatus('requested')
    } catch {
      setDownloadStatus('failed')
    }
  }

  function revealFocusedControl(event: FocusEvent<HTMLElement>) {
    const toolbar = paginationRef.current
    const target = event.target
    if (!toolbar || toolbar.contains(target)) return

    // Wait for the browser to scroll to the focused control, then check for overlap.
    requestAnimationFrame(() => {
      if (document.activeElement !== target || !toolbar.isConnected) return

      const { top, bottom } = toolbar.getBoundingClientRect()
      const bounds = target.getBoundingClientRect()
      if (top <= 0 && bottom > 0 && bounds.top < bottom && bounds.bottom > 0) {
        window.scrollBy({ top: bounds.top - bottom - 8 })
      }
    })
  }

  return (
    <section
      aria-labelledby={headingId}
      onFocus={revealFocusedControl}
      className="min-w-0 rounded-xl border border-neutral-200 bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="w-full scroll-mt-3 rounded-sm text-lg leading-snug font-semibold text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:mr-auto sm:w-auto"
        >
          Extraction results
        </h2>
        {(completed || Boolean(text)) && (
          <>
            <CopyTextButton
              label={copyLabel}
              text={singlePage && page ? getPdfPageText(page) : text}
            />
            <button
              type="button"
              onClick={handleDownload}
              disabled={!text}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none enabled:hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />
              Download TXT
            </button>
          </>
        )}
      </div>
      <p role="status" className="text-sm not-empty:mt-2">
        {downloadStatus === 'requested' && (
          <span className="text-neutral-700">
            If the TXT file doesn&apos;t appear, use {copyLabel} to copy the
            extracted text.
          </span>
        )}
        {downloadStatus === 'failed' && (
          <span className="text-red-700">
            Could not start the TXT download. Try again or use {copyLabel}.
          </span>
        )}
      </p>

      {pageNumbers.length > 1 && (
        <PdfPagination
          ref={paginationRef}
          pageNumbers={pageNumbers}
          pageIndex={pageIndex}
          onPageChange={onPageChange}
        />
      )}
      {page && (
        <div className="mt-3">
          <PdfPageResult
            key={page.pageNumber}
            page={page}
            showPageControls={!singlePage}
          />
        </div>
      )}
    </section>
  )
}
