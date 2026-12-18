import { useCallback } from 'react'
import {
  PDF_EXTRACTION_MESSAGES,
  PDF_EXTRACTION_STAGE,
  PDF_PROCESSING_ERRORS,
  PDF_PROCESSING_STATUS,
} from '@/constants/pdf'
import type { PdfProcessingState } from '@/types/pdf'

function getStatusMessage(state: PdfProcessingState): string {
  switch (state.status) {
    case PDF_PROCESSING_STATUS.IDLE:
      return ''
    case PDF_PROCESSING_STATUS.VALIDATING:
      return 'Validating PDF…'
    case PDF_PROCESSING_STATUS.EXTRACTING:
      switch (state.stage) {
        case PDF_EXTRACTION_STAGE.EMBEDDED:
          return 'Extracting embedded text…'
        case PDF_EXTRACTION_STAGE.OCR:
          return 'Recognizing text with OCR…'
        case PDF_EXTRACTION_STAGE.COMPLETE:
          return 'Finishing extraction…'
      }
    case PDF_PROCESSING_STATUS.COMPLETED:
      return state.hasText
        ? 'Extraction complete.'
        : `Extraction complete. ${PDF_EXTRACTION_MESSAGES.NO_TEXT}`
    case PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED:
      return state.hasText
        ? PDF_EXTRACTION_MESSAGES.SOME_PAGES_FAILED
        : PDF_EXTRACTION_MESSAGES.NO_TEXT_ON_READABLE_PAGES
    case PDF_PROCESSING_STATUS.FAILED:
      return PDF_PROCESSING_ERRORS[state.error]
    case PDF_PROCESSING_STATUS.CANCELLED:
      return 'PDF processing cancelled. You can retry or choose another file.'
  }
}

export function PdfProcessingStatus({
  state,
  onCancel,
  onRetry,
  restoreFocus,
}: {
  state: PdfProcessingState
  onCancel: () => void
  onRetry: () => void
  restoreFocus: () => void
}) {
  const validating = state.status === PDF_PROCESSING_STATUS.VALIDATING
  const extracting = state.status === PDF_PROCESSING_STATUS.EXTRACTING
  const failed = state.status === PDF_PROCESSING_STATUS.FAILED
  const processing = validating || extracting
  const canRetry =
    failed ||
    state.status === PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED ||
    state.status === PDF_PROCESSING_STATUS.CANCELLED

  const actionRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button) return
      return () => {
        if (button === document.activeElement) restoreFocus()
      }
    },
    [restoreFocus],
  )

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-3">
        <p
          role="status"
          className={`text-sm ${failed ? 'text-red-700' : 'text-slate-700'}`}
        >
          {getStatusMessage(state)}
        </p>
        {(processing || canRetry) && (
          <button
            ref={actionRef}
            type="button"
            onClick={processing ? onCancel : onRetry}
            className="min-h-11 shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            {processing ? 'Cancel' : 'Retry'}
          </button>
        )}
      </div>

      {validating && (
        <progress
          aria-label="PDF validation"
          className="mt-2 block h-2 w-full accent-blue-600"
        />
      )}
      {extracting && (
        <div className="mt-2">
          <progress
            aria-label="Overall PDF processing progress"
            max={state.pageCount}
            value={state.processedPages}
            aria-valuetext={`${state.processedPages} of ${state.pageCount} pages processed`}
            className="block h-2 w-full accent-blue-600"
          />
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {state.processedPages < state.pageCount &&
              `Working on page ${state.processedPages + 1} of ${state.pageCount} · `}
            {state.processedPages} of {state.pageCount} pages processed overall
            {state.stage === PDF_EXTRACTION_STAGE.OCR &&
              state.ocrProgress !== undefined &&
              ` · OCR ${Math.round(state.ocrProgress * 100)}% complete on this page`}
          </p>
        </div>
      )}
    </div>
  )
}
