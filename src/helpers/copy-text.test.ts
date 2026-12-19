import { afterEach, expect, test, vi } from 'vitest'
import { copyText } from './copy-text'
import { getPdfPageText, serializePdfText } from './pdf-text-export'

afterEach(() => vi.unstubAllGlobals())

test('copies complete document text and individual page text', async () => {
  const writeText = vi.fn<Clipboard['writeText']>().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const page = {
    pageNumber: 2,
    status: 'extracted',
    method: 'embedded',
    text: 'Line one\nLínea dos',
  } as const

  await expect(copyText(serializePdfText([page]))).resolves.toBeUndefined()
  await expect(copyText(getPdfPageText(page))).resolves.toBeUndefined()
  expect(writeText.mock.calls).toEqual([
    ['--- Page 2 ---\n\nLine one\nLínea dos'],
    ['Line one\nLínea dos'],
  ])
})

test('reports that clipboard access is unavailable', async () => {
  vi.stubGlobal('navigator', {})
  await expect(copyText('Text')).rejects.toThrow(
    'Clipboard access is unavailable',
  )
})

test('propagates clipboard permission failures', async () => {
  const error = new DOMException('Clipboard denied', 'NotAllowedError')
  vi.stubGlobal('navigator', {
    clipboard: { writeText: vi.fn().mockRejectedValue(error) },
  })
  await expect(copyText('Text')).rejects.toBe(error)
})
