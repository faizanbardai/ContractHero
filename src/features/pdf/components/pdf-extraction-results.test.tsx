import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { copyText } from '@/helpers/copy-text'
import { downloadTextFile } from '@/helpers/download-text-file'
import type { PdfExtractionResult, PdfPageExtractionResult } from '@/types/pdf'
import { PdfExtractionResults } from './pdf-extraction-results'

vi.mock('@/helpers/copy-text', () => ({ copyText: vi.fn() }))
vi.mock('@/helpers/download-text-file', () => ({ downloadTextFile: vi.fn() }))

const copy = vi.mocked(copyText)
const download = vi.mocked(downloadTextFile)
const embeddedText = 'First line\n  <button>Keep as text</button>'
const embedded = {
  pageNumber: 1,
  method: 'embedded',
  status: 'extracted',
  text: embeddedText,
} satisfies PdfPageExtractionResult
const ocr = {
  pageNumber: 2,
  method: 'ocr',
  status: 'extracted',
  text: 'Recognized text',
  ocrConfidence: 92.4,
} satisfies PdfPageExtractionResult
const blank = {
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

function Results({ result }: { result: PdfExtractionResult }) {
  const [pageIndex, setPageIndex] = useState(0)
  return (
    <PdfExtractionResults
      fileName="agreement.pdf"
      result={result}
      headingRef={null}
      pageIndex={pageIndex}
      onPageChange={setPageIndex}
    />
  )
}

beforeEach(() => {
  copy.mockReset().mockResolvedValue(undefined)
  download.mockReset()
})

test('preserves extracted text as plain text and shows OCR confidence on the OCR page', async () => {
  const user = userEvent.setup()
  render(
    <Results
      result={{
        status: 'completed',
        pageCount: 2,
        pages: [embedded, ocr],
        hasText: true,
      }}
    />,
  )
  const firstPage = screen.getByRole('region', { name: 'Page 1' })
  expect(firstPage.textContent).toBe(embeddedText)
  expect(within(firstPage).queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('Embedded text', { exact: true })).toBeVisible()
  expect(screen.queryByText(/OCR confidence estimate/)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Next page' }))
  const secondPage = within(screen.getByRole('region', { name: 'Page 2' }))
  expect(secondPage.getByText('Recognized text')).toBeVisible()
  expect(screen.getByText('OCR', { exact: true })).toBeVisible()
  expect(secondPage.getByText('OCR confidence estimate 92%')).toBeVisible()
  expect(
    screen.queryByText('Embedded text', { exact: true }),
  ).not.toBeInTheDocument()
})

test('keeps readable pages available alongside failed pages', async () => {
  const user = userEvent.setup()
  render(
    <Results
      result={{
        status: 'partially-completed',
        pageCount: 2,
        pages: [embedded, failed],
        hasText: true,
      }}
    />,
  )
  expect(screen.getByRole('region', { name: 'Page 1' }).textContent).toBe(
    embeddedText,
  )
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  expect(screen.getByRole('region', { name: 'Page 2' })).toHaveTextContent(
    'We could not extract text from this page.',
  )
  expect(screen.getByText('Failed', { exact: true })).toBeVisible()
  expect(
    screen.queryByRole('button', { name: 'Copy page 2' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy all' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Download TXT' })).toBeEnabled()
})

test('renders a blank page and disables document actions without extractable text', async () => {
  const user = userEvent.setup()
  render(
    <Results
      result={{
        status: 'completed',
        pageCount: 1,
        pages: [blank],
        hasText: false,
      }}
    />,
  )
  expect(
    screen.getByRole('region', { name: 'Extracted text' }),
  ).toHaveTextContent('This page has no extractable text.')
  expect(screen.getByText('No text', { exact: true })).toBeVisible()
  expect(
    screen.queryByRole('button', { name: 'Copy page 1' }),
  ).not.toBeInTheDocument()
  expect(screen.queryByText(/OCR confidence estimate/)).not.toBeInTheDocument()
  const copyButton = screen.getByRole('button', { name: 'Copy text' })
  const downloadTxt = screen.getByRole('button', { name: 'Download TXT' })
  expect(copyButton).toBeDisabled()
  expect(downloadTxt).toBeDisabled()
  await user.click(copyButton)
  await user.click(downloadTxt)
  expect(copy).not.toHaveBeenCalled()
  expect(download).not.toHaveBeenCalled()
})

test('offers one copy action for a single page and copies its text without a heading', async () => {
  const user = userEvent.setup()
  render(
    <Results
      result={{
        status: 'completed',
        pageCount: 1,
        pages: [embedded],
        hasText: true,
      }}
    />,
  )

  expect(
    screen.queryByRole('heading', { name: 'Page 1' }),
  ).not.toBeInTheDocument()
  const copyButton = screen.getByRole('button', { name: 'Copy text' })
  expect(screen.getAllByRole('button', { name: /^Copy/ })).toEqual([copyButton])
  await user.click(copyButton)
  expect(copy).toHaveBeenCalledExactlyOnceWith(embeddedText)

  const downloadButton = screen.getByRole('button', { name: 'Download TXT' })
  download.mockImplementationOnce(() => {
    throw new Error('Download unavailable')
  })
  await user.click(downloadButton)
  expect(screen.getByText(/try again or use Copy text/i)).toBeVisible()
  await user.click(downloadButton)
  expect(
    screen.getByText(/use Copy text to copy the extracted text/i),
  ).toBeVisible()
  expect(download).toHaveBeenLastCalledWith(
    `--- Page 1 ---\n\n${embeddedText}`,
    'agreement.txt',
  )
})

test('handles an empty result without page navigation or export controls', () => {
  render(
    <Results
      result={{
        status: 'failed',
        error: 'ALL_PAGES_FAILED',
        pageCount: 0,
        pages: [],
        hasText: false,
      }}
    />,
  )
  expect(
    screen.getByRole('region', { name: 'Extraction results' }),
  ).toBeVisible()
  expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('copies the active page and sends the complete document to copy and download actions', async () => {
  const user = userEvent.setup()
  render(
    <Results
      result={{
        status: 'completed',
        pageCount: 2,
        pages: [embedded, ocr],
        hasText: true,
      }}
    />,
  )
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  await user.click(screen.getByRole('button', { name: 'Copy page 2' }))
  expect(copy).toHaveBeenNthCalledWith(1, ocr.text)

  await user.click(screen.getByRole('button', { name: 'Copy all' }))
  const [documentText] = copy.mock.calls[1]!
  expect(documentText).toContain(embeddedText)
  expect(documentText).toContain(ocr.text)

  const downloadTxt = screen.getByRole('button', { name: 'Download TXT' })
  download.mockImplementationOnce(() => {
    throw new Error('Download unavailable')
  })
  await user.click(downloadTxt)
  expect(download).toHaveBeenCalledWith(documentText, 'agreement.txt')
  const failure = screen.getByText(/could not start the TXT download/i)
  expect(failure.closest('[role="status"]')).toBeInTheDocument()

  await user.click(downloadTxt)
  expect(screen.getByText(/if the TXT file doesn't appear/i)).toBeVisible()
  expect(failure).not.toBeInTheDocument()
})
