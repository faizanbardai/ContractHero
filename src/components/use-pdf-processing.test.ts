import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { processPdf } from '@/helpers/process-pdf'
import type { PdfPageExtractionResult, PdfProcessingResult } from '@/types/pdf'
import { pdfFile } from '../../test/fixtures/pdfs'
import { usePdfProcessing } from './use-pdf-processing'

vi.mock('@/helpers/process-pdf')

const process = vi.mocked(processPdf)
const page = {
  pageNumber: 1,
  method: 'embedded',
  status: 'extracted',
  text: 'Extracted',
} satisfies PdfPageExtractionResult
const completed = {
  status: 'completed',
  pageCount: 1,
  pages: [page],
  hasText: true,
} satisfies PdfProcessingResult
const failed = {
  status: 'failed',
  error: 'DOCUMENT_FAILED',
} satisfies PdfProcessingResult
let frames: Map<number, FrameRequestCallback>
let cancelFrame: ReturnType<typeof vi.fn<(frame: number) => void>>

beforeEach(() => {
  process.mockReset()
  frames = new Map()
  let nextFrame = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback)
    return nextFrame
  })
  cancelFrame = vi.fn((frame: number) => {
    frames.delete(frame)
  })
  vi.stubGlobal('cancelAnimationFrame', cancelFrame)
})

afterEach(() => vi.unstubAllGlobals())

function nextProcessingCall() {
  const started = Promise.withResolvers<Parameters<typeof processPdf>>()
  const finished = Promise.withResolvers<PdfProcessingResult>()
  process.mockImplementationOnce((...args) => {
    started.resolve(args)
    return finished.promise
  })
  return { started: started.promise, finished }
}

test('moves from idle through validation and extraction to completion and batches page progress', async () => {
  const job = nextProcessingCall()
  const file = pdfFile()
  const { result } = renderHook(usePdfProcessing)
  expect(result.current.state).toEqual({ status: 'idle' })

  act(() => result.current.start(file))
  expect(result.current.state).toEqual({ status: 'validating', file })
  const [, , progress] = await job.started

  act(() => progress({ stage: 'embedded', pageCount: 2, completedPages: [] }))
  expect(result.current.state).toEqual({
    status: 'extracting',
    file,
    stage: 'embedded',
    pageCount: 2,
    completedPages: [],
  })
  act(() => {
    progress({ stage: 'ocr-preparing', pageCount: 2, completedPages: [page] })
    progress({
      stage: 'ocr-recognizing',
      ocrPercent: 70,
      pageCount: 2,
      completedPages: [page],
    })
  })
  expect(frames.size).toBe(1)
  act(() => {
    const [[id, callback]] = frames
    frames.delete(id)
    callback(0)
  })
  expect(result.current.state).toEqual({
    status: 'extracting',
    file,
    stage: 'ocr-recognizing',
    ocrPercent: 70,
    pageCount: 2,
    completedPages: [page],
  })
  const secondPage = { ...page, pageNumber: 2 }
  const twoPageResult = {
    ...completed,
    pageCount: 2,
    pages: [page, secondPage],
  }
  act(() =>
    progress({
      stage: 'complete',
      pageCount: 2,
      completedPages: twoPageResult.pages,
    }),
  )
  expect(frames.size).toBe(1)
  await act(async () => job.finished.resolve(twoPageResult))
  expect(result.current.state).toEqual({ file, ...twoPageResult })
  expect(cancelFrame).toHaveBeenCalledOnce()
  expect(frames.size).toBe(0)
})

test('cancels the current request, suppresses late progress, and retries with a fresh signal after cleanup', async () => {
  const first = nextProcessingCall()
  const retry = nextProcessingCall()
  const file = pdfFile()
  const { result } = renderHook(usePdfProcessing)
  act(() => result.current.start(file))
  const [, oldSignal, progress] = await first.started
  act(() =>
    progress({ stage: 'ocr-initializing', pageCount: 1, completedPages: [] }),
  )
  const [[frame, lateFrame]] = frames
  act(() => result.current.cancel())
  expect(oldSignal.aborted).toBe(true)
  expect(result.current.state).toEqual({ status: 'cancelled', file })
  act(() => {
    frames.delete(frame)
    lateFrame(0)
    progress({ stage: 'complete', pageCount: 1, completedPages: [page] })
  })
  expect(result.current.state).toEqual({ status: 'cancelled', file })

  act(() => result.current.retry())
  expect(result.current.state).toEqual({ status: 'validating', file })
  expect(process).toHaveBeenCalledOnce()
  await act(async () => first.finished.reject(oldSignal.reason))
  const [retryFile, retrySignal] = await retry.started
  expect(retryFile).toBe(file)
  expect(retrySignal).not.toBe(oldSignal)
  expect(retrySignal.aborted).toBe(false)
  await act(async () => retry.finished.resolve(completed))
  expect(result.current.state).toEqual({ file, ...completed })
})

test('replacing a file waits for cleanup and ignores a stale successful result', async () => {
  const first = nextProcessingCall()
  const replacement = nextProcessingCall()
  const original = pdfFile(undefined, 'original.pdf')
  const latest = pdfFile(undefined, 'latest.pdf')
  const { result } = renderHook(usePdfProcessing)
  act(() => result.current.start(original))
  const [, oldSignal, progress] = await first.started
  act(() => result.current.start(latest))
  expect(oldSignal.aborted).toBe(true)
  expect(process).toHaveBeenCalledOnce()

  await act(async () => {
    progress({ stage: 'embedded', pageCount: 1, completedPages: [] })
    first.finished.resolve(completed)
  })
  const [latestFile, latestSignal] = await replacement.started
  expect(latestFile).toBe(latest)
  expect(latestSignal.aborted).toBe(false)
  expect(result.current.state).toEqual({ status: 'validating', file: latest })
  await act(async () => replacement.finished.resolve(failed))
  expect(result.current.state).toEqual({ file: latest, ...failed })
})

test('skips an intermediate replacement queued while the first request cleans up', async () => {
  const first = nextProcessingCall()
  const latest = nextProcessingCall()
  const { result } = renderHook(usePdfProcessing)
  act(() => result.current.start(pdfFile()))
  await first.started

  const finalFile = pdfFile(undefined, 'final.pdf')
  act(() => {
    result.current.start(pdfFile(undefined, 'skipped.pdf'))
    result.current.start(finalFile)
  })
  expect(process).toHaveBeenCalledOnce()
  await act(async () => first.finished.resolve(completed))
  const [file] = await latest.started
  expect(file).toBe(finalFile)
  expect(process).toHaveBeenCalledTimes(2)
  await act(async () => latest.finished.resolve(completed))
  expect(result.current.state).toEqual({ file: finalFile, ...completed })
})

test.each([
  ['failed', failed],
  [
    'partially completed',
    {
      ...completed,
      status: 'partially-completed',
      pageCount: 2,
      pages: [page, { pageNumber: 2, status: 'failed', method: 'embedded' }],
    } satisfies PdfProcessingResult,
  ],
] as const)(
  'can retry a %s session without retaining old results',
  async (_, priorResult) => {
    const first = nextProcessingCall()
    const retry = nextProcessingCall()
    const file = pdfFile()
    const { result } = renderHook(usePdfProcessing)
    act(() => result.current.start(file))
    const [, oldSignal] = await first.started
    await act(async () => first.finished.resolve(priorResult))
    expect(result.current.state).toEqual({ file, ...priorResult })

    act(() => result.current.retry())
    expect(result.current.state).toEqual({ status: 'validating', file })
    const [, signal] = await retry.started
    expect(signal).not.toBe(oldSignal)
    await act(async () => retry.finished.reject(new Error('Unexpected error')))
    expect(result.current.state).toEqual({
      status: 'failed',
      error: 'PROCESSING_FAILED',
      file,
    })
  },
)

test('aborts on reset and on unmount', async () => {
  const first = nextProcessingCall()
  const second = nextProcessingCall()
  const { result, unmount } = renderHook(usePdfProcessing)
  act(() => result.current.start(pdfFile()))
  const [, resetSignal] = await first.started
  act(() => result.current.reset())
  expect(resetSignal.aborted).toBe(true)
  await act(async () => first.finished.resolve(completed))
  expect(result.current.state).toEqual({ status: 'idle' })

  act(() => result.current.start(pdfFile()))
  const [, unmountSignal] = await second.started
  unmount()
  expect(unmountSignal.aborted).toBe(true)
  second.finished.resolve(completed)
})
