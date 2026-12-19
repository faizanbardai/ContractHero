import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { OCR_CONFIG } from '@/constants/ocr'
import { TestWorker, type WorkerJob } from '../../test/fixtures/test-worker'
import { createOcrSession } from './ocr-session'

let worker: TestWorker
const prepareImage = async () => ({
  image: new Uint8Array([137, 80, 78, 71]),
  dpi: 144,
})

beforeEach(() => {
  worker = new TestWorker()
  worker.postMessage.mockImplementation((job) => worker.reply(job, 'resolve'))
  vi.stubGlobal(
    'Worker',
    vi.fn(function () {
      return worker
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('initializes the worker against local assets and reuses it across recognition jobs', async () => {
  const image = await prepareImage()
  const progress = vi.fn()
  const session = await createOcrSession(new AbortController().signal)
  expect(Worker).toHaveBeenCalledExactlyOnceWith(
    `${location.origin}${OCR_CONFIG.assetPath}/worker.min.js`,
  )
  expect(
    worker.postMessage.mock.calls.map(([job]) => [job.action, job.payload]),
  ).toEqual([
    [
      'load',
      {
        options: {
          corePath: `${location.origin}${OCR_CONFIG.assetPath}/core`,
          lstmOnly: true,
        },
      },
    ],
    [
      'loadLanguage',
      {
        langs: OCR_CONFIG.languages,
        options: {
          langPath: `${location.origin}${OCR_CONFIG.assetPath}/lang`,
          cacheMethod: 'none',
        },
      },
    ],
    ['initialize', { langs: OCR_CONFIG.languages, oem: 1 }],
  ])
  worker.postMessage.mockImplementation((job) => {
    if (job.action === 'recognize') {
      worker.reply({ ...job, jobId: 'stale' }, 'progress', {
        status: 'recognizing text',
        progress: 0.1,
      })
      worker.reply(job, 'progress', { status: 'loading', progress: 0.5 })
      worker.reply(job, 'progress', {
        status: 'recognizing text',
        progress: -0.5,
      })
      worker.reply(job, 'progress', {
        status: 'recognizing text',
        progress: 1.5,
      })
      worker.reply(job, 'progress', {
        status: 'recognizing text',
        progress: 0.75,
      })
      worker.reply(job, 'resolve', { text: 'Recognized', confidence: 83 })
    } else {
      worker.reply(job, 'resolve')
    }
  })

  await expect(session.recognize(async () => image, progress)).resolves.toEqual(
    { text: 'Recognized', confidence: 83 },
  )
  expect(progress.mock.calls).toEqual([[], [0.75]])
  const [recognize, transfer] = worker.postMessage.mock.calls[3]
  expect(recognize).toMatchObject({
    action: 'recognize',
    payload: {
      image: image.image,
      options: { user_defined_dpi: '144' },
      output: { text: true },
    },
  })
  expect(transfer?.[0]).toBe(image.image.buffer)
  expect(worker.postMessage.mock.calls[4][0]).toMatchObject({
    action: 'FS',
    payload: { method: 'writeFile', args: ['/input', new Uint8Array(0)] },
  })
  worker.postMessage.mockImplementation((job) =>
    worker.reply(job, 'resolve', { text: '', confidence: NaN }),
  )
  await expect(session.recognize(prepareImage, vi.fn())).resolves.toEqual({
    text: '',
    confidence: undefined,
  })
  expect(Worker).toHaveBeenCalledOnce()

  session.dispose()
  session.dispose()
  expect(worker.terminate).toHaveBeenCalledOnce()
  await expect(session.recognize(prepareImage, vi.fn())).rejects.toThrow(
    'OCR worker closed',
  )
})

test.each(['load', 'loadLanguage', 'initialize'])(
  'terminates the worker when %s fails',
  async (action) => {
    worker.postMessage.mockImplementation((job) =>
      worker.reply(job, job.action === action ? 'reject' : 'resolve'),
    )
    await expect(
      createOcrSession(new AbortController().signal),
    ).rejects.toThrow('OCR job failed')
    expect(worker.postMessage.mock.lastCall?.[0].action).toBe(action)
    expect(worker.terminate).toHaveBeenCalledOnce()
  },
)

test('cleans the temporary input after recognition fails and keeps the worker usable', async () => {
  const session = await createOcrSession(new AbortController().signal)
  worker.postMessage.mockImplementation((job) =>
    worker.reply(job, job.action === 'recognize' ? 'reject' : 'resolve'),
  )
  await expect(session.recognize(prepareImage, vi.fn())).rejects.toThrow(
    'OCR job failed',
  )
  expect(worker.postMessage.mock.lastCall?.[0]).toMatchObject({
    action: 'FS',
    payload: { args: ['/input', new Uint8Array(0)] },
  })
  expect(worker.terminate).not.toHaveBeenCalled()
  worker.postMessage.mockImplementation((job) =>
    worker.reply(job, 'resolve', { text: 'Next page', confidence: 70 }),
  )
  await expect(session.recognize(prepareImage, vi.fn())).resolves.toEqual({
    text: 'Next page',
    confidence: 70,
  })
  session.dispose()
})

test('closes the worker when temporary input cleanup fails', async () => {
  const session = await createOcrSession(new AbortController().signal)
  worker.postMessage.mockImplementation((job) =>
    worker.reply(job, job.action === 'FS' ? 'reject' : 'resolve', {
      text: 'Saved',
      confidence: 88,
    }),
  )
  await expect(session.recognize(prepareImage, vi.fn())).resolves.toEqual({
    text: 'Saved',
    confidence: 88,
  })
  expect(worker.terminate).toHaveBeenCalledOnce()
  await expect(session.recognize(prepareImage, vi.fn())).rejects.toThrow(
    'OCR worker closed',
  )
})

test('does not start a worker for an already aborted request', async () => {
  const reason = new Error('Already cancelled')
  await expect(createOcrSession(AbortSignal.abort(reason))).rejects.toBe(reason)
  expect(Worker).not.toHaveBeenCalled()
})

test('cancels worker initialization without starting any following jobs', async () => {
  const controller = new AbortController()
  worker.postMessage.mockReset()
  const initializing = createOcrSession(controller.signal)
  expect(worker.postMessage.mock.lastCall?.[0].action).toBe('load')
  controller.abort()
  await expect(initializing).rejects.toBe(controller.signal.reason)
  expect(worker.postMessage).toHaveBeenCalledOnce()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('terminates active recognition on abort and ignores late replies', async () => {
  const controller = new AbortController()
  const session = await createOcrSession(controller.signal)
  const started = Promise.withResolvers<WorkerJob>()
  worker.postMessage.mockImplementation(started.resolve)
  const progress = vi.fn()
  const recognizing = session.recognize(prepareImage, progress)
  const job = await started.promise
  expect(job.action).toBe('recognize')

  controller.abort()
  await expect(recognizing).rejects.toBe(controller.signal.reason)
  worker.reply(job, 'progress', { status: 'recognizing text', progress: 0.5 })
  worker.reply(job, 'resolve', { text: 'Too late' })
  expect(progress.mock.calls).toEqual([[]])
  expect(worker.postMessage.mock.lastCall?.[0]).toBe(job)
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('does not submit recognition if aborted while the image is being prepared', async () => {
  const controller = new AbortController()
  const session = await createOcrSession(controller.signal)
  const image =
    Promise.withResolvers<Awaited<ReturnType<typeof prepareImage>>>()
  const recognizing = session.recognize(() => image.promise, vi.fn())
  controller.abort()
  image.resolve(await prepareImage())
  await expect(recognizing).rejects.toBe(controller.signal.reason)
  expect(worker.postMessage.mock.lastCall?.[0].action).toBe('initialize')
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test.each(['error', 'messageerror'])(
  'terminates a crashing worker on %s and rejects the active job',
  async (type) => {
    worker.postMessage.mockReset()
    const initializing = createOcrSession(new AbortController().signal)
    const event = new Event(type, { cancelable: true })
    worker.dispatchEvent(event)
    await expect(initializing).rejects.toThrow('OCR worker closed')
    expect(event.defaultPrevented).toBe(true)
    expect(worker.terminate).toHaveBeenCalledOnce()
  },
)

test('terminates a worker that exceeds its per-job deadline', async () => {
  vi.useFakeTimers()
  worker.postMessage.mockReset()
  const initializing = createOcrSession(new AbortController().signal)
  const rejected = expect(initializing).rejects.toThrow('OCR job timed out')
  await vi.advanceTimersByTimeAsync(OCR_CONFIG.jobTimeoutMs - 1)
  expect(worker.terminate).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  await rejected
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})
