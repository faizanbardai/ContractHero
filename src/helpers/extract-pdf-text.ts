import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { TextContent } from 'pdfjs-dist/types/src/display/api'
import { PDF_PAGE_STATUS } from '@/constants/pdf'
import type {
  PdfExtractionProgress,
  PdfPageExtractionResult,
} from '@/types/pdf'

const meaningfulText = new RegExp(
  '[^\\s\\p{Cc}\\p{Default_Ignorable_Code_Point}]',
  'u',
)
const TEXT_CHUNK_LENGTH = 32 * 1024
const TEXT_WORK_BUDGET_MS = 8

async function readPageText(
  page: PDFPageProxy,
  signal: AbortSignal,
): Promise<string> {
  const stream: ReadableStream<TextContent> = page.streamTextContent()
  const reader = stream.getReader()
  const cancelRead = () => {
    void reader
      .cancel(new Error('PDF text extraction stopped'))
      .catch(() => undefined)
  }
  signal.addEventListener('abort', cancelRead, { once: true })

  let finished = false
  let text = ''
  let pendingText = ''
  let hasText = false
  let yieldDeadline = performance.now() + TEXT_WORK_BUDGET_MS

  function flushText(preserveBoundary: boolean) {
    // Keep a trailing CR or high surrogate with the next chunk.
    const carry =
      preserveBoundary && /[\r\uD800-\uDBFF]/u.test(pendingText.at(-1) ?? '')
    const end = pendingText.length - Number(carry)
    const normalized = pendingText.slice(0, end).replace(/\r\n?/g, '\n')
    pendingText = pendingText.slice(end)
    text += normalized
    hasText ||= meaningfulText.test(normalized)
  }

  try {
    while (!finished) {
      const { value, done } = await reader.read()
      signal.throwIfAborted()
      if (done) {
        finished = true
        break
      }

      for (const item of value.items) {
        if (!('str' in item)) continue
        const content = item.hasEOL ? item.str + '\n' : item.str

        for (
          let offset = 0;
          offset < content.length;
          offset += TEXT_CHUNK_LENGTH
        ) {
          pendingText += content.slice(offset, offset + TEXT_CHUNK_LENGTH)
          if (pendingText.length < TEXT_CHUNK_LENGTH) continue
          flushText(true)

          if (performance.now() >= yieldDeadline) {
            await new Promise<void>((resolve) => setTimeout(resolve, 0))
            signal.throwIfAborted()
            yieldDeadline = performance.now() + TEXT_WORK_BUDGET_MS
          }
        }
      }
    }

    flushText(false)
    return hasText ? text : ''
  } finally {
    signal.removeEventListener('abort', cancelRead)
    if (!finished && !signal.aborted) cancelRead()
    reader.releaseLock()
  }
}

async function extractPage(
  document: PDFDocumentProxy,
  pageNumber: number,
  signal: AbortSignal,
): Promise<PdfPageExtractionResult> {
  try {
    const page = await document.getPage(pageNumber)
    try {
      signal.throwIfAborted()
      const text = await readPageText(page, signal)
      return text
        ? { pageNumber, status: PDF_PAGE_STATUS.EXTRACTED, text }
        : { pageNumber, status: PDF_PAGE_STATUS.NO_TEXT, text: '' }
    } finally {
      page.cleanup()
    }
  } catch {
    signal.throwIfAborted()
    return { pageNumber, status: PDF_PAGE_STATUS.FAILED }
  }
}

/** Extracts embedded text from a validated document, one page at a time. */
export async function extractPdfText(
  document: PDFDocumentProxy,
  signal: AbortSignal,
  onProgress: (progress: PdfExtractionProgress) => void,
): Promise<PdfPageExtractionResult[]> {
  const pages: PdfPageExtractionResult[] = []
  const pageCount = document.numPages
  signal.throwIfAborted()
  onProgress({ pageCount, processedPages: 0 })

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    signal.throwIfAborted()
    pages.push(await extractPage(document, pageNumber, signal))
    signal.throwIfAborted()
    onProgress({ pageCount, processedPages: pageNumber })
  }
  return pages
}
