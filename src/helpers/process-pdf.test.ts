import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { TextContent } from 'pdfjs-dist/types/src/display/api'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PDF_VALIDATION_RULES } from '@/constants/pdf'
import { pdfFile, pdfFixtures } from '../../test/fixtures/pdfs'
import { TestWorker, type WorkerJob } from '../../test/fixtures/test-worker'
import { processPdf } from './process-pdf'
import { renderPdfPageImage } from './render-pdf-page-image'

const pdfjs = vi.hoisted(() => ({
  create: vi.fn<typeof import('pdfjs-dist').PDFWorker.create>(),
  getDocument: vi.fn<typeof import('pdfjs-dist').getDocument>(),
}))

vi.mock('pdfjs-dist', async () => {
  // Node's in-process PDF.js worker runs the real parser and text streams.
  const { getDocument, PDFWorker, VerbosityLevel } =
    await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.create.mockImplementation(
    () => new PDFWorker({ verbosity: VerbosityLevel.ERRORS }),
  )
  pdfjs.getDocument.mockImplementation(
    (options: Parameters<typeof getDocument>[0]) =>
      getDocument({
        ...options,
        standardFontDataUrl: undefined,
        useSystemFonts: true,
        useWorkerFetch: false,
      }),
  )
  return {
    PDFWorker: { create: pdfjs.create },
    getDocument: pdfjs.getDocument,
    VerbosityLevel,
  }
})

// Canvas and browser encoding are exercised separately in the rendering tests.
vi.mock('./render-pdf-page-image', { spy: true })

const workers: TestWorker[] = []
const recognition = vi.fn<(worker: TestWorker, job: WorkerJob) => void>()
const renderImage = vi.mocked(renderPdfPageImage)
let rejectStartupAction: string | undefined

beforeEach(() => {
  workers.length = 0
  rejectStartupAction = undefined
  pdfjs.create.mockClear()
  pdfjs.getDocument.mockClear()
  recognition.mockReset().mockImplementation((worker, job) =>
    worker.reply(job, 'resolve', {
      text: '  Scan\r\nresult  ',
      confidence: 91,
    }),
  )
  renderImage.mockReset().mockResolvedValue({
    png: new Blob([new Uint8Array([137, 80, 78, 71])]),
    dpi: 200,
  })
  vi.stubGlobal(
    'Worker',
    class extends TestWorker {
      constructor(url: URL | string) {
        super()
        workers.push(this)
        if (String(url).endsWith('/ocr/worker.min.js')) {
          this.postMessage.mockImplementation((job) => {
            if (job.action === 'recognize') recognition(this, job)
            else
              this.reply(
                job,
                job.action === rejectStartupAction ? 'reject' : 'resolve',
              )
          })
        }
      }
    },
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const signal = () => new AbortController().signal

test.each([
  [pdfFixtures.text, ['First line\nSecond line']],
  [pdfFixtures.multiPage, ['First line\nSecond line', '7']],
])(
  'extracts ordered embedded text using real PDF.js without starting OCR',
  async (fixture, text) => {
    const onProgress = vi.fn<Parameters<typeof processPdf>[2]>()
    const result = await processPdf(pdfFile(fixture), signal(), onProgress)

    expect(result).toEqual({
      status: 'completed',
      pageCount: text.length,
      hasText: true,
      pages: text.map((value, index) => ({
        pageNumber: index + 1,
        status: 'extracted',
        method: 'embedded',
        text: value,
      })),
    })
    expect(
      onProgress.mock.calls.map(([progress]) => [
        progress.stage,
        progress.completedPages.length,
      ]),
    ).toEqual([
      ...text.map((_, index) => ['embedded', index]),
      ['complete', text.length],
    ])
    expect(renderImage).not.toHaveBeenCalled()
    expect(workers).toHaveLength(1)
    expect(workers[0].terminate).toHaveBeenCalledOnce()
    const task = pdfjs.getDocument.mock.results[0].value
    expect(task.destroyed).toBe(true)
  },
)

test('reuses one OCR worker for a scanned page and a blank page in a mixed PDF', async () => {
  recognition
    .mockImplementationOnce((worker, job) => {
      for (const progress of [0.423, 0.424, 0.76]) {
        worker.reply(job, 'progress', { status: 'recognizing text', progress })
      }
      worker.reply(job, 'resolve', {
        text: '  Scan\r\nresult  ',
        confidence: 91,
      })
    })
    .mockImplementationOnce((worker, job) =>
      worker.reply(job, 'resolve', { text: ' \u200b\r\n', confidence: 0 }),
    )

  const onProgress = vi.fn<Parameters<typeof processPdf>[2]>()
  const result = await processPdf(
    pdfFile(pdfFixtures.mixed),
    signal(),
    onProgress,
  )

  expect(result).toEqual({
    status: 'completed',
    pageCount: 4,
    hasText: true,
    pages: [
      {
        pageNumber: 1,
        status: 'extracted',
        method: 'embedded',
        text: 'First line\nSecond line',
      },
      {
        pageNumber: 2,
        status: 'extracted',
        method: 'ocr',
        text: 'Scan\nresult',
        ocrConfidence: 91,
      },
      { pageNumber: 3, status: 'extracted', method: 'embedded', text: '7' },
      { pageNumber: 4, status: 'no-text', method: 'ocr', text: '' },
    ],
  })
  expect(renderImage.mock.calls.map(([page]) => page.pageNumber)).toEqual([
    2, 4,
  ])
  expect(
    onProgress.mock.calls.map(([progress]) => [
      progress.stage,
      progress.completedPages.length,
      ...('ocrPercent' in progress ? [progress.ocrPercent] : []),
    ]),
  ).toEqual([
    ['embedded', 0],
    ['embedded', 1],
    ['ocr-initializing', 1],
    ['ocr-preparing', 1],
    ['ocr-recognizing', 1, undefined],
    ['ocr-recognizing', 1, 42],
    ['ocr-recognizing', 1, 76],
    ['embedded', 2],
    ['embedded', 3],
    ['ocr-preparing', 3],
    ['ocr-recognizing', 3, undefined],
    ['complete', 4],
  ])
  expect(workers).toHaveLength(2)
  expect(workers[1].postMessage.mock.calls.map(([job]) => job.action)).toEqual([
    'load',
    'loadLanguage',
    'initialize',
    'recognize',
    'FS',
    'recognize',
    'FS',
  ])
  for (const worker of workers) expect(worker.terminate).toHaveBeenCalledOnce()
})

test.each([pdfFixtures.blank, pdfFixtures.whitespace])(
  'completes without text when OCR finds nothing on an empty text layer',
  async (fixture) => {
    recognition.mockImplementation((worker, job) =>
      worker.reply(job, 'resolve', { text: '', confidence: 0 }),
    )
    await expect(
      processPdf(pdfFile(fixture), signal(), vi.fn()),
    ).resolves.toEqual({
      status: 'completed',
      pageCount: 1,
      hasText: false,
      pages: [{ pageNumber: 1, status: 'no-text', method: 'ocr', text: '' }],
    })
  },
)

test.each([
  [pdfFixtures.corrupted, 'CORRUPTED_PDF'],
  [pdfFixtures.passwordProtected(), 'PASSWORD_PROTECTED'],
])(
  'maps real parser errors to a structured validation failure',
  async (fixture, error) => {
    const onProgress = vi.fn()
    await expect(
      processPdf(pdfFile(fixture), signal(), onProgress),
    ).resolves.toEqual({ status: 'failed', error })
    expect(onProgress).not.toHaveBeenCalled()
    expect(renderImage).not.toHaveBeenCalled()
    expect(workers).toHaveLength(1)
    expect(workers[0].terminate).toHaveBeenCalledOnce()
    expect(pdfjs.getDocument.mock.results[0].value.destroyed).toBe(true)
  },
)

test('rejects an invalid header before starting PDF.js or OCR', async () => {
  await expect(
    processPdf(pdfFile(pdfFixtures.invalidSignature), signal(), vi.fn()),
  ).resolves.toEqual({
    status: 'failed',
    error: 'INVALID_SIGNATURE',
  })
  expect(workers).toHaveLength(0)
})

test.each([
  ['partially-completed', pdfFixtures.mixed, 4],
  ['failed', pdfFixtures.scanned, 1],
])(
  'returns %s processing status when eligible pages fail OCR',
  async (status, fixture, pageCount) => {
    recognition.mockImplementation((worker, job) => worker.reply(job, 'reject'))
    const result = await processPdf(pdfFile(fixture), signal(), vi.fn())
    const failedPage = { status: 'failed', method: 'ocr' }
    expect(result).toEqual(
      pageCount === 1
        ? {
            status,
            pageCount,
            error: 'ALL_PAGES_FAILED',
            hasText: false,
            pages: [{ ...failedPage, pageNumber: 1 }],
          }
        : {
            status,
            pageCount,
            hasText: true,
            pages: [
              {
                pageNumber: 1,
                status: 'extracted',
                method: 'embedded',
                text: 'First line\nSecond line',
              },
              { ...failedPage, pageNumber: 2 },
              {
                pageNumber: 3,
                status: 'extracted',
                method: 'embedded',
                text: '7',
              },
              { ...failedPage, pageNumber: 4 },
            ],
          },
    )
    for (const worker of workers)
      expect(worker.terminate).toHaveBeenCalledOnce()
  },
)

function observeDocument(observe: (document: PDFDocumentProxy) => void) {
  const load = pdfjs.getDocument.getMockImplementation()!
  pdfjs.getDocument.mockImplementationOnce((options) => {
    const task = load(options)
    void task.promise.then(observe)
    return task
  })
}

test('preserves embedded text when the OCR language model cannot load', async () => {
  rejectStartupAction = 'loadLanguage'
  const result = await processPdf(pdfFile(pdfFixtures.mixed), signal(), vi.fn())
  expect(result).toMatchObject({
    status: 'partially-completed',
    hasText: true,
    pages: [
      { pageNumber: 1, method: 'embedded', text: 'First line\nSecond line' },
      { pageNumber: 2, method: 'ocr', status: 'failed' },
      { pageNumber: 3, method: 'embedded', text: '7' },
      { pageNumber: 4, method: 'ocr', status: 'failed' },
    ],
  })
  expect(renderImage).not.toHaveBeenCalled()
  expect(workers).toHaveLength(2)
  expect(workers[1].postMessage.mock.calls.map(([job]) => job.action)).toEqual([
    'load',
    'loadLanguage',
  ])
  for (const worker of workers) expect(worker.terminate).toHaveBeenCalledOnce()
})

test('releases a document rejected by its page count before extraction starts', async () => {
  observeDocument((document) => {
    vi.spyOn(document, 'numPages', 'get').mockReturnValue(
      PDF_VALIDATION_RULES.maxPageCount + 1,
    )
  })
  const progress = vi.fn()
  await expect(processPdf(pdfFile(), signal(), progress)).resolves.toEqual({
    status: 'failed',
    error: 'TOO_MANY_PAGES',
  })
  expect(progress).not.toHaveBeenCalled()
  expect(renderImage).not.toHaveBeenCalled()
  expect(workers).toHaveLength(1)
  expect(workers[0].terminate).toHaveBeenCalledOnce()
  expect(pdfjs.getDocument.mock.results[0].value.destroyed).toBe(true)
})

test('cleans up acquired pages and preserves text when an individual PDF.js page cannot be opened', async () => {
  const cleanups: ReturnType<typeof vi.fn>[] = []
  observeDocument((document) => {
    const getPage = document.getPage.bind(document)
    vi.spyOn(document, 'getPage').mockImplementation(async (pageNumber) => {
      if (pageNumber === 1) throw new Error('Page unavailable')
      const page = await getPage(pageNumber)
      cleanups.push(vi.spyOn(page, 'cleanup'))
      return page
    })
  })

  const result = await processPdf(
    pdfFile(pdfFixtures.multiPage),
    signal(),
    vi.fn(),
  )
  expect(result).toEqual({
    status: 'partially-completed',
    pageCount: 2,
    hasText: true,
    pages: [
      { pageNumber: 1, status: 'failed', method: 'embedded' },
      { pageNumber: 2, status: 'extracted', method: 'embedded', text: '7' },
    ],
  })
  expect(cleanups).toHaveLength(1)
  expect(cleanups[0]).toHaveBeenCalledOnce()
})

test('uses OCR when the PDF.js text stream fails for a readable page', async () => {
  const cleanups: ReturnType<typeof vi.fn>[] = []
  observeDocument((document) => {
    const getPage = document.getPage.bind(document)
    vi.spyOn(document, 'getPage').mockImplementation(async (number) => {
      const page = await getPage(number)
      if (number === 1) {
        cleanups.push(vi.spyOn(page, 'cleanup'))
        vi.spyOn(page, 'streamTextContent').mockReturnValue(
          new ReadableStream<TextContent>({
            start: (stream) => stream.error(new Error('Text stream failed')),
          }),
        )
      }
      return page
    })
  })

  await expect(
    processPdf(pdfFile(pdfFixtures.multiPage), signal(), vi.fn()),
  ).resolves.toMatchObject({
    status: 'completed',
    pages: [
      { pageNumber: 1, method: 'ocr', text: 'Scan\nresult' },
      { pageNumber: 2, method: 'embedded', text: '7' },
    ],
  })
  expect(cleanups).toHaveLength(1)
  expect(cleanups[0]).toHaveBeenCalledOnce()
})

test('cancels signature validation before opening a document', async () => {
  const started = Promise.withResolvers<FileReader>()
  vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementation(
    function (this: FileReader) {
      started.resolve(this)
    },
  )
  const controller = new AbortController()
  const progress = vi.fn()
  const processing = processPdf(pdfFile(), controller.signal, progress)
  const reader = await started.promise
  const abort = vi.spyOn(reader, 'abort')

  controller.abort()

  await expect(processing).rejects.toBe(controller.signal.reason)
  expect(abort).toHaveBeenCalledOnce()
  expect(progress).not.toHaveBeenCalled()
  expect(workers).toHaveLength(0)
})

test('cancels document metadata validation and ignores later metadata', async () => {
  const metadata =
    Promise.withResolvers<
      Awaited<ReturnType<PDFDocumentProxy['getMetadata']>>
    >()
  const started = Promise.withResolvers<void>()
  let actualMetadata: Awaited<ReturnType<PDFDocumentProxy['getMetadata']>>
  observeDocument((document) => {
    const getMetadata = document.getMetadata.bind(document)
    vi.spyOn(document, 'getMetadata').mockImplementation(async () => {
      actualMetadata = await getMetadata()
      started.resolve()
      return metadata.promise
    })
  })
  const controller = new AbortController()
  const progress = vi.fn()
  const processing = processPdf(pdfFile(), controller.signal, progress)
  await started.promise

  controller.abort()
  await expect(processing).rejects.toBe(controller.signal.reason)
  metadata.resolve(actualMetadata!)
  await metadata.promise

  expect(progress).not.toHaveBeenCalled()
  expect(workers[0].terminate).toHaveBeenCalledOnce()
  expect(pdfjs.getDocument.mock.results[0].value.destroyed).toBe(true)
})

test('cancels the active PDF.js text reader and skips the remaining pages', async () => {
  const started = Promise.withResolvers<void>()
  const cleaned = Promise.withResolvers<void>()
  const cancel = vi.fn()
  const stream = new ReadableStream<TextContent>(
    { pull: () => started.resolve(), cancel },
    { highWaterMark: 0 },
  )
  const getPageCalls = vi.fn<(pageNumber: number) => void>()
  observeDocument((document) => {
    const getPage = document.getPage.bind(document)
    vi.spyOn(document, 'getPage').mockImplementation(async (pageNumber) => {
      getPageCalls(pageNumber)
      const page = await getPage(pageNumber)
      vi.spyOn(page, 'streamTextContent').mockReturnValue(stream)
      const cleanup = page.cleanup.bind(page)
      vi.spyOn(page, 'cleanup').mockImplementation((...args) => {
        cleaned.resolve()
        return cleanup(...args)
      })
      return page
    })
  })
  const controller = new AbortController()
  const processing = processPdf(
    pdfFile(pdfFixtures.multiPage),
    controller.signal,
    vi.fn(),
  )
  // Wait for the extraction reader to acquire the stream before aborting.
  await started.promise
  expect(stream.locked).toBe(true)
  controller.abort()

  await expect(processing).rejects.toBe(controller.signal.reason)
  await cleaned.promise
  expect(stream.locked).toBe(false)
  expect(cancel).toHaveBeenCalledOnce()
  expect(getPageCalls).toHaveBeenCalledExactlyOnceWith(1)
  expect(renderImage).not.toHaveBeenCalled()
  expect(workers[0].terminate).toHaveBeenCalledOnce()
})

test('cancels active OCR, releases both workers, and never schedules another page', async () => {
  const recognizing = Promise.withResolvers<{
    worker: TestWorker
    job: WorkerJob
  }>()
  recognition.mockImplementation((worker, job) =>
    recognizing.resolve({ worker, job }),
  )
  const controller = new AbortController()
  const progress = vi.fn<Parameters<typeof processPdf>[2]>()
  const processing = processPdf(
    pdfFile(pdfFixtures.mixed),
    controller.signal,
    progress,
  )
  const { worker, job } = await recognizing.promise
  const progressCount = progress.mock.calls.length

  controller.abort()
  await expect(processing).rejects.toBe(controller.signal.reason)
  worker.reply(job, 'resolve', { text: 'Stale text', confidence: 99 })

  expect(renderImage.mock.calls.map(([page]) => page.pageNumber)).toEqual([2])
  expect(progress).toHaveBeenCalledTimes(progressCount)
  expect(progress.mock.lastCall?.[0]).toMatchObject({
    stage: 'ocr-recognizing',
    completedPages: [{ pageNumber: 1 }],
  })
  for (const worker of workers) expect(worker.terminate).toHaveBeenCalledOnce()
})
