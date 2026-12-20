import { useCallback, type Ref, type RefObject } from 'react'
import {
  PDF_EXTRACTION_MESSAGES,
  PDF_EXTRACTION_STAGE,
  PDF_PROCESSING_ERRORS,
  PDF_PROCESSING_STATUS,
} from '@/constants/pdf'
import { PdfProcessingProgress } from '@/features/pdf/components/pdf-processing-progress'
import type { PdfProcessingState } from '@/types/pdf'

function getStatusMessage(state: PdfProcessingState): string {
  switch (state.status) {
    case PDF_PROCESSING_STATUS.IDLE:
      return ''
    case PDF_PROCESSING_STATUS.VALIDATING:
      return 'Validating PDF…'
    case PDF_PROCESSING_STATUS.EXTRACTING: {
      if (state.stage === PDF_EXTRACTION_STAGE.COMPLETE) {
        return 'Finishing extraction…'
      }

      // Announce the first OCR page's milestones once per document.
      if (!state.completedPages.some((page) => page.method === 'ocr')) {
        const pageNumber = state.completedPages.length + 1
        switch (state.stage) {
          case PDF_EXTRACTION_STAGE.OCR_INITIALIZING:
            return `Initializing OCR for page ${pageNumber}…`
          case PDF_EXTRACTION_STAGE.OCR_PREPARING:
            return `Preparing page ${pageNumber} for OCR…`
          case PDF_EXTRACTION_STAGE.OCR_RECOGNIZING:
            return `Recognizing text with OCR on page ${pageNumber}…`
        }
      }

      return 'Extracting text from PDF…'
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
  actionButtonRef,
  progressRef,
  onCancel,
  onRetry,
  restoreFocus,
}: {
  state: PdfProcessingState
  actionButtonRef: RefObject<HTMLButtonElement | null>
  progressRef: Ref<HTMLElement>
  onCancel: () => void
  onRetry: () => void
  restoreFocus: () => void
}) {
  const validating = state.status === PDF_PROCESSING_STATUS.VALIDATING
  const extracting = state.status === PDF_PROCESSING_STATUS.EXTRACTING
  const failed = state.status === PDF_PROCESSING_STATUS.FAILED
  const announceCompletionOnly =
    state.status === PDF_PROCESSING_STATUS.COMPLETED && state.hasText
  const processing = validating || extracting
  const canRetry =
    failed ||
    state.status === PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED ||
    state.status === PDF_PROCESSING_STATUS.CANCELLED

  const actionRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button) return
      actionButtonRef.current = button
      return () => {
        actionButtonRef.current = null
        // Return focus to the upload area when the focused action goes away.
        if (button === document.activeElement) restoreFocus()
      }
    },
    [actionButtonRef, restoreFocus],
  )

  return (
    <div
      className={
        state.status === PDF_PROCESSING_STATUS.IDLE || announceCompletionOnly
          ? undefined
          : 'mt-3'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <p
          role="status"
          className={
            announceCompletionOnly
              ? 'sr-only'
              : `text-sm ${failed ? 'text-red-700' : 'text-slate-700'}`
          }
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
        <PdfProcessingProgress ref={progressRef} progress={state} />
      )}
    </div>
  )
}
