import type { PDFDocumentProxy } from 'pdfjs-dist'

export async function withPdfDocument<T>(
  file: File,
  process: (document: PDFDocumentProxy) => T | Promise<T>,
  {
    signal,
    stopAtErrors,
  }: { signal?: AbortSignal; stopAtErrors?: boolean } = {},
): Promise<T> {
  if (typeof window === 'undefined') {
    throw new Error('PDF processing requires a browser')
  }

  signal?.throwIfAborted()
  const data = new Uint8Array(await file.arrayBuffer())
  signal?.throwIfAborted()

  const pdfjs = await import('pdfjs-dist')
  signal?.throwIfAborted()
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()

  const loadingTask = pdfjs.getDocument({
    data,
    cMapUrl: '/pdfjs/cmaps/',
    disableWorkerRendering: true,
    stopAtErrors,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  })

  try {
    const passwordRequired = new Promise<never>((_, reject) => {
      loadingTask.onPassword = () => {
        const error = new Error('Password required')
        error.name = 'PasswordException'
        reject(error)
      }
    })

    const document = await Promise.race([loadingTask.promise, passwordRequired])
    signal?.throwIfAborted()
    return await process(document)
  } finally {
    await loadingTask.destroy().catch(() => undefined)
  }
}
