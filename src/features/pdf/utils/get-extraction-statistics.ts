import { PDF_PAGE_STATUS } from '@/constants/pdf'
import type { PdfPageExtractionResult } from '@/types/pdf'

export function getPageExtractionCategory(page: PdfPageExtractionResult) {
  return page.status === PDF_PAGE_STATUS.EXTRACTED ? page.method : page.status
}

export function getExtractionStatistics(
  pages: readonly PdfPageExtractionResult[],
) {
  const counts = {
    embedded: 0,
    ocr: 0,
    [PDF_PAGE_STATUS.NO_TEXT]: 0,
    [PDF_PAGE_STATUS.FAILED]: 0,
  }

  for (const page of pages) counts[getPageExtractionCategory(page)]++

  return counts
}
