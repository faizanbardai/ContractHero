const PDF_MIME_TYPE = 'application/pdf'
export const PDF_ACCEPT = `.pdf,${PDF_MIME_TYPE}`

export const PDF_VALIDATION_RULES = {
  extension: '.pdf',
  mimeType: PDF_MIME_TYPE,
  signature: '%PDF-',
  maxFileSize: 10 * 1024 * 1024, // 10 MB
  maxPageCount: 200,
} as const
