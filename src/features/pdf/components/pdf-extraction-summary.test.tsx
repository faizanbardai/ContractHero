import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { PdfExtractionSummary } from './pdf-extraction-summary'

test('shows counts for all four categories and updates the summary when no pages contain text', () => {
  const noText = {
    pageNumber: 1,
    method: 'ocr',
    status: 'no-text',
    text: '',
  } satisfies PdfPageExtractionResult
  const failed = {
    pageNumber: 2,
    method: 'ocr',
    status: 'failed',
  } satisfies PdfPageExtractionResult
  const pages: PdfPageExtractionResult[] = [
    noText,
    failed,
    {
      pageNumber: 3,
      method: 'embedded',
      status: 'extracted',
      text: 'Embedded',
    },
    { pageNumber: 4, method: 'ocr', status: 'extracted', text: 'Recognized' },
    {
      pageNumber: 5,
      method: 'embedded',
      status: 'extracted',
      text: 'More embedded',
    },
  ]
  const { rerender } = render(<PdfExtractionSummary pages={pages} />)
  const region = screen.getByRole('region', { name: 'Extraction summary' })
  const summary = within(region)
  const terms = summary.getAllByRole('term')
  expect(terms.map((term) => term.textContent)).toEqual([
    'Embedded text',
    'OCR',
    'No text',
    'Failed',
  ])
  for (const term of terms) expect(term).toBeVisible()
  expect(
    summary
      .getAllByRole('definition')
      .map((definition) => definition.textContent),
  ).toEqual(['2', '1', '1', '1'])

  rerender(<PdfExtractionSummary pages={[noText, failed]} />)
  expect(
    summary
      .getAllByRole('definition')
      .map((definition) => definition.textContent),
  ).toEqual(['0', '0', '1', '1'])
})
