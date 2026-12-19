import { afterEach, expect, test, vi } from 'vitest'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { PDF_VALIDATION_RULES } from '@/constants/pdf'
import { pdfFile, pdfFixtures } from '../../test/fixtures/pdfs'
import { validatePdf, validatePdfDocument } from './validate-pdf'

afterEach(() => vi.restoreAllMocks())

test.each(['contract.pdf', 'contract.PDF'])(
  'accepts a PDF File named %s',
  async (name) => {
    await expect(
      validatePdf(
        pdfFile(pdfFixtures.text, name),
        new AbortController().signal,
      ),
    ).resolves.toBeUndefined()
  },
)

test.each([
  [
    new File(['%PDF-'], 'contract.pdf.txt', { type: 'application/pdf' }),
    'INVALID_EXTENSION',
  ],
  [
    new File(['%PDF-'], 'contract.pdf', { type: 'text/plain' }),
    'INVALID_MIME_TYPE',
  ],
  [new File(['%PDF-'], 'contract.pdf'), 'INVALID_MIME_TYPE'],
  [pdfFile(pdfFixtures.invalidSignature), 'INVALID_SIGNATURE'],
  [pdfFile(''), 'INVALID_SIGNATURE'],
  [pdfFile('%PDF'), 'INVALID_SIGNATURE'],
])('rejects invalid file input as %s', async (file, error) => {
  await expect(validatePdf(file, new AbortController().signal)).resolves.toBe(
    error,
  )
})

test.each([
  [PDF_VALIDATION_RULES.maxFileSize, undefined],
  [PDF_VALIDATION_RULES.maxFileSize + 1, 'FILE_TOO_LARGE'],
])('checks the file size boundary at %i bytes', async (size, error) => {
  const file = pdfFile()
  vi.spyOn(file, 'size', 'get').mockReturnValue(size)
  await expect(validatePdf(file, new AbortController().signal)).resolves.toBe(
    error,
  )
})

test.each([
  [PDF_VALIDATION_RULES.maxPageCount, undefined],
  [PDF_VALIDATION_RULES.maxPageCount + 1, 'TOO_MANY_PAGES'],
])('checks the page count boundary at %i pages', async (numPages, error) => {
  const getMetadata = vi.fn(async () => ({ info: {} }))
  const document = { numPages, getMetadata }
  await expect(
    validatePdfDocument(
      document as unknown as PDFDocumentProxy,
      new AbortController().signal,
    ),
  ).resolves.toBe(error)
  expect(getMetadata).toHaveBeenCalledTimes(error ? 0 : 1)
})

test('rejects encryption reported in metadata after a document opens', async () => {
  const document = {
    numPages: 1,
    getMetadata: async () => ({ info: { EncryptFilterName: 'Standard' } }),
  }
  await expect(
    validatePdfDocument(
      document as unknown as PDFDocumentProxy,
      new AbortController().signal,
    ),
  ).resolves.toBe('PASSWORD_PROTECTED')
})
