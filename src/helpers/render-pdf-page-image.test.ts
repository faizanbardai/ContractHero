import type { PDFPageProxy } from 'pdfjs-dist'
import { afterEach, expect, test, vi } from 'vitest'
import { OCR_CONFIG } from '@/constants/ocr'
import { TestWorker } from '../../test/fixtures/test-worker'
import { renderPdfPageImage } from './render-pdf-page-image'

afterEach(() => vi.restoreAllMocks())

function renderFixture(width = 72, height = width) {
  const png = new Blob(['fixture image'], { type: 'image/png' })
  const toBlob = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback) => callback(png))
  const renderTask = Promise.withResolvers<void>()
  const cancel = vi.fn(() =>
    renderTask.reject(new Error('Rendering cancelled')),
  )
  const canvasSizes: number[][] = []
  const render = vi.fn(({ canvas }: { canvas: HTMLCanvasElement }) => {
    canvasSizes.push([canvas.width, canvas.height])
    return { promise: renderTask.promise, cancel }
  })
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({
      width: width * scale,
      height: height * scale,
    }),
    render,
  } as unknown as PDFPageProxy
  const worker = new TestWorker()
  const controller = new AbortController()

  return {
    page,
    renderTask,
    render,
    cancel,
    toBlob,
    png,
    canvasSizes,
    worker,
    controller,
    start: () =>
      renderPdfPageImage(page, worker as unknown as Worker, controller.signal),
  }
}

test.each([
  [72, 72, 200, 200, OCR_CONFIG.targetDpi],
  [4096, 2048, 4000, 2000, 70],
  [8192, 1024, OCR_CONFIG.maxCanvasDimension, 512, 36],
])(
  'renders a %i by %i point page within configured canvas limits',
  async (width, height, canvasWidth, canvasHeight, dpi) => {
    const fixture = renderFixture(width, height)
    const result = fixture.start()
    fixture.renderTask.resolve()

    await expect(result).resolves.toEqual({ png: fixture.png, dpi })
    expect(fixture.canvasSizes).toEqual([[canvasWidth, canvasHeight]])
    const { canvas } = fixture.render.mock.calls[0][0]
    expect([canvas.width, canvas.height]).toEqual([0, 0])
    expect(fixture.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      'image/png',
    )
  },
)

test.each([0, Infinity])(
  'rejects invalid page geometry (%s) before rendering',
  async (size) => {
    const fixture = renderFixture(size)
    await expect(fixture.start()).rejects.toThrow('Unsupported OCR canvas size')
    expect(fixture.render).not.toHaveBeenCalled()
    expect(fixture.toBlob).not.toHaveBeenCalled()
  },
)

test.each([
  'render failure',
  'operator stream failure',
  'encode failure',
  'cancel',
] as const)(
  'releases the canvas and render listeners on %s',
  async (failure) => {
    const fixture = renderFixture()
    const removeWorkerListener = vi.spyOn(fixture.worker, 'removeEventListener')
    const removeAbortListener = vi.spyOn(
      fixture.controller.signal,
      'removeEventListener',
    )
    const result = fixture.start()
    let error: unknown
    switch (failure) {
      case 'render failure':
        error = new Error('Render failed')
        fixture.renderTask.reject(error)
        break
      case 'operator stream failure':
        fixture.worker.dispatchEvent(
          new MessageEvent('message', { data: { stream: 5 } }),
        )
        fixture.renderTask.resolve()
        error = 'Could not render the PDF page'
        break
      case 'encode failure':
        fixture.toBlob.mockImplementation((callback) => callback(null))
        fixture.renderTask.resolve()
        error = 'Could not encode the PDF page'
        break
      case 'cancel':
        fixture.controller.abort()
        expect(fixture.cancel).toHaveBeenCalledOnce()
        error = 'Rendering cancelled'
        break
    }

    await expect(result).rejects.toThrow(error as Error | string)
    const { canvas } = fixture.render.mock.calls[0][0]
    expect([canvas.width, canvas.height]).toEqual([0, 0])
    expect(removeWorkerListener).toHaveBeenCalledWith(
      'message',
      expect.any(Function),
    )
    expect(removeAbortListener).toHaveBeenCalledWith(
      'abort',
      expect.any(Function),
    )
    expect(fixture.toBlob).toHaveBeenCalledTimes(
      failure === 'encode failure' ? 1 : 0,
    )
  },
)
