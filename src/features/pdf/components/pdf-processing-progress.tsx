import { memo, useId, type Ref } from 'react'
import { PDF_EXTRACTION_STAGE } from '@/constants/pdf'
import type { PdfExtractionProgress } from '@/types/pdf'
import { getPageExtractionCategory } from '../utils/get-extraction-statistics'
import { PdfExtractionStatusBadge } from './pdf-extraction-status-badge'

const stageDetails = {
  [PDF_EXTRACTION_STAGE.EMBEDDED]: {
    label: 'Reading embedded text',
    method: 'embedded',
  },
  [PDF_EXTRACTION_STAGE.OCR_INITIALIZING]: {
    label: 'Initializing OCR',
    method: 'ocr',
  },
  [PDF_EXTRACTION_STAGE.OCR_PREPARING]: {
    label: 'Preparing page image',
    method: 'ocr',
  },
  [PDF_EXTRACTION_STAGE.OCR_RECOGNIZING]: {
    label: 'Recognizing text',
    method: 'ocr',
  },
} as const

const progressBarClassName =
  'block h-2.5 w-full appearance-none overflow-hidden rounded-full bg-slate-100 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-current [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-current forced-colors:appearance-auto'

// Progress updates for the same page share a completed-pages snapshot.
// Memoizing the list lets it skip renders when only the OCR percentage changes.
const PdfProgressPageList = memo(function PdfProgressPageList({
  pageCount,
  completedPages,
}: Pick<PdfExtractionProgress, 'pageCount' | 'completedPages'>) {
  const activePage = completedPages.length + 1
  // Show the active page first, then recent completions, then upcoming pages.
  const pageNumbers = [
    ...(activePage <= pageCount ? [activePage] : []),
    ...completedPages.map(({ pageNumber }) => pageNumber).reverse(),
    ...Array.from(
      { length: pageCount - activePage },
      (_, index) => activePage + index + 1,
    ),
  ]

  return (
    <div
      role="region"
      aria-label="Page extraction status"
      tabIndex={pageCount > 5 ? 0 : undefined}
      className="mt-4 max-h-48 overflow-y-auto rounded-md focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
    >
      <ol role="list" className="divide-y divide-slate-100">
        {pageNumbers.map((pageNumber) => {
          const page = completedPages[pageNumber - 1]
          const active = pageNumber === activePage

          return (
            <li
              key={pageNumber}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center justify-between gap-2 px-1 py-2 text-sm text-slate-800 ${active ? 'sticky top-0 z-10 bg-blue-50' : ''}`}
            >
              <span>Page {pageNumber}</span>
              {page ? (
                <PdfExtractionStatusBadge
                  indicator={getPageExtractionCategory(page)}
                />
              ) : active ? (
                <PdfExtractionStatusBadge indicator="processing" />
              ) : (
                <span className="text-xs text-slate-600">Pending</span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
})

export function PdfProcessingProgress({
  progress,
  ref,
}: {
  progress: PdfExtractionProgress
  ref: Ref<HTMLElement>
}) {
  const headingId = useId()
  const { completedPages, pageCount, stage } = progress
  const completed = completedPages.length
  const percentage = Math.floor((completed * 100) / pageCount)
  const currentStage =
    stage === PDF_EXTRACTION_STAGE.COMPLETE ? null : stageDetails[stage]
  const recognizing = stage === PDF_EXTRACTION_STAGE.OCR_RECOGNIZING
  const initializing = stage === PDF_EXTRACTION_STAGE.OCR_INITIALIZING
  const ocrPercent = recognizing ? progress.ocrPercent : undefined
  const ocrActive = currentStage?.method === 'ocr'
  // Keep the space while checking the next page for embedded text.
  const keepOcrSpace =
    ocrActive ||
    (stage === PDF_EXTRACTION_STAGE.EMBEDDED &&
      completedPages.some((page) => page.method === 'ocr'))
  const ocrStage = initializing
    ? 'initialization'
    : recognizing
      ? 'recognition'
      : 'preparation'

  return (
    <section
      ref={ref}
      aria-labelledby={headingId}
      className="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Document progress
        </h2>
        <span
          aria-hidden="true"
          className="text-lg font-semibold text-blue-700 tabular-nums"
        >
          {percentage}%
        </span>
      </div>
      <progress
        aria-labelledby={headingId}
        aria-valuetext={`${completed} of ${pageCount} pages processed`}
        max={pageCount}
        value={completed}
        className={`${progressBarClassName} mt-2 text-blue-600`}
      />
      <p className="mt-2 text-sm text-slate-600 tabular-nums">
        {completed} of {pageCount} pages processed
      </p>

      {currentStage ? (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              {currentStage.label}
            </h3>
            <PdfExtractionStatusBadge indicator={currentStage.method} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Page {completed + 1} of {pageCount}
            {currentStage.method === 'ocr' && ' · Tesseract.js'}
          </p>
          {keepOcrSpace && (
            <div
              aria-hidden={ocrActive ? undefined : true}
              className={ocrActive ? 'mt-3' : 'invisible mt-3'}
            >
              <div className="flex items-center justify-between gap-x-3 text-xs text-slate-700">
                <span>Current page recognition</span>
                <span
                  aria-hidden="true"
                  className="w-[4ch] shrink-0 text-right font-semibold text-violet-800 tabular-nums"
                >
                  {ocrPercent === undefined ? null : `${ocrPercent}%`}
                </span>
              </div>
              <progress
                aria-label={`OCR ${ocrStage} on page ${completed + 1}`}
                max={100}
                value={ocrPercent}
                className={`${progressBarClassName} mt-1 text-violet-600`}
              />
            </div>
          )}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-700">Finishing extraction…</p>
      )}

      <PdfProgressPageList
        pageCount={pageCount}
        completedPages={completedPages}
      />
    </section>
  )
}
