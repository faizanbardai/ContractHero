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
