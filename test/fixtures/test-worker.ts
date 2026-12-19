import { vi } from 'vitest'

export type WorkerJob = {
  action: string
  jobId: string
  payload: unknown
}

export class TestWorker extends EventTarget {
  terminate = vi.fn()
  postMessage = vi.fn<(job: WorkerJob, transfer?: Transferable[]) => void>()

  reply(
    job: WorkerJob,
    status: 'resolve' | 'reject' | 'progress',
    data?: unknown,
  ) {
    this.dispatchEvent(
      new MessageEvent('message', {
        data: { jobId: job.jobId, status, data },
      }),
    )
  }
}
