import { expect, test } from 'vitest'
import type { PdfPageExtractionResult } from '@/types/pdf'
import {
  getPdfPageText,
  getPdfTextFileName,
  serializePdfText,
} from './pdf-text-export'

test('exports partial results in original page order with original numbering and text', () => {
  const pages: PdfPageExtractionResult[] = [
    {
      pageNumber: 5,
      status: 'extracted',
      method: 'ocr',
      text: '日本語 — café',
    },
    { pageNumber: 2, status: 'failed', method: 'ocr' },
    {
      pageNumber: 1,
      status: 'extracted',
      method: 'embedded',
      text: '  Heading\nnext line',
    },
    { pageNumber: 3, status: 'no-text', method: 'ocr', text: '' },
    { pageNumber: 4, status: 'extracted', method: 'embedded', text: ' \n ' },
  ]

  expect(serializePdfText(pages)).toBe(
    '--- Page 1 ---\n\n  Heading\nnext line\n\n--- Page 5 ---\n\n日本語 — café',
  )
  expect(pages.map((page) => page.pageNumber)).toEqual([5, 2, 1, 3, 4])
  expect(getPdfPageText(pages[2])).toBe('  Heading\nnext line')
  expect(getPdfPageText(pages[1])).toBe('')
  expect(serializePdfText([])).toBe('')
})

test.each([
  ['offer.pdf', 'offer.txt'],
  ['Résumé.final.PDF', 'Résumé.final.txt'],
  ['draft.pdf.backup', 'draft.pdf.backup.txt'],
  ['.pdf', 'extracted-text.txt'],
])('uses %s to generate %s', (source, target) => {
  expect(getPdfTextFileName(source)).toBe(target)
})
