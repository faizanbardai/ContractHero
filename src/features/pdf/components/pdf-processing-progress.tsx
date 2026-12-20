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
  'block h-1.5 w-full appearance-none overflow-hidden rounded-sm bg-subtle accent-primary indeterminate:appearance-auto forced-colors:appearance-auto [&::-moz-progress-bar]:bg-current [&::-webkit-progress-bar]:bg-subtle [&::-webkit-progress-value]:bg-current'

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
      className="border-divider mt-3 max-h-48 overflow-y-auto border-t focus-visible:-outline-offset-2"
    >
      <ol role="list" className="divide-divider divide-y">
        {pageNumbers.map((pageNumber) => {
          const page = completedPages[pageNumber - 1]
          const active = pageNumber === activePage

          return (
            <li
              key={pageNumber}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center justify-between gap-2 px-2 py-2 text-sm ${active ? 'bg-accent-soft sticky top-0 z-10' : ''}`}
            >
              <span>Page {pageNumber}</span>
              {page ? (
                <PdfExtractionStatusBadge
                  indicator={getPageExtractionCategory(page)}
                />
              ) : active ? (
                <PdfExtractionStatusBadge indicator="processing" />
              ) : (
                <span className="text-muted text-xs">Pending</span>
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
      className="border-divider bg-surface mt-2 rounded-md border p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={headingId} className="text-sm font-semibold">
          Document progress
        </h2>
        <span
          aria-hidden="true"
          className="text-accent text-sm font-semibold tabular-nums"
        >
          {percentage}%
        </span>
      </div>
      <progress
        aria-labelledby={headingId}
        aria-valuetext={`${completed} of ${pageCount} pages processed`}
        max={pageCount}
        value={completed}
        className={`${progressBarClassName} text-primary mt-2`}
      />
      <p className="text-muted mt-2 text-sm tabular-nums">
        {completed} of {pageCount} pages processed
      </p>

      {currentStage ? (
        <div className="border-divider mt-3 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="text-sm font-medium">{currentStage.label}</h3>
            {ocrActive && <PdfExtractionStatusBadge indicator="ocr" />}
          </div>
          <p className="text-muted mt-1 text-sm">
            Page {completed + 1} of {pageCount}
          </p>
          {keepOcrSpace && (
            <div
              aria-hidden={ocrActive ? undefined : true}
              className={ocrActive ? 'mt-3' : 'invisible mt-3'}
            >
              <div className="text-muted flex items-center justify-between gap-x-3 text-xs">
                <span>Current page recognition</span>
                <span
                  aria-hidden="true"
                  className="text-accent w-[4ch] shrink-0 text-right font-semibold tabular-nums"
                >
                  {ocrPercent === undefined ? null : `${ocrPercent}%`}
                </span>
              </div>
              <progress
                aria-label={`OCR ${ocrStage} on page ${completed + 1}`}
                max={100}
                value={ocrPercent}
                className={`${progressBarClassName} text-primary mt-1`}
              />
            </div>
          )}
        </div>
      ) : (
        <p className="text-muted mt-2 text-sm">Finishing extraction…</p>
      )}

      <PdfProgressPageList
        pageCount={pageCount}
        completedPages={completedPages}
      />
    </section>
  )
}
