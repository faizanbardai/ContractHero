export async function readPdfBytes(
  blob: Blob,
  signal: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  signal.throwIfAborted()
  // FileReader lets cancellation stop the underlying read.
  const reader = new FileReader()
  const { promise, resolve, reject } = Promise.withResolvers<ArrayBuffer>()
  const readError = () => reader.error ?? new Error('Could not read the PDF')
  const abort = () => {
    reject(signal.reason)
    reader.abort()
  }

  reader.onload = () => {
    if (reader.result instanceof ArrayBuffer) resolve(reader.result)
    else reject(readError())
  }
  reader.onerror = () => reject(readError())
  signal.addEventListener('abort', abort, { once: true })

  try {
    reader.readAsArrayBuffer(blob)
    const bytes = await promise
    signal.throwIfAborted()
    return new Uint8Array(bytes)
  } finally {
    signal.removeEventListener('abort', abort)
    reader.onload = null
    reader.onerror = null
  }
}
