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
    completedPages: [embeddedPage, { ...embeddedPage, pageNumber: 2 }],
    pageCount: 5,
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
    '2 of 5 pages processed',
  )
  expect(documentProgress).toHaveAttribute('value', '2')
  expect(documentProgress).toHaveAttribute('max', '5')
  expect(
    screen.getByRole('heading', { name: 'Reading embedded text' }),
  ).toBeVisible()

  const pageStatus = within(
    screen.getByRole('region', { name: 'Page extraction status' }),
  )
  const [active, latest, earliest, next, last] =
    pageStatus.getAllByRole('listitem')
  expect(active).toHaveTextContent(/Page 3\s*Processing/)
  expect(active).toHaveAttribute('aria-current', 'step')
  expect(active).toHaveClass('sticky', 'top-0')
  expect(latest).toHaveTextContent(/Page 2\s*Embedded text/)
  expect(earliest).toHaveTextContent(/Page 1\s*Embedded text/)
  expect(next).toHaveTextContent(/Page 4\s*Pending/)
  expect(last).toHaveTextContent(/Page 5\s*Pending/)
})

test('announces OCR stages and exposes page recognition separately from document progress', () => {
  const extracting = {
    status: 'extracting',
    file,
    completedPages: [embeddedPage],
    pageCount: 3,
  } as const
  const update = renderStatus({ ...extracting, stage: 'ocr-initializing' })
  const announcement = screen.getByRole('status')
  expect(announcement).toHaveTextContent('Initializing OCR for page 2…')
  const ocrBar = screen.getByRole('progressbar', {
    name: 'OCR initialization on page 2',
  })
  expect(ocrBar).not.toHaveAttribute('value')

  update({ ...extracting, stage: 'ocr-preparing' })
  expect(announcement).toHaveTextContent('Preparing page 2 for OCR…')
  expect(
    screen.getByRole('progressbar', { name: 'OCR preparation on page 2' }),
  ).toBe(ocrBar)
  expect(ocrBar).not.toHaveAttribute('value')

  update({ ...extracting, stage: 'ocr-recognizing', ocrPercent: 65 })
  expect(announcement).toHaveTextContent('Recognizing text with OCR on page 2…')
  expect(
    screen.getByRole('heading', { name: 'Recognizing text' }),
  ).toBeVisible()
  expect(screen.getByText('OCR', { exact: true })).toBeVisible()
  expect(
    screen.getByRole('progressbar', { name: 'OCR recognition on page 2' }),
  ).toBe(ocrBar)
  expect(ocrBar).toHaveAttribute('value', '65')
  expect(
    screen.getByRole('progressbar', { name: 'Document progress' }),
  ).toHaveAttribute('aria-valuetext', '1 of 3 pages processed')

  const nextPage = {
    ...extracting,
    completedPages: [
      embeddedPage,
      { ...embeddedPage, pageNumber: 2, method: 'ocr' },
    ],
  } as const
  update({ ...nextPage, stage: 'embedded' })
  expect(ocrBar).toBeInTheDocument()
  expect(screen.queryByRole('progressbar', { name: /OCR/ })).toBeNull()
  update({ ...nextPage, stage: 'ocr-preparing' })
  expect(
    screen.getByRole('progressbar', { name: 'OCR preparation on page 3' }),
  ).toBe(ocrBar)
  expect(ocrBar).not.toHaveAttribute('value')

  update({ ...nextPage, stage: 'ocr-recognizing', ocrPercent: 12 })
  expect(ocrBar).toHaveAccessibleName('OCR recognition on page 3')
  expect(ocrBar).toHaveAttribute('value', '12')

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
