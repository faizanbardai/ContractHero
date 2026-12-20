import { useId } from 'react'
import { CopyTextButton } from '@/components/copy-text-button'
import { PDF_EXTRACTION_MESSAGES, PDF_PAGE_STATUS } from '@/constants/pdf'
import { getPdfPageText } from '@/helpers/pdf-text-export'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { getPageExtractionCategory } from '../utils/get-extraction-statistics'
import { PdfExtractionStatusBadge } from './pdf-extraction-status-badge'

export function PdfPageResult({
  page,
  showPageControls,
}: {
  page: PdfPageExtractionResult
  showPageControls: boolean
}) {
  const headingId = useId()
  const text = getPdfPageText(page)
  const confidence =
    page.status === PDF_PAGE_STATUS.EXTRACTED && page.method === 'ocr'
      ? page.ocrConfidence
      : undefined

  return (
    <div className="border-divider reader:flex reader:min-h-0 reader:flex-col border-t">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2 px-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {showPageControls && (
            <h3 id={headingId} className="text-sm font-semibold">
              Page {page.pageNumber}
            </h3>
          )}
          <PdfExtractionStatusBadge
            indicator={getPageExtractionCategory(page)}
          />
        </div>
        {showPageControls && text && (
          <CopyTextButton
            label="Copy page"
            accessibleLabel={`Copy page ${page.pageNumber}`}
            text={text}
            variant="ghost"
          />
        )}
      </div>
      <div
        role="region"
        aria-labelledby={showPageControls ? headingId : undefined}
        aria-label={showPageControls ? undefined : 'Extracted text'}
        tabIndex={0}
        className="reader:overflow-y-auto reader:overscroll-contain px-3 pt-1 pb-5 focus-visible:-outline-offset-2 sm:px-4"
      >
        {confidence !== undefined && confidence >= 0 && confidence <= 100 && (
          <details className="text-muted mb-3 text-xs leading-5">
            <summary className="text-accent w-fit cursor-pointer rounded-sm font-medium">
              OCR confidence estimate {Math.round(confidence)}%
            </summary>
            <p className="mt-1">
              OCR confidence is an estimate. Check important text against the
              original PDF.
            </p>
          </details>
        )}
        {text ? (
          <div
            dir="auto"
            className="max-w-[75ch] text-start text-sm leading-7 wrap-anywhere whitespace-break-spaces sm:text-base"
          >
            {text}
          </div>
        ) : (
          <p
            className={`text-sm leading-6 ${page.status === PDF_PAGE_STATUS.FAILED ? 'text-danger' : 'text-muted'}`}
          >
            {page.status === PDF_PAGE_STATUS.FAILED
              ? PDF_EXTRACTION_MESSAGES.PAGE_FAILED
              : 'This page has no extractable text.'}
          </p>
        )}
      </div>
    </div>
  )
}
