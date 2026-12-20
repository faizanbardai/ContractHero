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
    <section aria-labelledby={headingId} className="mt-3 shrink-0 px-2">
      <h2 id={headingId} className="text-sm font-semibold">
        Extraction summary
      </h2>
      <dl className="before:bg-divider relative mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:w-px">
        {categories.map((category) => (
          <div
            key={category}
            className="flex items-center justify-between gap-1"
          >
            <dt className="min-w-0">
              <PdfExtractionStatusBadge indicator={category} />
            </dt>
            <dd className="shrink-0 text-sm font-medium tabular-nums">
              {counts[category]}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
})
