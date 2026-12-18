export type PdfValidationError =
  | 'INVALID_EXTENSION'
  | 'INVALID_MIME_TYPE'
  | 'INVALID_SIGNATURE'
  | 'FILE_TOO_LARGE'
  | 'TOO_MANY_PAGES'
  | 'CORRUPTED_PDF'
  | 'PASSWORD_PROTECTED'
  | 'UNKNOWN_ERROR'

export type PdfValidationResult =
  | { valid: true; pageCount: number; fileSize: number }
  | { valid: false; error: PdfValidationError }

export type PdfPageExtractionResult =
  | { pageNumber: number; status: 'extracted'; text: string }
  | { pageNumber: number; status: 'no-text'; text: '' }
  | { pageNumber: number; status: 'failed' }

export type PdfExtractionResult =
  | { status: 'completed'; pages: PdfPageExtractionResult[] }
  | { status: 'failed' }

export type PdfExtractionResultsProps = {
  fileName: string
  pageCount: number
  result: PdfExtractionResult
}
