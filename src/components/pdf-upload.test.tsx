import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { processPdf } from '@/helpers/process-pdf'
import type { PdfProcessingResult } from '@/types/pdf'
import { PdfUpload } from './pdf-upload'

vi.mock('@/helpers/process-pdf', () => ({ processPdf: vi.fn() }))
const processing = vi.mocked(processPdf)

function setup() {
  const user = userEvent.setup()
  render(
    <PdfUpload>
      <h1>Start with a PDF.</h1>
    </PdfUpload>,
  )
  const input = screen.getByLabelText<HTMLInputElement>('Choose a PDF file')
  return { user, input }
}

function pdf(name: string) {
  return new File(['mock document'], name, { type: 'application/pdf' })
}

beforeEach(() => {
  processing.mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('opens the file picker with the keyboard and restores the introductory view on removal', async () => {
  const job = Promise.withResolvers<PdfProcessingResult>()
  processing.mockReturnValueOnce(job.promise)
  const { user, input } = setup()
  const picker = vi.spyOn(input, 'click')
  const uploadArea = screen.getByRole('group', {
    name: 'Choose a PDF file or drop it here',
  })

  expect(
    screen.getByRole('heading', { name: 'Start with a PDF.' }),
  ).toBeVisible()
  await user.tab()
  expect(uploadArea).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(picker).toHaveBeenCalledOnce()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Browse files' })).toHaveFocus()
  await user.keyboard(' ')
  expect(picker).toHaveBeenCalledTimes(2)

  const file = pdf('agreement.pdf')
  await user.upload(input, file)
  expect(processing).toHaveBeenCalledWith(
    file,
    expect.any(AbortSignal),
    expect.any(Function),
  )
  expect(
    screen.getByRole('heading', { name: 'PDF workspace' }),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Start with a PDF.' }),
  ).not.toBeInTheDocument()
  const selected = screen.getByRole('group', {
    name: /selected file: agreement\.pdf/i,
  })
  expect(within(selected).getByText('agreement.pdf')).toBeVisible()
  expect(within(selected).getByText('13 bytes')).toBeVisible()
  expect(
    within(selected).getByRole('button', { name: 'Replace' }),
  ).toBeEnabled()

  await user.click(
    within(selected).getByRole('button', { name: 'Remove selected file' }),
  )
  expect(
    screen.getByRole('heading', { name: 'Start with a PDF.' }),
  ).toBeVisible()
  expect(
    screen.getByRole('group', { name: 'Choose a PDF file or drop it here' }),
  ).toHaveFocus()
  expect(input).toHaveValue('')
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  await act(() => job.resolve({ status: 'failed', error: 'DOCUMENT_FAILED' }))
})

test('shows drag feedback and passes the dropped file to processing', async () => {
  const file = pdf('dropped.pdf')
  processing.mockResolvedValueOnce({
    status: 'failed',
    error: 'INVALID_SIGNATURE',
  })
  setup()
  const area = screen.getByRole('group', {
    name: 'Choose a PDF file or drop it here',
  })
  const dataTransfer = { files: [file], dropEffect: 'none' }

  fireEvent.dragEnter(area, { dataTransfer })
  expect(within(area).getByText('Drop your PDF here')).toBeVisible()
  fireEvent.dragLeave(area, { dataTransfer })
  expect(within(area).getByText('Drag and drop your PDF here')).toBeVisible()

  fireEvent.dragEnter(area, { dataTransfer })
  fireEvent.dragOver(area, { dataTransfer })
  expect(dataTransfer.dropEffect).toBe('copy')
  fireEvent.drop(area, { dataTransfer })
  expect(
    await screen.findByText(/does not have a valid PDF signature/),
  ).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent(
    /does not have a valid PDF signature/,
  )
  expect(processing.mock.calls[0]?.[0]).toBe(file)
  expect(screen.queryByText('Drop your PDF here')).not.toBeInTheDocument()
})

test('cancels from the workspace and retries the selected file', async () => {
  const job = Promise.withResolvers<PdfProcessingResult>()
  processing.mockReturnValueOnce(job.promise)
  processing.mockResolvedValueOnce({
    status: 'failed',
    error: 'DOCUMENT_FAILED',
  })
  const { user, input } = setup()
  const file = pdf('agreement.pdf')
  await user.upload(input, file)
  const [, , reportProgress] = processing.mock.calls[0]!
  act(() =>
    reportProgress({ pageCount: 1, completedPages: [], stage: 'embedded' }),
  )
  expect(
    screen.getByRole('region', { name: 'Document progress' }),
  ).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('status')).toHaveTextContent(
    'PDF processing cancelled.',
  )
  expect(
    screen.getByRole('group', { name: /selected file: agreement\.pdf/i }),
  ).toHaveFocus()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('region', { name: 'Extraction results' }),
  ).not.toBeInTheDocument()
  await act(() => job.resolve({ status: 'failed', error: 'DOCUMENT_FAILED' }))

  await user.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByText(/we could not open this PDF/i)).toBeVisible()
  expect(processing.mock.calls.map(([selectedFile]) => selectedFile)).toEqual([
    file,
    file,
  ])
  expect(screen.getByRole('status')).not.toHaveTextContent(
    'PDF processing cancelled.',
  )
  expect(
    screen.getByRole('heading', { name: 'PDF workspace' }),
  ).toBeInTheDocument()
})

test('replaces a document, clears its results during validation, and resets page navigation', async () => {
  // jsdom has no layout or ResizeObserver. The production list still renders.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  processing.mockResolvedValueOnce({
    status: 'completed',
    hasText: true,
    pageCount: 2,
    pages: [
      {
        pageNumber: 1,
        status: 'extracted',
        method: 'embedded',
        text: 'Original first page',
      },
      {
        pageNumber: 2,
        status: 'extracted',
        method: 'ocr',
        text: 'Original second page',
      },
    ],
  })
  const replacement = Promise.withResolvers<PdfProcessingResult>()
  processing.mockReturnValueOnce(replacement.promise)
  const { user, input } = setup()
  await user.upload(input, pdf('original.pdf'))
  expect(await screen.findByText('Original first page')).toBeVisible()
  const list = within(screen.getByRole('navigation', { name: 'Pages' }))
  const first = list.getByRole('button', {
    name: /^Page 1\s*Embedded text$/,
  })
  const second = list.getByRole('button', {
    name: /^Page 2\s*OCR$/,
  })
  expect(first).toHaveAttribute('aria-current', 'page')
  expect(first).toHaveAccessibleDescription(/use the up and down arrow keys/i)
  expect(second).toHaveAttribute('tabindex', '-1')
  first.focus()
  await user.keyboard('{ArrowDown}')
  expect(second).toHaveFocus()
  expect(second).toHaveAttribute('aria-current', 'page')
  expect(first).not.toHaveAttribute('aria-current')
  await user.keyboard('{Home}')
  expect(first).toHaveFocus()
  expect(first).toHaveAttribute('aria-current', 'page')
  await user.keyboard('{End}')
  expect(second).toHaveFocus()
  expect(second).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('region', { name: 'Page 2' })).toHaveTextContent(
    'Original second page',
  )

  const picker = vi.spyOn(input, 'click')
  await user.click(screen.getByRole('button', { name: 'Replace' }))
  expect(picker).toHaveBeenCalledOnce()
  await user.upload(input, pdf('replacement.pdf'))
  expect(
    screen.getByRole('progressbar', { name: 'PDF validation' }),
  ).toBeVisible()
  expect(
    screen.queryByRole('region', { name: 'Extraction results' }),
  ).not.toBeInTheDocument()
  expect(screen.queryByText('Original second page')).not.toBeInTheDocument()
  await act(() =>
    replacement.resolve({
      status: 'completed',
      hasText: true,
      pageCount: 1,
      pages: [
        {
          pageNumber: 1,
          status: 'extracted',
          method: 'embedded',
          text: 'Replacement text',
        },
      ],
    }),
  )

  const selected = screen.getByRole('group', {
    name: /selected file: replacement\.pdf/i,
  })
  expect(within(selected).getByText('13 bytes · 1 page')).toBeVisible()
  expect(
    screen.getByRole('region', { name: 'Extracted text' }),
  ).toHaveTextContent('Replacement text')
  expect(
    screen.queryByRole('navigation', { name: 'Page navigation' }),
  ).not.toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Cancel' }),
  ).not.toBeInTheDocument()
})
