import type { PDF_PAGE_STATUS, PDF_PROCESSING_STATUS } from '@/constants/pdf'

export type PdfValidationError =
  | 'INVALID_EXTENSION'
  | 'INVALID_MIME_TYPE'
  | 'INVALID_SIGNATURE'
  | 'FILE_TOO_LARGE'
  | 'TOO_MANY_PAGES'
  | 'CORRUPTED_PDF'
  | 'PASSWORD_PROTECTED'

export type PdfProcessingError =
  | PdfValidationError
  | 'WORKER_FAILED'
  | 'DOCUMENT_FAILED'
  | 'ALL_PAGES_FAILED'
  | 'PROCESSING_FAILED'

export type PdfPageExtractionResult =
  | {
      pageNumber: number
      status: typeof PDF_PAGE_STATUS.EXTRACTED
      text: string
    }
  | { pageNumber: number; status: typeof PDF_PAGE_STATUS.NO_TEXT; text: '' }
  | { pageNumber: number; status: typeof PDF_PAGE_STATUS.FAILED }

export type PdfExtractionProgress = {
  pageCount: number
  processedPages: number
}

export type PdfExtractionResult = {
  status:
    | typeof PDF_PROCESSING_STATUS.COMPLETED
    | typeof PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED
  pageCount: number
  pages: PdfPageExtractionResult[]
  hasText: boolean
}

export type PdfProcessingResult =
  | PdfExtractionResult
  | { status: typeof PDF_PROCESSING_STATUS.FAILED; error: PdfProcessingError }

export type PdfRequest = {
  file: File
  controller: AbortController
  done: Promise<void>
}

export type PdfProcessingState =
  | { status: typeof PDF_PROCESSING_STATUS.IDLE }
  | ({ file: File } & (
      | {
          status:
            | typeof PDF_PROCESSING_STATUS.VALIDATING
            | typeof PDF_PROCESSING_STATUS.CANCELLED
        }
      | ({
          status: typeof PDF_PROCESSING_STATUS.EXTRACTING
        } & PdfExtractionProgress)
      | PdfProcessingResult
    ))
