import { render, screen, within } from '@testing-library/react'
import { createRef } from 'react'
import { expect, test, vi } from 'vitest'
import type { PdfPageExtractionResult, PdfProcessingState } from '@/types/pdf'
import { PdfProcessingStatus } from './pdf-processing-status'

const file = new File([], 'agreement.pdf', { type: 'application/pdf' })
const embeddedPage = {
  pageNumber: 1,
  status: 'extracted',
  method: 'embedded',
  text: 'First page',
} satisfies PdfPageExtractionResult

function renderStatus(state: PdfProcessingState) {
  const props = {
    actionButtonRef: createRef<HTMLButtonElement>(),
    progressRef: createRef<HTMLElement>(),
    onCancel: vi.fn(),
    onRetry: vi.fn(),
    restoreFocus: vi.fn(),
  }
  const { rerender } = render(<PdfProcessingStatus {...props} state={state} />)
  return (next: PdfProcessingState) =>
    rerender(<PdfProcessingStatus {...props} state={next} />)
}

test('announces validation and tracks embedded progress and active pages', () => {
  const update = renderStatus({ status: 'validating', file })
  expect(screen.getByRole('status')).toHaveTextContent('Validating PDF…')
  expect(
    screen.getByRole('progressbar', { name: 'PDF validation' }),
  ).not.toHaveAttribute('value')

  update({
    status: 'extracting',
    file,
    stage: 'embedded',
    completedPages: [embeddedPage],
    pageCount: 3,
  })
  expect(screen.getByRole('status')).toHaveTextContent(
    'Extracting text from PDF…',
  )
  expect(
    screen.queryByRole('progressbar', { name: 'PDF validation' }),
  ).not.toBeInTheDocument()
  const documentProgress = screen.getByRole('progressbar', {
    name: 'Document progress',
  })
  expect(documentProgress).toHaveAttribute(
    'aria-valuetext',
    '1 of 3 pages processed',
  )
  expect(documentProgress).toHaveAttribute('value', '1')
  expect(documentProgress).toHaveAttribute('max', '3')
  expect(
    screen.getByRole('heading', { name: 'Reading embedded text' }),
  ).toBeVisible()

  const pageStatus = within(
    screen.getByRole('region', { name: 'Page extraction status' }),
  )
  const [first, second, third] = pageStatus.getAllByRole('listitem')
  expect(first).toHaveTextContent(/Page 1\s*PDF\.js/)
  expect(second).toHaveTextContent(/Page 2\s*Processing/)
  expect(second).toHaveAttribute('aria-current', 'step')
  expect(third).toHaveTextContent(/Page 3\s*Pending/)
})

test('announces OCR stages and exposes page recognition separately from document progress', () => {
  const extracting = {
    status: 'extracting',
    file,
    completedPages: [embeddedPage],
    pageCount: 2,
  } as const
  const update = renderStatus({ ...extracting, stage: 'ocr-initializing' })
  const announcement = screen.getByRole('status')
  expect(announcement).toHaveTextContent('Initializing OCR for page 2…')
  expect(
    screen.getByRole('progressbar', { name: 'OCR initialization on page 2' }),
  ).not.toHaveAttribute('value')

  update({ ...extracting, stage: 'ocr-preparing' })
  expect(announcement).toHaveTextContent('Preparing page 2 for OCR…')
  expect(
    screen.queryByRole('progressbar', { name: /OCR/ }),
  ).not.toBeInTheDocument()

  update({ ...extracting, stage: 'ocr-recognizing', ocrPercent: 65 })
  expect(announcement).toHaveTextContent('Recognizing text with OCR on page 2…')
  expect(
    screen.getByRole('heading', { name: 'Recognizing text' }),
  ).toBeVisible()
  expect(screen.getByText('OCR', { exact: true })).toBeVisible()
  expect(
    screen.getByRole('progressbar', { name: 'OCR recognition on page 2' }),
  ).toHaveAttribute('value', '65')
  expect(
    screen.getByRole('progressbar', { name: 'Document progress' }),
  ).toHaveAttribute('aria-valuetext', '1 of 2 pages processed')

  update({ ...extracting, stage: 'complete' })
  expect(announcement).toHaveTextContent('Finishing extraction…')
  expect(
    screen.queryByRole('progressbar', { name: /OCR/ }),
  ).not.toBeInTheDocument()
})

test('announces partial failure and clears outdated messages and actions as processing resumes', () => {
  const pages: PdfPageExtractionResult[] = [
    embeddedPage,
    { pageNumber: 2, status: 'failed', method: 'ocr' },
  ]
  const update = renderStatus({
    status: 'partially-completed',
    file,
    pages,
    pageCount: 2,
    hasText: true,
  })
  const announcement = screen.getByRole('status')
  expect(announcement).toHaveTextContent(
    /some pages could not be read.*review the available text/i,
  )
  expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled()

  update({ status: 'validating', file })
  expect(announcement).toHaveTextContent(/^Validating PDF…$/)
  expect(
    screen.queryByRole('button', { name: 'Retry' }),
  ).not.toBeInTheDocument()

  update({
    status: 'completed',
    file,
    pages: [{ pageNumber: 1, status: 'no-text', method: 'ocr', text: '' }],
    pageCount: 1,
    hasText: false,
  })
  expect(announcement).toHaveTextContent(
    'Extraction complete. This PDF contains no extractable text.',
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
