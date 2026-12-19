import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { TextContent, TextItem } from 'pdfjs-dist/types/src/display/api'
import { afterEach, expect, test, vi } from 'vitest'
import { TestWorker } from '../../test/fixtures/test-worker'
import { extractPdfText } from './extract-pdf-text'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function textItem(str: string, hasEOL = false): TextItem {
  return {
    str,
    hasEOL,
    dir: 'ltr',
    width: 0,
    height: 0,
    transform: [],
    fontName: 'F1',
  }
}

function textFixture(items: TextContent['items'], keepOpen = false) {
  const cancel = vi.fn()
  const streamTextContent = vi.fn(
    () =>
      new ReadableStream<TextContent>({
        start(stream) {
          stream.enqueue({ items, styles: {}, lang: null })
          if (!keepOpen) stream.close()
        },
        cancel,
      }),
  )
  const cleanup = vi.fn()
  const page = { streamTextContent, cleanup } satisfies Pick<
    PDFPageProxy,
    'streamTextContent' | 'cleanup'
  >
  const getPage = vi
    .fn<PDFDocumentProxy['getPage']>()
    .mockResolvedValue(page as unknown as PDFPageProxy)
  const document = { getPage, numPages: 1 } satisfies Pick<
    PDFDocumentProxy,
    'getPage' | 'numPages'
  >
  return { streamTextContent, cancel, document, cleanup }
}

test('preserves CRLF and supplementary characters across text chunk boundaries', async () => {
  const left = 'a'.repeat(32 * 1024 - 1)
  const right = 'b'.repeat(32 * 1024 - 2)
  const expected = `${left}\n${right}𐐷\nDone`
  const fixture = textFixture([
    { type: 'beginMarkedContent', id: 'mark' },
    textItem(`${left}\r\n${right}𐐷`, true),
    textItem('Done'),
  ])

  await expect(
    extractPdfText(
      fixture.document as unknown as PDFDocumentProxy,
      new TestWorker() as unknown as Worker,
      new AbortController().signal,
      vi.fn(),
    ),
  ).resolves.toEqual([
    { pageNumber: 1, method: 'embedded', status: 'extracted', text: expected },
  ])
  expect(fixture.cleanup).toHaveBeenCalledOnce()
})

test('checks cancellation after yielding during a large text run', async () => {
  vi.useFakeTimers()
  const { promise: budgetReached, resolve: reportBudgetReached } =
    Promise.withResolvers<void>()
  vi.spyOn(performance, 'now')
    .mockReturnValueOnce(0)
    .mockImplementation(() => {
      reportBudgetReached()
      return 9
    })
  const fixture = textFixture([textItem('A'.repeat(64 * 1024))], true)
  const controller = new AbortController()
  const progress = vi.fn()
  const extraction = extractPdfText(
    fixture.document as unknown as PDFDocumentProxy,
    new TestWorker() as unknown as Worker,
    controller.signal,
    progress,
  )
  await budgetReached
  expect(vi.getTimerCount()).toBe(1)
  controller.abort()
  const aborted = expect(extraction).rejects.toBe(controller.signal.reason)
  await vi.runOnlyPendingTimersAsync()
  await aborted
  expect(fixture.cancel).toHaveBeenCalledOnce()
  expect(fixture.cleanup).toHaveBeenCalledOnce()
  expect(progress).toHaveBeenCalledExactlyOnceWith({
    stage: 'embedded',
    pageCount: 1,
    completedPages: [],
  })
})
