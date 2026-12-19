import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { PdfPagination } from '@/features/pdf/components/pdf-pagination'

function PaginationExample({
  pageNumbers = [1, 2, 3],
}: {
  pageNumbers?: readonly number[]
}) {
  const [pageIndex, setPageIndex] = useState(0)

  return (
    <PdfPagination
      pageNumbers={pageNumbers}
      pageIndex={pageIndex}
      onPageChange={setPageIndex}
    />
  )
}

test('navigates between pages and disables controls at the boundaries', async () => {
  const user = userEvent.setup()
  render(<PaginationExample />)

  const previous = screen.getByRole('button', { name: 'Previous page' })
  const next = screen.getByRole('button', { name: 'Next page' })
  const first = screen.getByRole('button', { name: 'First page' })
  const last = screen.getByRole('button', { name: 'Last page' })

  expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 3')
  expect(previous).toBeDisabled()
  expect(first).toBeDisabled()

  await user.click(next)
  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 3')
  await user.click(last)
  expect(screen.getByRole('status')).toHaveTextContent('Page 3 of 3')
  expect(next).toBeDisabled()
  expect(last).toBeDisabled()
  expect(previous).toHaveFocus()

  await user.click(previous)
  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 3')
  await user.click(first)
  expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 3')
  expect(next).toHaveFocus()
})

test('rejects a missing page number and accepts a valid keyboard-submitted jump', async () => {
  const user = userEvent.setup()
  render(<PaginationExample pageNumbers={[1, 2, 4]} />)
  const input = screen.getByRole('spinbutton', { name: 'Jump to page' })
  expect(input).toHaveValue(1)

  await user.clear(input)
  await user.type(input, '3{Enter}')
  expect(input).toBeInvalid()
  expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 3')

  await user.clear(input)
  await user.type(input, '2{Enter}')
  expect(input).toBeValid()
  expect(input).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 3')
})
