import { PDF_PAGE_STATUS, PDF_PROCESSING_STATUS } from '@/constants/pdf'
import type { PdfExtractionProgress, PdfProcessingResult } from '@/types/pdf'
import { extractPdfText } from './extract-pdf-text'
import { validatePdf, validatePdfDocument } from './validate-pdf'
import { PdfDocumentError, withPdfDocument } from './with-pdf-document'

export async function processPdf(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: PdfExtractionProgress) => void,
): Promise<PdfProcessingResult> {
  try {
    const fileError = await validatePdf(file, signal)
    if (fileError) {
      return { status: PDF_PROCESSING_STATUS.FAILED, error: fileError }
    }

    return await withPdfDocument(
      file,
      signal,
      async (document, documentSignal) => {
        const documentError = await validatePdfDocument(
          document,
          documentSignal,
        )
        if (documentError) {
          return { status: PDF_PROCESSING_STATUS.FAILED, error: documentError }
        }

        const pages = await extractPdfText(document, documentSignal, onProgress)
        if (pages.every((page) => page.status === PDF_PAGE_STATUS.FAILED)) {
          return {
            status: PDF_PROCESSING_STATUS.FAILED,
            error: 'ALL_PAGES_FAILED',
          }
        }

        return {
          status: pages.some((page) => page.status === PDF_PAGE_STATUS.FAILED)
            ? PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED
            : PDF_PROCESSING_STATUS.COMPLETED,
          pageCount: document.numPages,
          pages,
          hasText: pages.some(
            (page) => page.status === PDF_PAGE_STATUS.EXTRACTED,
          ),
        }
      },
    )
  } catch (error) {
    signal.throwIfAborted()
    return {
      status: PDF_PROCESSING_STATUS.FAILED,
      error:
        error instanceof PdfDocumentError ? error.code : 'PROCESSING_FAILED',
    }
  }
}
