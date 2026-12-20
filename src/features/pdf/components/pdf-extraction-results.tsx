import { Download } from 'lucide-react'
import { useId, useMemo, useState, type Ref } from 'react'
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

  return (
    <section
      aria-labelledby={headingId}
      className="border-divider bg-surface reader:flex reader:max-h-full reader:flex-col min-w-0 rounded-md border"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="w-full scroll-mt-3 rounded-sm text-lg leading-snug font-semibold tracking-tight sm:w-auto sm:flex-1"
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
              className="button button-outline"
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />
              Download TXT
            </button>
          </>
        )}
      </div>
      <p
        role="status"
        className="shrink-0 text-sm not-empty:px-3 not-empty:pb-3 sm:not-empty:px-4"
      >
        {downloadStatus === 'requested' && (
          <span className="text-muted">
            If the TXT file doesn&apos;t appear, use {copyLabel} to copy the
            extracted text.
          </span>
        )}
        {downloadStatus === 'failed' && (
          <span className="text-danger">
            Could not start the TXT download. Try again or use {copyLabel}.
          </span>
        )}
      </p>

      {pageNumbers.length > 1 && (
        <PdfPagination
          pageNumbers={pageNumbers}
          pageIndex={pageIndex}
          onPageChange={onPageChange}
        />
      )}
      {page && (
        <PdfPageResult
          key={page.pageNumber}
          page={page}
          showPageControls={!singlePage}
        />
      )}
    </section>
  )
}
