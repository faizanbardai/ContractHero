import { expect, test } from 'vitest'
import { getExtractionStatistics } from './get-extraction-statistics'

test('counts each page once by method on success and by status otherwise', () => {
  const counts = getExtractionStatistics([
    { pageNumber: 1, status: 'extracted', method: 'embedded', text: 'A' },
    {
      pageNumber: 2,
      status: 'extracted',
      method: 'ocr',
      text: 'B',
      ocrConfidence: 90,
    },
    { pageNumber: 3, status: 'no-text', method: 'ocr', text: '' },
    { pageNumber: 4, status: 'failed', method: 'embedded' },
    { pageNumber: 5, status: 'failed', method: 'ocr' },
  ])
  expect(counts).toEqual({ embedded: 1, ocr: 1, 'no-text': 1, failed: 2 })
  expect(Object.values(counts).reduce((total, count) => total + count, 0)).toBe(
    5,
  )
})

test('reports zero in all categories for an empty collection', () => {
  expect(getExtractionStatistics([])).toEqual({
    embedded: 0,
    ocr: 0,
    'no-text': 0,
    failed: 0,
  })
})
