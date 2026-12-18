import type {
  PDF_EXTRACTION_STAGE,
  PDF_PAGE_STATUS,
  PDF_PROCESSING_STATUS,
} from '@/constants/pdf'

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
  | ({
      pageNumber: number
      status: typeof PDF_PAGE_STATUS.EXTRACTED
      text: string
    } & ({ method: 'embedded' } | { method: 'ocr'; ocrConfidence?: number }))
  | {
      pageNumber: number
      status: typeof PDF_PAGE_STATUS.NO_TEXT
      text: ''
      method: 'ocr'
    }
  | {
      pageNumber: number
      status: typeof PDF_PAGE_STATUS.FAILED
      method: 'embedded' | 'ocr'
    }

type PdfExtractionStage =
  (typeof PDF_EXTRACTION_STAGE)[keyof typeof PDF_EXTRACTION_STAGE]

export type PdfExtractionProgress = {
  pageCount: number
  completedPages: readonly PdfPageExtractionResult[]
} & (
  | {
      stage: Exclude<
        PdfExtractionStage,
        typeof PDF_EXTRACTION_STAGE.OCR_RECOGNIZING
      >
    }
  | { stage: typeof PDF_EXTRACTION_STAGE.OCR_RECOGNIZING; ocrPercent?: number }
)

export type PdfExtractionResult = {
  pageCount: number
  pages: PdfPageExtractionResult[]
} & (
  | {
      status:
        | typeof PDF_PROCESSING_STATUS.COMPLETED
        | typeof PDF_PROCESSING_STATUS.PARTIALLY_COMPLETED
      hasText: boolean
    }
  | {
      status: typeof PDF_PROCESSING_STATUS.FAILED
      error: 'ALL_PAGES_FAILED'
      hasText: false
    }
)

export type PdfProcessingResult =
  | PdfExtractionResult
  | {
      status: typeof PDF_PROCESSING_STATUS.FAILED
      error: Exclude<PdfProcessingError, 'ALL_PAGES_FAILED'>
    }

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
