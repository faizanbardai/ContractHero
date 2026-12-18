import { useId } from 'react'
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

export function PdfExtractionSummary({
  pages,
}: {
  pages: readonly PdfPageExtractionResult[]
}) {
  const headingId = useId()
  const counts = getExtractionStatistics(pages)

  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id={headingId} className="text-sm font-semibold text-slate-900">
          Extraction summary
        </h3>
        <p className="text-xs text-slate-600">
          <strong className="font-semibold text-slate-900 tabular-nums">
            {pages.length}
          </strong>{' '}
          total {pages.length === 1 ? 'page' : 'pages'}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {categories.map((category) => (
          <div
            key={category}
            className="rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3"
          >
            <dt>
              <PdfExtractionStatusBadge indicator={category} />
            </dt>
            <dd className="mt-2 text-2xl leading-none font-semibold text-slate-900 tabular-nums">
              {counts[category]}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-5 text-slate-600">
        PDF.js reads text embedded in the PDF. OCR uses Tesseract.js to
        recognize text in page images.
      </p>
    </section>
  )
}
