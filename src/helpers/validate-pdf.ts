'use client'

import { PDF_VALIDATION_RULES } from '@/constants/pdf'
import type { PdfValidationError, PdfValidationResult } from '@/types/pdf'
import { withPdfDocument } from './with-pdf-document'

function invalid(error: PdfValidationError): PdfValidationResult {
  return { valid: false, error }
}

/** Validates a PDF locally in the browser without sending its contents anywhere. */
export async function validatePdf(
  file: File,
  signal?: AbortSignal,
): Promise<PdfValidationResult> {
  if (!file.name.toLowerCase().endsWith(PDF_VALIDATION_RULES.extension)) {
    return invalid('INVALID_EXTENSION')
  }
  if (file.type !== PDF_VALIDATION_RULES.mimeType) {
    return invalid('INVALID_MIME_TYPE')
  }
  if (file.size > PDF_VALIDATION_RULES.maxFileSize) {
    return invalid('FILE_TOO_LARGE')
  }

  try {
    if (typeof window === 'undefined') return invalid('UNKNOWN_ERROR')

    const header = new Uint8Array(await file.slice(0, 5).arrayBuffer())
    const signature = new TextDecoder().decode(header)
    if (signature !== PDF_VALIDATION_RULES.signature) {
      return invalid('INVALID_SIGNATURE')
    }

    return await withPdfDocument(
      file,
      async (document) => {
        const pageCount = document.numPages
        if (pageCount > PDF_VALIDATION_RULES.maxPageCount) {
          return invalid('TOO_MANY_PAGES')
        }

        const { info } = await document.getMetadata()
        if (
          'EncryptFilterName' in info &&
          typeof info.EncryptFilterName === 'string'
        ) {
          return invalid('PASSWORD_PROTECTED')
        }

        return { valid: true, pageCount, fileSize: file.size }
      },
      { signal },
    )
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'name' in error) {
      if (error.name === 'PasswordException')
        return invalid('PASSWORD_PROTECTED')

      // PDF.js puts the original worker exception's name and message in details.
      const isWrappedFormatError =
        error.name === 'UnknownErrorException' &&
        'details' in error &&
        typeof error.details === 'string' &&
        /^FormatError(?::|$)/.test(error.details)

      if (
        error.name === 'InvalidPDFException' ||
        error.name === 'FormatError' ||
        error.name === 'MissingPDFException' ||
        isWrappedFormatError
      ) {
        return invalid('CORRUPTED_PDF')
      }
    }
    return invalid('UNKNOWN_ERROR')
  }
}
