import type { PDFDocumentProxy, PDFWorker } from 'pdfjs-dist'
import type { PDFDocumentLoadingTask } from 'pdfjs-dist/types/src/display/api'
import { OCR_CONFIG } from '@/constants/ocr'
import { readPdfBytes } from './read-pdf-bytes'

const WORKER_SHUTDOWN_TIMEOUT_MS = 1000

export class PdfDocumentError extends Error {
  constructor(
    readonly code:
      | 'WORKER_FAILED'
      | 'DOCUMENT_FAILED'
      | 'PASSWORD_PROTECTED'
      | 'CORRUPTED_PDF',
  ) {
    super(code)
  }
}

function documentLoadError(error: unknown): PdfDocumentError {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    if (error.name === 'PasswordException') {
      return new PdfDocumentError('PASSWORD_PROTECTED')
    }

    // PDF.js wraps some parser errors in a worker exception.
    const isWrappedFormatError =
      error.name === 'UnknownErrorException' &&
      'details' in error &&
      typeof error.details === 'string' &&
      /^FormatError(?::|$)/.test(error.details)

    if (
      error.name === 'InvalidPDFException' ||
      error.name === 'FormatError' ||
      error.name === 'MissingPDFException' ||
      isWrappedFormatError
    ) {
      return new PdfDocumentError('CORRUPTED_PDF')
    }
  }
  return new PdfDocumentError('DOCUMENT_FAILED')
}

async function destroyLoadingTask(
  task: PDFDocumentLoadingTask,
  workerFailed: Promise<void>,
) {
  let timeout: ReturnType<typeof setTimeout> | undefined
  const shutdownDeadline = new Promise<void>((resolve) => {
    timeout = setTimeout(resolve, WORKER_SHUTDOWN_TIMEOUT_MS)
  })

  try {
    // Bound the wait for graceful shutdown so a stuck worker cannot block retry.
    await Promise.race([task.destroy(), workerFailed, shutdownDeadline])
  } catch {
    // The owner terminates the worker if its teardown fails.
  } finally {
    clearTimeout(timeout)
  }
}

export async function withPdfDocument<T>(
  file: File,
  signal: AbortSignal,
  process: (
    document: PDFDocumentProxy,
    signal: AbortSignal,
    browserWorker: Worker,
  ) => Promise<T>,
): Promise<T> {
  const data = await readPdfBytes(file, signal)
  signal.throwIfAborted()

  let pdfjs: typeof import('pdfjs-dist')
  let browserWorker: Worker
  try {
    pdfjs = await import('pdfjs-dist')
    signal.throwIfAborted()
    const workerUrl = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    )
    browserWorker = new Worker(workerUrl, { type: 'module' })
  } catch {
    signal.throwIfAborted()
    throw new PdfDocumentError('WORKER_FAILED')
  }

  // Stop waiting for PDF.js if the user cancels or the worker fails.
  const workerFailure = new AbortController()
  const documentSignal = AbortSignal.any([signal, workerFailure.signal])
  const { promise: interrupted, reject } = Promise.withResolvers<never>()
  const { promise: workerFailed, resolve: reportWorkerFailure } =
    Promise.withResolvers<void>()
  const interrupt = () => reject(documentSignal.reason)
  const handleWorkerError = (event: Event) => {
    event.preventDefault()
    workerFailure.abort(new PdfDocumentError('WORKER_FAILED'))
    reportWorkerFailure()
  }
  documentSignal.addEventListener('abort', interrupt, { once: true })
  browserWorker.addEventListener('error', handleWorkerError)
  browserWorker.addEventListener('messageerror', handleWorkerError)

  let worker: PDFWorker | undefined
  let loadingTask: PDFDocumentLoadingTask | undefined
  try {
    const verbosity = pdfjs.VerbosityLevel.ERRORS
    try {
      worker = pdfjs.PDFWorker.create({ port: browserWorker, verbosity })
    } catch {
      throw new PdfDocumentError('WORKER_FAILED')
    }

    let document: PDFDocumentProxy
    try {
      loadingTask = pdfjs.getDocument({
        data,
        worker,
        cMapUrl: '/pdfjs/cmaps/',
        iccUrl: '/pdfjs/iccs/',
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        wasmUrl: '/pdfjs/wasm/',
        maxImageSize: OCR_CONFIG.maxSourceImagePixels,
        canvasMaxAreaInBytes: OCR_CONFIG.maxCanvasPixels * 4,
        disableWorkerRendering: true,
        stopAtErrors: true,
        verbosity,
      })
      document = await Promise.race([loadingTask.promise, interrupted])
      documentSignal.throwIfAborted()
    } catch (error) {
      documentSignal.throwIfAborted()
      throw documentLoadError(error)
    }
    return await Promise.race([
      process(document, documentSignal, browserWorker),
      interrupted,
    ])
  } finally {
    try {
      if (loadingTask) {
        await destroyLoadingTask(loadingTask, workerFailed)
      }
    } finally {
      documentSignal.removeEventListener('abort', interrupt)
      browserWorker.removeEventListener('error', handleWorkerError)
      browserWorker.removeEventListener('messageerror', handleWorkerError)
      try {
        worker?.destroy()
      } finally {
        browserWorker.terminate()
      }
    }
  }
}
