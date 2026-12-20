import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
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
  const { status } = state
  const validating = status === PDF_PROCESSING_STATUS.VALIDATING
  const extracting = status === PDF_PROCESSING_STATUS.EXTRACTING
  const failed = status === PDF_PROCESSING_STATUS.FAILED
  const partial = status === PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED
  const announceCompletionOnly =
    status === PDF_PROCESSING_STATUS.COMPLETED && state.hasText
  const processing = validating || extracting
  const canRetry =
    failed || partial || status === PDF_PROCESSING_STATUS.CANCELLED
  const visible =
    status !== PDF_PROCESSING_STATUS.IDLE && !announceCompletionOnly
  const StatusIcon = failed ? CircleAlert : partial ? TriangleAlert : Info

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
    <div className={visible ? 'mt-3' : undefined}>
      <div
        className={`flex items-center justify-between gap-2 ${
          failed
            ? 'bg-danger-soft text-danger rounded-md p-2'
            : partial
              ? 'bg-warning-soft text-warning rounded-md p-2'
              : 'text-muted'
        }`}
      >
        <p
          role="status"
          className={
            !visible ? 'sr-only' : 'flex items-start gap-2 text-sm leading-5'
          }
        >
          {visible && !processing && (
            <StatusIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          {getStatusMessage(state)}
        </p>
        {(processing || canRetry) && (
          <button
            ref={actionRef}
            type="button"
            onClick={processing ? onCancel : onRetry}
            className="button button-outline text-foreground"
          >
            {processing ? 'Cancel' : 'Retry'}
          </button>
        )}
      </div>

      {validating && (
        <progress
          aria-label="PDF validation"
          className="accent-primary mt-2 block h-1.5 w-full"
        />
      )}
      {extracting && (
        <PdfProcessingProgress ref={progressRef} progress={state} />
      )}
    </div>
  )
}
