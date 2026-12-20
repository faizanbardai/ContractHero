import { useEffect, useRef, useState } from 'react'
import { PDF_EXTRACTION_STAGE, PDF_PROCESSING_STATUS } from '@/constants/pdf'
import { processPdf } from '@/helpers/process-pdf'
import type {
  PdfExtractionProgress,
  PdfProcessingState,
  PdfRequest,
} from '@/types/pdf'

export function usePdfProcessing() {
  const [state, setState] = useState<PdfProcessingState>({
    status: PDF_PROCESSING_STATUS.IDLE,
  })
  const active = useRef<PdfRequest | null>(null)

  useEffect(() => () => active.current?.controller.abort(), [])

  function start(file: File) {
    const previous = active.current
    previous?.controller.abort()
    const controller = new AbortController()
    const { signal } = controller
    setState({ status: PDF_PROCESSING_STATUS.VALIDATING, file })

    // Keep ownership through cleanup so a retry or replacement cannot overlap it.
    const done = (previous?.done ?? Promise.resolve()).then(async () => {
      const pending: {
        frame?: number
        progress?: PdfExtractionProgress
      } = {}

      function showProgress(progress: PdfExtractionProgress) {
        if (!signal.aborted) {
          setState({
            status: PDF_PROCESSING_STATUS.EXTRACTING,
            file,
            ...progress,
          })
        }
      }

      try {
        if (signal.aborted) return
        const result = await processPdf(file, signal, (progress) => {
          if (signal.aborted) return
          // Show the first extraction update immediately, then batch by frame.
          if (
            progress.completedPages.length === 0 &&
            progress.stage === PDF_EXTRACTION_STAGE.EMBEDDED
          ) {
            showProgress(progress)
            return
          }

          pending.progress = progress
          pending.frame ??= requestAnimationFrame(() => {
            pending.frame = undefined
            if (pending.progress) showProgress(pending.progress)
          })
        })
        if (!signal.aborted) setState({ file, ...result })
      } catch {
        if (!signal.aborted) {
          setState({
            status: PDF_PROCESSING_STATUS.FAILED,
            file,
            error: 'PROCESSING_FAILED',
          })
        }
      } finally {
        // A queued progress update must not overwrite the final state.
        if (pending.frame !== undefined) cancelAnimationFrame(pending.frame)
        if (active.current?.controller === controller) active.current = null
      }
    })
    active.current = { file, controller, done }
  }

  function cancel() {
    const request = active.current
    if (!request || request.controller.signal.aborted) return
    request.controller.abort()
    setState({ status: PDF_PROCESSING_STATUS.CANCELLED, file: request.file })
  }

  function retry() {
    if (active.current && !active.current.controller.signal.aborted) return
    if (
      state.status === PDF_PROCESSING_STATUS.FAILED ||
      state.status === PDF_PROCESSING_STATUS.CANCELLED ||
      state.status === PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED
    ) {
      start(state.file)
    }
  }

  function reset() {
    active.current?.controller.abort()
    setState({ status: PDF_PROCESSING_STATUS.IDLE })
  }

  return { state, start, cancel, retry, reset }
}
