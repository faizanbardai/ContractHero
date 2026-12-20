import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { TextContent } from 'pdfjs-dist/types/src/display/api'
import { PDF_EXTRACTION_STAGE, PDF_PAGE_STATUS } from '@/constants/pdf'
import type {
  PdfExtractionProgress,
  PdfPageExtractionResult,
} from '@/types/pdf'
import { createOcrSession } from './ocr-session'
import { renderPdfPageImage } from './render-pdf-page-image'

// Keep embedded text even on pages with just one meaningful character.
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
    // Carry a trailing CR or high surrogate to preserve pairs across chunks.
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
            // Give the browser time to paint and handle input during long text runs.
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
  recognizePage: (page: PDFPageProxy) => Promise<{
    text: string
    confidence?: number
  }>,
): Promise<PdfPageExtractionResult> {
  let method: 'embedded' | 'ocr' = 'embedded'
  try {
    const page = await document.getPage(pageNumber)
    try {
      signal.throwIfAborted()
      const embeddedText = await readPageText(page, signal).catch(() => {
        // Fall back to OCR on stream errors and propagate cancellation.
        signal.throwIfAborted()
        return ''
      })
      if (embeddedText) {
        return {
          pageNumber,
          status: PDF_PAGE_STATUS.EXTRACTED,
          method,
          text: embeddedText,
        }
      }

      method = 'ocr'
      const recognized = await recognizePage(page)
      const text = recognized.text.replace(/\r\n?/g, '\n').trim()
      return meaningfulText.test(text)
        ? {
            pageNumber,
            status: PDF_PAGE_STATUS.EXTRACTED,
            method,
            text,
            ocrConfidence: recognized.confidence,
          }
        : { pageNumber, status: PDF_PAGE_STATUS.NO_TEXT, method, text: '' }
    } finally {
      page.cleanup()
    }
  } catch {
    signal.throwIfAborted()
    return { pageNumber, status: PDF_PAGE_STATUS.FAILED, method }
  }
}

/** Extracts text from a validated document, falling back to OCR page by page. */
export async function extractPdfText(
  document: PDFDocumentProxy,
  browserWorker: Worker,
  signal: AbortSignal,
  onProgress: (progress: PdfExtractionProgress) => void,
): Promise<PdfPageExtractionResult[]> {
  const pages: PdfPageExtractionResult[] = []
  const pageCount = document.numPages
  let ocrSession: ReturnType<typeof createOcrSession> | undefined

  try {
    // Process one page at a time to preserve order and limit rendering memory.
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      signal.throwIfAborted()
      // Share a stable snapshot across this page's progress updates.
      const progress = { pageCount, completedPages: pages.slice() }
      onProgress({ ...progress, stage: PDF_EXTRACTION_STAGE.EMBEDDED })
      const result = await extractPage(
        document,
        pageNumber,
        signal,
        async (page) => {
          if (!ocrSession) {
            onProgress({
              ...progress,
              stage: PDF_EXTRACTION_STAGE.OCR_INITIALIZING,
            })
            ocrSession = createOcrSession(signal)
          }
          const ocr = await ocrSession
          onProgress({
            ...progress,
            stage: PDF_EXTRACTION_STAGE.OCR_PREPARING,
          })
          let previousPercent: number | undefined
          return ocr.recognize(
            async () => {
              const { png, dpi } = await renderPdfPageImage(
                page,
                browserWorker,
                signal,
              )
              return { image: new Uint8Array(await png.arrayBuffer()), dpi }
            },
            (fraction) => {
              const ocrPercent =
                fraction === undefined ? undefined : Math.round(fraction * 100)
              if (ocrPercent !== undefined && ocrPercent === previousPercent)
                return
              previousPercent = ocrPercent
              onProgress({
                ...progress,
                stage: PDF_EXTRACTION_STAGE.OCR_RECOGNIZING,
                ocrPercent,
              })
            },
          )
        },
      )
      pages.push(result)
    }
    signal.throwIfAborted()
    onProgress({
      pageCount,
      completedPages: pages,
      stage: PDF_EXTRACTION_STAGE.COMPLETE,
    })
    return pages
  } finally {
    const ocr = await ocrSession?.catch(() => undefined)
    ocr?.dispose()
  }
}
