import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { PdfPageExtractionResult } from '@/types/pdf'
import { PdfExtractionSummary } from './pdf-extraction-summary'

test('presents counts by category and updates the summary when no pages contain text', () => {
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
  expect(region).toHaveTextContent('5 total pages')
  expect(summary.getAllByRole('term').map((term) => term.textContent)).toEqual([
    'PDF.js',
    'OCR',
    'No text',
    'Failed',
  ])
  expect(
    summary
      .getAllByRole('definition')
      .map((definition) => definition.textContent),
  ).toEqual(['2', '1', '1', '1'])

  rerender(<PdfExtractionSummary pages={[noText, failed]} />)
  expect(region).toHaveTextContent('2 total pages')
  expect(
    summary
      .getAllByRole('definition')
      .map((definition) => definition.textContent),
  ).toEqual(['0', '0', '1', '1'])
})
