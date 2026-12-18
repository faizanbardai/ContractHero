import { useId } from 'react'
import { getPdfExtractionSummary } from '@/helpers/get-pdf-extraction-summary'
import type { PdfExtractionResultsProps } from '@/types/pdf'
import { PdfPageResult } from './pdf-page-result'

export function PdfExtractionResults({
  fileName,
  pageCount,
  result,
}: PdfExtractionResultsProps) {
  const headingId = useId()
  const { pages, counts, message } = getPdfExtractionSummary(result)

  const stats = [{ label: 'Total pages', value: pageCount }]
  if (result.status === 'completed') {
    stats.push(
      { label: 'Pages with text', value: counts.extracted },
      { label: 'Pages without text', value: counts['no-text'] },
    )
    if (counts.failed) {
      stats.push({ label: 'Failed pages', value: counts.failed })
    }
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-bold text-slate-900">
        Extraction results
      </h2>
      <p dir="auto" className="mt-1 text-start wrap-anywhere text-slate-700">
        {fileName}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(7rem,1fr))]">
        {stats.map(({ label, value }) => (
          <div key={label} className="rounded-lg bg-slate-100 px-3 py-2.5">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {message && (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
          {message}
        </p>
      )}

      {pages.length > 0 && (
        <ol role="list" className="mt-5 space-y-4 sm:mt-6">
          {pages.map((page) => (
            <li key={page.pageNumber}>
              <PdfPageResult page={page} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
