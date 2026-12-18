import { PDF_EXTRACTION_MESSAGES } from '@/constants/pdf'
import type { PdfExtractionResult } from '@/types/pdf'

export function getPdfExtractionSummary(result: PdfExtractionResult) {
  const pages = result.status === 'completed' ? result.pages : []
  const counts = { extracted: 0, 'no-text': 0, failed: 0 }
  for (const page of pages) counts[page.status]++

  let message = ''
  if (result.status === 'failed') {
    message = PDF_EXTRACTION_MESSAGES.DOCUMENT_FAILED
  } else if (counts.failed === pages.length && counts.failed > 0) {
    message = PDF_EXTRACTION_MESSAGES.ALL_PAGES_FAILED
  } else if (counts.extracted === 0) {
    message = counts.failed
      ? PDF_EXTRACTION_MESSAGES.NO_TEXT_ON_READABLE_PAGES
      : PDF_EXTRACTION_MESSAGES.NO_TEXT
  } else if (counts.failed) {
    message = PDF_EXTRACTION_MESSAGES.SOME_PAGES_FAILED
  }

  return { pages, counts, message }
}
