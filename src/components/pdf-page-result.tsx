import type { PdfPageExtractionResult } from '@/types/pdf'

export function PdfPageResult({ page }: { page: PdfPageExtractionResult }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 sm:px-5">
        Page {page.pageNumber}
      </h3>
      <div className="px-4 py-4 sm:px-5">
        {page.status === 'extracted' ? (
          <div
            dir="auto"
            className="text-start text-sm leading-6 wrap-anywhere whitespace-break-spaces text-slate-800 sm:text-base"
          >
            {page.text}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-700">
            {page.status === 'no-text'
              ? 'This page has no extractable text.'
              : 'We could not extract text from this page.'}
          </p>
        )}
      </div>
    </div>
  )
}
