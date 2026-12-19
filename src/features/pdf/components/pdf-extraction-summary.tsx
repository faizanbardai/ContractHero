import { memo, useId } from 'react'
import { PDF_PAGE_STATUS } from '@/constants/pdf'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { getExtractionStatistics } from '../utils/get-extraction-statistics'
import { PdfExtractionStatusBadge } from './pdf-extraction-status-badge'

const categories = [
  'embedded',
  'ocr',
  PDF_PAGE_STATUS.NO_TEXT,
  PDF_PAGE_STATUS.FAILED,
] as const

export const PdfExtractionSummary = memo(function PdfExtractionSummary({
  pages,
}: {
  pages: readonly PdfPageExtractionResult[]
}) {
  const headingId = useId()
  const counts = getExtractionStatistics(pages)

  return (
    <section
      aria-labelledby={headingId}
      className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 sm:mt-3 sm:p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-sm font-semibold text-slate-900">
          Extraction summary
        </h2>
        <p className="text-xs text-slate-600">
          <strong className="font-semibold text-slate-900 tabular-nums">
            {pages.length}
          </strong>{' '}
          total {pages.length === 1 ? 'page' : 'pages'}
        </p>
      </div>
      <dl className="workspace:grid-cols-2 mt-1.5 grid grid-cols-2 gap-1.5 sm:mt-2 sm:grid-cols-4 sm:gap-2">
        {categories.map((category) => (
          <div
            key={category}
            className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-1 sm:px-2 sm:py-1.5"
          >
            <dt>
              <PdfExtractionStatusBadge indicator={category} />
            </dt>
            <dd className="text-sm font-semibold text-slate-900 tabular-nums">
              {counts[category]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs leading-4 text-slate-600 sm:leading-5">
        PDF.js reads embedded text. Tesseract.js uses OCR to read page images.
      </p>
    </section>
  )
})
