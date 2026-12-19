import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { downloadTextFile } from './download-text-file'

const createObjectURL = vi.fn<(blob: Blob) => string>()
const revokeObjectURL = vi.fn<(url: string) => void>()
const url = 'blob:http://localhost/contracthero'

beforeEach(() => {
  vi.useFakeTimers()
  createObjectURL.mockReset().mockReturnValue(url)
  revokeObjectURL.mockReset()
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('downloads UTF-8 text and releases its temporary URL after starting the download', async () => {
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.isConnected).toBe(true)
      expect(this.href).toBe(url)
      expect(this.download).toBe('Résumé.txt')
    })

  downloadTextFile('café\n日本語', 'Résumé.txt')

  expect(click).toHaveBeenCalledOnce()
  expect(document.querySelector('a[download]')).toBeNull()
  const [[blob]] = createObjectURL.mock.calls
  expect(blob.type).toBe('text/plain;charset=utf-8')
  await expect(blob.text()).resolves.toBe('café\n日本語')
  expect(revokeObjectURL).not.toHaveBeenCalled()
  vi.runOnlyPendingTimers()
  expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(url)
})

test('removes the link and schedules URL cleanup if the click fails', () => {
  const error = new Error('Download blocked')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
    throw error
  })
  expect(() => downloadTextFile('Text', 'example.txt')).toThrow(error)
  expect(document.querySelector('a[download]')).toBeNull()
  vi.runOnlyPendingTimers()
  expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(url)
})

test('surfaces object URL initialization errors without attempting a download', () => {
  createObjectURL.mockImplementation(() => {
    throw new Error('URL unavailable')
  })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click')
  expect(() => downloadTextFile('Text', 'example.txt')).toThrow(
    'URL unavailable',
  )
  expect(click).not.toHaveBeenCalled()
  expect(revokeObjectURL).not.toHaveBeenCalled()
})
