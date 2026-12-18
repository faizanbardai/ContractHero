import type { PdfValidationError } from '@/types/pdf'

const PDF_MIME_TYPE = 'application/pdf'
export const PDF_ACCEPT = `.pdf,${PDF_MIME_TYPE}`

export const PDF_VALIDATION_RULES = {
  extension: '.pdf',
  mimeType: PDF_MIME_TYPE,
  signature: '%PDF-',
  maxFileSize: 10 * 1024 * 1024, // 10 MB
  maxPageCount: 200,
} as const

export const PDF_VALIDATION_MESSAGES: Record<PdfValidationError, string> = {
  INVALID_EXTENSION: 'This file must have a .pdf extension.',
  INVALID_MIME_TYPE: 'This file is not identified as a PDF.',
  INVALID_SIGNATURE: 'This file does not have a valid PDF signature.',
  FILE_TOO_LARGE: `This PDF exceeds the ${PDF_VALIDATION_RULES.maxFileSize / (1024 * 1024)} MB file size limit.`,
  TOO_MANY_PAGES: `This PDF has more than ${PDF_VALIDATION_RULES.maxPageCount} pages.`,
  CORRUPTED_PDF: 'This PDF is damaged or cannot be read.',
  PASSWORD_PROTECTED: 'Encrypted or password-protected PDFs are not supported.',
  UNKNOWN_ERROR: 'We could not validate this PDF. Please try another file.',
}

export const PDF_EXTRACTION_MESSAGES = {
  READING: 'Reading embedded text…',
  DOCUMENT_FAILED: 'We could not read text from this PDF.',
  ALL_PAGES_FAILED: 'We could not read text from any page.',
  SOME_PAGES_FAILED: 'We could not read text from some pages.',
  NO_TEXT_ON_READABLE_PAGES:
    'No extractable text was found on the pages we could read.',
  NO_TEXT: 'This PDF contains no extractable text.',
  COMPLETED: 'PDF extraction results are ready.',
} as const
