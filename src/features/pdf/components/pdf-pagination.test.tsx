import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { PdfPagination } from '@/features/pdf/components/pdf-pagination'

function PaginationExample() {
  const [pageIndex, setPageIndex] = useState(0)

  return (
    <PdfPagination
      pageNumbers={[1, 2]}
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

  expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 2')
  expect(previous).toBeDisabled()

  await user.click(next)

  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 2')
  expect(next).toBeDisabled()

  await user.click(previous)

  expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 2')
  expect(previous).toBeDisabled()
})
