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
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-1 bg-neutral-50 px-2.5 py-1 sm:gap-x-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {showPageControls && (
            <h3
              id={headingId}
              className="text-sm font-semibold text-neutral-950 sm:text-base"
            >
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
        className="workspace:max-h-[max(16rem,calc(100dvh-16rem))] workspace:overflow-y-auto workspace:overscroll-contain px-3 py-3 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset sm:px-4 sm:py-4"
      >
        {confidence !== undefined && confidence >= 0 && confidence <= 100 && (
          <details className="mb-3 text-xs leading-5 text-slate-600">
            <summary className="w-fit cursor-pointer rounded-sm font-medium text-violet-800 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none">
              OCR confidence estimate {Math.round(confidence)}%
            </summary>
            <p className="mt-1">
              This score reflects how confident Tesseract.js is in the text it
              recognized. The text may still contain errors.
            </p>
          </details>
        )}
        {text ? (
          <div
            dir="auto"
            className="text-start text-sm leading-relaxed wrap-anywhere whitespace-break-spaces text-neutral-900 sm:text-base"
          >
            {text}
          </div>
        ) : (
          <p className="text-sm leading-6 text-neutral-700">
            {page.status === PDF_PAGE_STATUS.FAILED
              ? PDF_EXTRACTION_MESSAGES.PAGE_FAILED
              : 'This page has no extractable text.'}
          </p>
        )}
      </div>
    </div>
  )
}
