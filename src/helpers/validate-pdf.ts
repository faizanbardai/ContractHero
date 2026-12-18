'use client'

import { PDF_VALIDATION_RULES } from '@/constants/pdf'
import type { PdfValidationError, PdfValidationResult } from '@/types/pdf'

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

function invalid(error: PdfValidationError): PdfValidationResult {
  return { valid: false, error }
}

/** Validates a PDF locally in the browser without sending its contents anywhere. */
export async function validatePdf(file: File): Promise<PdfValidationResult> {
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

    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString()

    const data = new Uint8Array(await file.arrayBuffer())
    const loadingTask = pdfjs.getDocument({ data })
    let rejectPassword!: (reason: Error) => void
    const passwordRequired = new Promise<never>((_, reject) => {
      rejectPassword = reject
    })
    loadingTask.onPassword = () => {
      const error = new Error('Password required')
      error.name = 'PasswordException'
      rejectPassword(error)
    }

    try {
      const document = await Promise.race([
        loadingTask.promise,
        passwordRequired,
      ])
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
    } finally {
      await loadingTask.destroy().catch(() => undefined)
    }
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
