import { afterEach, expect, test, vi } from 'vitest'
import { readPdfBytes } from './read-pdf-bytes'

afterEach(() => vi.restoreAllMocks())

function interceptRead() {
  const started = Promise.withResolvers<FileReader>()
  vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementation(
    function (this: FileReader) {
      started.resolve(this)
    },
  )
  return started.promise
}

test('reads exact binary bytes from a Blob', async () => {
  const bytes = new Uint8Array([0x25, 0x50, 0xff, 0x00])
  await expect(
    readPdfBytes(new Blob([bytes]), new AbortController().signal),
  ).resolves.toEqual(bytes)
})

test('interrupts a pending read and removes its listeners', async () => {
  const started = interceptRead()
  const controller = new AbortController()
  const removeListener = vi.spyOn(controller.signal, 'removeEventListener')
  const result = readPdfBytes(new Blob(), controller.signal)
  const reader = await started
  const abort = vi.spyOn(reader, 'abort')

  controller.abort()

  await expect(result).rejects.toBe(controller.signal.reason)
  expect(abort).toHaveBeenCalledOnce()
  expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function))
  expect(reader.onload).toBeNull()
  expect(reader.onerror).toBeNull()
})

test('surfaces the underlying error for an unreadable file', async () => {
  const started = interceptRead()
  const result = readPdfBytes(new Blob(), new AbortController().signal)
  const reader = await started
  const error = new DOMException('File became unreadable', 'NotReadableError')
  vi.spyOn(reader, 'error', 'get').mockReturnValue(error)
  reader.dispatchEvent(new ProgressEvent('error'))

  await expect(result).rejects.toBe(error)
  expect(reader.onload).toBeNull()
  expect(reader.onerror).toBeNull()
})

test('rejects a load event without an ArrayBuffer result', async () => {
  const started = interceptRead()
  const result = readPdfBytes(new Blob(), new AbortController().signal)
  const reader = await started
  reader.dispatchEvent(new ProgressEvent('load'))
  await expect(result).rejects.toThrow('Could not read the PDF')
})
