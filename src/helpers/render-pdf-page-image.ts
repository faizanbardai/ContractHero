import type { PDFPageProxy } from 'pdfjs-dist'
import { OCR_CONFIG } from '@/constants/ocr'

const PDF_POINTS_PER_INCH = 72
// Matches StreamKind.ERROR in the bundled PDF.js message handler.
const PDFJS_STREAM_ERROR = 5

export async function renderPdfPageImage(
  page: PDFPageProxy,
  browserWorker: Worker,
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  const { width, height } = page.getViewport({ scale: 1 })
  const { targetDpi, maxCanvasDimension, maxCanvasPixels } = OCR_CONFIG
  // Limit resolution by the longest edge and the pixel area. Area grows with scale squared.
  const scale = Math.min(
    targetDpi / PDF_POINTS_PER_INCH,
    maxCanvasDimension / Math.max(width, height),
    Math.sqrt(maxCanvasPixels / (width * height)),
  )
  const viewport = page.getViewport({ scale })
  const canvasWidth = Math.floor(viewport.width)
  const canvasHeight = Math.floor(viewport.height)
  if (
    !Number.isFinite(canvasWidth) ||
    !Number.isFinite(canvasHeight) ||
    canvasWidth < 1 ||
    canvasHeight < 1 ||
    Math.max(canvasWidth, canvasHeight) > maxCanvasDimension ||
    canvasWidth * canvasHeight > maxCanvasPixels
  ) {
    throw new Error('Unsupported OCR canvas size')
  }

  const canvas = document.createElement('canvas')
  try {
    canvas.width = canvasWidth
    canvas.height = canvasHeight
    const render = page.render({ canvas, viewport, background: '#ffffff' })
    const cancelRender = () => render.cancel()
    let renderFailed = false
    // The operator list is the only open stream during this sequential render.
    // PDF.js can resolve render.promise after truncating an errored operator list.
    const watchRenderError = ({ data }: MessageEvent<{ stream?: number }>) => {
      renderFailed ||= data?.stream === PDFJS_STREAM_ERROR
    }
    signal.addEventListener('abort', cancelRender, { once: true })
    browserWorker.addEventListener('message', watchRenderError)
    try {
      await render.promise
      signal.throwIfAborted()
      if (renderFailed) throw new Error('Could not render the PDF page')
    } finally {
      signal.removeEventListener('abort', cancelRender)
      browserWorker.removeEventListener('message', watchRenderError)
    }

    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode the PDF page'))
      }, 'image/png')
    })
    signal.throwIfAborted()
    // Pass the actual rendered DPI to OCR after applying the canvas limits.
    return { png, dpi: Math.max(1, Math.round(scale * PDF_POINTS_PER_INCH)) }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
