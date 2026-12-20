import type { LoggerMessage, Page } from 'tesseract.js'
import { OCR_CONFIG } from '@/constants/ocr'

type WorkerCommand = 'load' | 'loadLanguage' | 'initialize' | 'recognize' | 'FS'

type WorkerResponse = { jobId: string } & (
  | { status: 'progress'; data: LoggerMessage }
  | { status: 'resolve'; data: unknown }
  | { status: 'reject'; data: unknown }
)

/**
 * Use the pinned Tesseract.js worker protocol so cancellation can terminate
 * the worker while it loads the engine or language model.
 */
export async function createOcrSession(signal: AbortSignal) {
  signal.throwIfAborted()
  const assetUrl = new URL(OCR_CONFIG.assetPath, location.origin).href
  const worker = new Worker(`${assetUrl}/worker.min.js`)
  let closed = false
  let jobNumber = 0
  let rejectJob: ((error: unknown) => void) | undefined

  function close(reason: unknown) {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', dispose)
    worker.removeEventListener('error', handleWorkerError)
    worker.removeEventListener('messageerror', handleWorkerError)
    worker.terminate()
    rejectJob?.(reason)
  }

  function dispose() {
    close(signal.aborted ? signal.reason : new Error('OCR worker closed'))
  }

  function handleWorkerError(event: Event) {
    event.preventDefault()
    dispose()
  }

  signal.addEventListener('abort', dispose, { once: true })
  worker.addEventListener('error', handleWorkerError)
  worker.addEventListener('messageerror', handleWorkerError)

  function throwIfUnavailable() {
    signal.throwIfAborted()
    if (closed) throw new Error('OCR worker closed')
  }

  // The extraction pipeline awaits each job before submitting the next one.
  async function runJob<Result = void>(
    action: WorkerCommand,
    payload: object,
    transfer: Transferable[] = [],
    onProgress?: (progress: number) => void,
  ) {
    throwIfUnavailable()

    const jobId = String(++jobNumber)
    const { promise, resolve, reject } = Promise.withResolvers<Result>()
    const receive = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.jobId !== jobId) return
      switch (data.status) {
        case 'resolve':
          resolve(data.data as Result)
          break
        case 'reject':
          reject(new Error('OCR job failed'))
          break
        case 'progress':
          if (
            data.data.status === 'recognizing text' &&
            data.data.progress >= 0 &&
            data.data.progress <= 1 &&
            !signal.aborted
          ) {
            onProgress?.(data.data.progress)
          }
          break
      }
    }

    rejectJob = reject
    worker.addEventListener('message', receive)
    // Shut down stalled OCR without blocking embedded extraction on later pages.
    const timeout = setTimeout(() => {
      close(new Error('OCR job timed out'))
    }, OCR_CONFIG.jobTimeoutMs)
    try {
      worker.postMessage({ workerId: 'ocr', jobId, action, payload }, transfer)
      return await promise
    } finally {
      clearTimeout(timeout)
      worker.removeEventListener('message', receive)
      rejectJob = undefined
    }
  }

  try {
    await runJob('load', {
      options: { corePath: `${assetUrl}/core`, lstmOnly: true },
    })
    await runJob('loadLanguage', {
      langs: OCR_CONFIG.languages,
      options: { langPath: `${assetUrl}/lang`, cacheMethod: 'none' },
    })
    await runJob('initialize', { langs: OCR_CONFIG.languages, oem: 1 }) // LSTM_ONLY
  } catch (error) {
    dispose()
    throw error
  }

  return {
    dispose,
    async recognize(
      prepareImage: () => Promise<{
        image: Uint8Array<ArrayBuffer>
        dpi: number
      }>,
      onProgress: (progress?: number) => void,
    ) {
      throwIfUnavailable()
      const { image, dpi } = await prepareImage()
      throwIfUnavailable()
      onProgress()
      try {
        const { text, confidence } = await runJob<
          Pick<Page, 'text' | 'confidence'>
        >(
          'recognize',
          {
            image,
            options: {
              tessedit_pageseg_mode: '3',
              user_defined_dpi: String(dpi),
            }, // AUTO
            output: { text: true },
          },
          // Transfer the PNG buffer to the worker without copying it.
          [image.buffer],
          onProgress,
        )
        return {
          text,
          confidence: Number.isFinite(confidence) ? confidence : undefined,
        }
      } finally {
        if (!closed) {
          // Clear Tesseract's temporary input even after a failed job.
          // Discard the worker if cleanup fails.
          await runJob('FS', {
            method: 'writeFile',
            args: ['/input', new Uint8Array(0)],
          }).catch(dispose)
        }
        signal.throwIfAborted()
      }
    },
  }
}
