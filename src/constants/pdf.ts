import type { PdfProcessingError } from '@/types/pdf'

const PDF_MIME_TYPE = 'application/pdf'
export const PDF_ACCEPT = `.pdf,${PDF_MIME_TYPE}`
export const PDF_PROCESSING_STATUS = {
  IDLE: 'idle',
  VALIDATING: 'validating',
  EXTRACTING: 'extracting',
  COMPLETED: 'completed',
  PARTIALLY_COMPLETED: 'partially-completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
} as const

export const PDF_EXTRACTION_STAGE = {
  EMBEDDED: 'embedded',
  OCR_INITIALIZING: 'ocr-initializing',
  OCR_PREPARING: 'ocr-preparing',
  OCR_RECOGNIZING: 'ocr-recognizing',
  COMPLETE: 'complete',
} as const

export const PDF_PAGE_STATUS = {
  EXTRACTED: 'extracted',
  NO_TEXT: 'no-text',
  FAILED: 'failed',
} as const

export const PDF_VALIDATION_RULES = {
  extension: '.pdf',
  mimeType: PDF_MIME_TYPE,
  signature: '%PDF-',
  maxFileSize: 10 * 1024 * 1024, // 10 MB
  maxPageCount: 200,
} as const

export const PDF_PROCESSING_ERRORS: Record<PdfProcessingError, string> = {
  INVALID_EXTENSION: 'Choose a file with a .pdf extension.',
  INVALID_MIME_TYPE: 'This file is not identified as a PDF. Choose a PDF file.',
  INVALID_SIGNATURE:
    'This file does not have a valid PDF signature. Choose another PDF.',
  FILE_TOO_LARGE: `Choose a PDF that is ${PDF_VALIDATION_RULES.maxFileSize / (1024 * 1024)} MB or smaller.`,
  TOO_MANY_PAGES: `Choose a PDF with ${PDF_VALIDATION_RULES.maxPageCount} pages or fewer.`,
  CORRUPTED_PDF:
    'This PDF appears to be damaged. Try another copy of the file.',
  PASSWORD_PROTECTED: 'Choose an unlocked copy of this PDF.',
  WORKER_FAILED: 'The browser could not run the PDF reader. Try again.',
  DOCUMENT_FAILED:
    'We could not open this PDF. Try again or choose another copy.',
  ALL_PAGES_FAILED:
    'We could not extract text from any page. Try again or choose another copy.',
  PROCESSING_FAILED:
    'Something went wrong while processing this PDF. Try again or choose another file.',
}

export const PDF_EXTRACTION_MESSAGES = {
  SOME_PAGES_FAILED:
    'Some pages could not be read. You can review the available text below or retry.',
  NO_TEXT_ON_READABLE_PAGES:
    'Some pages could not be read. The readable pages contain no extractable text. Try again.',
  NO_TEXT: 'This PDF contains no extractable text.',
  PAGE_FAILED: 'We could not extract text from this page.',
  COPY_FAILED:
    'Could not copy the text. Try again or select and copy it manually.',
  DOWNLOAD_FAILED:
    'Could not start the TXT download. Try again or use Copy all.',
} as const
