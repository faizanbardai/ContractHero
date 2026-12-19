import type { PDFDocumentProxy, PDFWorker } from 'pdfjs-dist'
import type { PDFDocumentLoadingTask } from 'pdfjs-dist/types/src/display/api'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { pdfFile } from '../../test/fixtures/pdfs'
import { TestWorker } from '../../test/fixtures/test-worker'
import { processPdf } from './process-pdf'
import { withPdfDocument } from './with-pdf-document'

const pdfjs = vi.hoisted(() => ({
  create: vi.fn<typeof import('pdfjs-dist').PDFWorker.create>(),
  getDocument: vi.fn<typeof import('pdfjs-dist').getDocument>(),
}))
vi.mock('pdfjs-dist', () => ({
  PDFWorker: { create: pdfjs.create },
  VerbosityLevel: { ERRORS: 0 },
  getDocument: pdfjs.getDocument,
}))

let worker: TestWorker
const destroyWorker = vi.fn()

beforeEach(() => {
  worker = new TestWorker()
  destroyWorker.mockReset()
  pdfjs.create
    .mockReset()
    .mockReturnValue({ destroy: destroyWorker } as unknown as PDFWorker)
  pdfjs.getDocument.mockReset()
  vi.stubGlobal(
    'Worker',
    vi.fn(function () {
      return worker
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function loadingTask(promise: Promise<PDFDocumentProxy>) {
  const task = {
    promise,
    destroy: vi
      .fn<PDFDocumentLoadingTask['destroy']>()
      .mockResolvedValue(undefined),
  }
  const started = Promise.withResolvers<void>()
  pdfjs.getDocument.mockImplementationOnce(() => {
    started.resolve()
    return task as unknown as PDFDocumentLoadingTask
  })
  return { task, started: started.promise }
}

test.each([
  [
    'wrapped format failure',
    { name: 'UnknownErrorException', details: 'FormatError: invalid catalog' },
    'CORRUPTED_PDF',
  ],
  ['missing document', { name: 'MissingPDFException' }, 'CORRUPTED_PDF'],
  ['direct format failure', { name: 'FormatError' }, 'CORRUPTED_PDF'],
  [
    'unknown loading failure',
    new Error('Unusable worker transport'),
    'DOCUMENT_FAILED',
  ],
  [
    'non-object loading failure',
    'Unusable worker transport',
    'DOCUMENT_FAILED',
  ],
])(
  'maps %s and frees the loading task and workers',
  async (_, reason, error) => {
    const { promise, reject } = Promise.withResolvers<PDFDocumentProxy>()
    const { task, started } = loadingTask(promise)
    const progress = vi.fn()
    const result = processPdf(pdfFile(), new AbortController().signal, progress)
    await started
    reject(reason)

    await expect(result).resolves.toEqual({ status: 'failed', error })
    expect(task.destroy).toHaveBeenCalledOnce()
    expect(destroyWorker).toHaveBeenCalledOnce()
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(progress).not.toHaveBeenCalled()
  },
)

test('reports file-read errors before initializing the PDF.js worker', async () => {
  vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementation(() => {
    throw new DOMException('Unreadable file', 'NotReadableError')
  })
  await expect(
    processPdf(pdfFile(), new AbortController().signal, vi.fn()),
  ).resolves.toEqual({
    status: 'failed',
    error: 'PROCESSING_FAILED',
  })
  expect(Worker).not.toHaveBeenCalled()
})

test('reports browser worker construction failure', async () => {
  vi.mocked(Worker).mockImplementationOnce(function () {
    throw new Error('Worker blocked')
  })
  await expect(
    processPdf(pdfFile(), new AbortController().signal, vi.fn()),
  ).resolves.toEqual({
    status: 'failed',
    error: 'WORKER_FAILED',
  })
  expect(pdfjs.create).not.toHaveBeenCalled()
})

test('terminates the browser worker when PDF.js fails to adopt its port', async () => {
  pdfjs.create.mockImplementationOnce(() => {
    throw new Error('Port unavailable')
  })
  await expect(
    processPdf(pdfFile(), new AbortController().signal, vi.fn()),
  ).resolves.toEqual({
    status: 'failed',
    error: 'WORKER_FAILED',
  })
  expect(pdfjs.getDocument).not.toHaveBeenCalled()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('aborts a pending document load and never calls the processing operation', async () => {
  const pending = Promise.withResolvers<PDFDocumentProxy>()
  const { task, started } = loadingTask(pending.promise)
  const controller = new AbortController()
  const operation = vi.fn()
  const result = withPdfDocument(pdfFile(), controller.signal, operation)
  await started
  controller.abort()

  await expect(result).rejects.toBe(controller.signal.reason)
  pending.reject(new Error('Late load failure'))
  expect(operation).not.toHaveBeenCalled()
  expect(task.destroy).toHaveBeenCalledOnce()
  expect(destroyWorker).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('reports a worker transport failure even if loading and task destruction hang', async () => {
  const pending = Promise.withResolvers<PDFDocumentProxy>()
  const { task, started } = loadingTask(pending.promise)
  task.destroy.mockReturnValue(new Promise(() => {}))
  const result = processPdf(pdfFile(), new AbortController().signal, vi.fn())
  await started
  const event = new Event('messageerror', { cancelable: true })
  worker.dispatchEvent(event)

  await expect(result).resolves.toEqual({
    status: 'failed',
    error: 'WORKER_FAILED',
  })
  expect(event.defaultPrevented).toBe(true)
  expect(task.destroy).toHaveBeenCalledOnce()
  expect(destroyWorker).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
  const later = new Event('messageerror', { cancelable: true })
  worker.dispatchEvent(later)
  expect(later.defaultPrevented).toBe(false)
})

test('releases the workers when the loading task refuses to destroy itself', async () => {
  const { task } = loadingTask(Promise.resolve({} as PDFDocumentProxy))
  task.destroy.mockRejectedValue(new Error('Teardown failed'))
  const result = withPdfDocument(
    pdfFile(),
    new AbortController().signal,
    async () => 'processed',
  )

  await expect(result).resolves.toBe('processed')
  expect(task.destroy).toHaveBeenCalledOnce()
  expect(destroyWorker).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('bounds how long a cancelled request waits for unresponsive PDF.js teardown', async () => {
  const pending = Promise.withResolvers<PDFDocumentProxy>()
  const { task, started } = loadingTask(pending.promise)
  const destroying = Promise.withResolvers<void>()
  task.destroy.mockImplementation(() => {
    destroying.resolve()
    return new Promise(() => {})
  })
  const controller = new AbortController()
  const result = withPdfDocument(pdfFile(), controller.signal, vi.fn())
  await started
  vi.useFakeTimers()
  controller.abort()
  const rejected = expect(result).rejects.toBe(controller.signal.reason)
  await destroying.promise
  await vi.advanceTimersByTimeAsync(999)
  expect(worker.terminate).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  await rejected
  expect(destroyWorker).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})
