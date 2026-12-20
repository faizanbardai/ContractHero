import { PDF_PAGE_STATUS } from '@/constants/pdf'
import type { PdfPageExtractionResult } from '@/types/pdf'

export function getPdfPageText(page: PdfPageExtractionResult): string {
  return page.status === PDF_PAGE_STATUS.EXTRACTED && page.text.trim()
    ? page.text
    : ''
}

export function serializePdfText(pages: PdfPageExtractionResult[]): string {
  const orderedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber)
  const sections: string[] = []

  // Keep the PDF's page numbers so gaps identify pages with no exportable text.
  for (const page of orderedPages) {
    const text = getPdfPageText(page)
    if (text) sections.push(`--- Page ${page.pageNumber} ---\n\n${text}`)
  }

  return sections.join('\n\n')
}

export function getPdfTextFileName(pdfFileName: string): string {
  const baseName = pdfFileName.replace(/\.pdf$/i, '')
  return `${baseName || 'extracted-text'}.txt`
}
