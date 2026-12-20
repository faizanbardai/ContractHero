import type { PDFDocumentProxy } from 'pdfjs-dist'
import { PDF_VALIDATION_RULES } from '@/constants/pdf'
import type { PdfValidationError } from '@/types/pdf'
import { readPdfBytes } from './read-pdf-bytes'

export async function validatePdf(
  file: File,
  signal: AbortSignal,
): Promise<PdfValidationError | undefined> {
  signal.throwIfAborted()
  if (!file.name.toLowerCase().endsWith(PDF_VALIDATION_RULES.extension)) {
    return 'INVALID_EXTENSION'
  }
  if (file.type !== PDF_VALIDATION_RULES.mimeType) {
    return 'INVALID_MIME_TYPE'
  }
  if (file.size > PDF_VALIDATION_RULES.maxFileSize) {
    return 'FILE_TOO_LARGE'
  }

  // Check only the signature bytes before reading the full file for parsing.
  const { signature } = PDF_VALIDATION_RULES
  const header = await readPdfBytes(file.slice(0, signature.length), signal)
  if (new TextDecoder().decode(header) !== signature) {
    return 'INVALID_SIGNATURE'
  }
}

export async function validatePdfDocument(
  document: PDFDocumentProxy,
  signal: AbortSignal,
): Promise<PdfValidationError | undefined> {
  if (document.numPages > PDF_VALIDATION_RULES.maxPageCount) {
    return 'TOO_MANY_PAGES'
  }

  const { info } = await document.getMetadata()
  signal.throwIfAborted()
  // PDF.js can open some encrypted documents and still report encryption here.
  if (
    'EncryptFilterName' in info &&
    typeof info.EncryptFilterName === 'string'
  ) {
    return 'PASSWORD_PROTECTED'
  }
}
