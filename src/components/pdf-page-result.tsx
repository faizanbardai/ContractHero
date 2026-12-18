import { PDF_EXTRACTION_MESSAGES, PDF_PAGE_STATUS } from '@/constants/pdf'
import { getPdfPageText } from '@/helpers/pdf-text-export'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { CopyTextButton } from './copy-text-button'

export function PdfPageResult({
  page,
  canCopy,
}: {
  page: PdfPageExtractionResult
  canCopy: boolean
}) {
  const text = getPdfPageText(page)

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 bg-neutral-50 px-3 py-1 sm:px-4">
        <h3 className="text-base font-semibold text-neutral-950">
          Page {page.pageNumber}
        </h3>
        {canCopy && text && (
          <CopyTextButton
            label="Copy page"
            accessibleLabel={`Copy page ${page.pageNumber}`}
            text={text}
            variant="ghost"
          />
        )}
      </div>
      <div className="px-3 py-3 sm:px-4 sm:py-4">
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
