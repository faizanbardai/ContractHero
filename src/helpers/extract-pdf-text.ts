import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PdfExtractionResult, PdfPageExtractionResult } from '@/types/pdf'
import { withPdfDocument } from './with-pdf-document'

const meaningfulText = new RegExp(
  '[^\\s\\p{Cc}\\p{Default_Ignorable_Code_Point}]',
  'u',
)

async function extractPage(
  document: PDFDocumentProxy,
  pageNumber: number,
): Promise<PdfPageExtractionResult> {
  try {
    const page = await document.getPage(pageNumber)
    try {
      const { items } = await page.getTextContent()
      const chunks: string[] = []

      for (const item of items) {
        if ('str' in item) {
          chunks.push(item.str)
          if (item.hasEOL) chunks.push('\n')
        }
      }

      const text = chunks.join('').replace(/\r\n?/g, '\n')
      return meaningfulText.test(text)
        ? { pageNumber, status: 'extracted', text }
        : { pageNumber, status: 'no-text', text: '' }
    } finally {
      page.cleanup()
    }
  } catch {
    return { pageNumber, status: 'failed' }
  }
}

/** Extracts embedded text from a file that has passed PDF validation. */
export async function extractPdfText(
  file: File,
  signal?: AbortSignal,
): Promise<PdfExtractionResult> {
  try {
    return await withPdfDocument(
      file,
      async (document) => {
        const pages: PdfPageExtractionResult[] = []
        for (
          let pageNumber = 1;
          pageNumber <= document.numPages;
          pageNumber++
        ) {
          signal?.throwIfAborted()
          pages.push(await extractPage(document, pageNumber))
        }
        return { status: 'completed', pages }
      },
      { signal, stopAtErrors: true },
    )
  } catch {
    return { status: 'failed' }
  }
}
