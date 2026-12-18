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

// Keep the list stable while only the current OCR percentage changes.
const PdfProgressPageList = memo(function PdfProgressPageList({
  pageCount,
  completedPages,
}: Pick<PdfExtractionProgress, 'pageCount' | 'completedPages'>) {
  return (
    <div
      role="region"
      aria-label="Page extraction status"
      tabIndex={pageCount > 5 ? 0 : undefined}
      className="mt-4 max-h-48 overflow-y-auto rounded-md focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
    >
      <ol role="list" className="divide-y divide-slate-100">
        {Array.from({ length: pageCount }, (_, index) => {
          const page = completedPages[index]
          const active = index === completedPages.length

          return (
            <li
              key={index + 1}
              aria-current={active ? 'step' : undefined}
              className="flex items-center justify-between gap-2 px-1 py-2 text-sm text-slate-800"
            >
              <span>Page {index + 1}</span>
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
        className="mt-2 block h-2.5 w-full appearance-none overflow-hidden rounded-full bg-slate-100 [&::-moz-progress-bar]:bg-blue-600 [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-blue-600"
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
          {(initializing || recognizing) && (
            <div className="mt-3">
              {recognizing && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-slate-700">
                  <span>Current page recognition</span>
                  {ocrPercent !== undefined && (
                    <span
                      aria-hidden="true"
                      className="font-semibold text-violet-800 tabular-nums"
                    >
                      {ocrPercent}%
                    </span>
                  )}
                </div>
              )}
              <progress
                aria-label={`OCR ${initializing ? 'initialization' : 'recognition'} on page ${completed + 1}`}
                max={100}
                value={ocrPercent}
                className="block h-2 w-full accent-violet-600"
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
