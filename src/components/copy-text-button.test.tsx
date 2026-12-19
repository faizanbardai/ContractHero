import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { copyText } from '@/helpers/copy-text'
import { CopyTextButton } from './copy-text-button'

vi.mock('@/helpers/copy-text', () => ({ copyText: vi.fn() }))
const copy = vi.mocked(copyText)
afterEach(() => {
  copy.mockReset()
})

test('prevents a second pending copy and announces failure and success on retry', async () => {
  const user = userEvent.setup()
  const pending = Promise.withResolvers<void>()
  copy.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(undefined)
  render(
    <CopyTextButton
      label="Copy page"
      accessibleLabel="Copy page 4"
      text="Extracted text"
    />,
  )

  const button = screen.getByRole('button', { name: 'Copy page 4' })
  await user.tab()
  expect(button).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(button).toHaveAttribute('aria-disabled', 'true')
  await user.keyboard('{Enter}')
  expect(copy).toHaveBeenCalledOnce()

  await act(() => pending.reject(new Error('Clipboard unavailable')))
  expect(screen.getByRole('status')).toHaveTextContent(
    /could not copy the text/i,
  )
  expect(button).not.toHaveAttribute('aria-disabled')

  await user.keyboard('{Enter}')
  expect(screen.getByRole('status')).toHaveTextContent('Copied to clipboard.')
  expect(copy).toHaveBeenCalledTimes(2)
})
