import { Download } from 'lucide-react'
import { useId, useMemo, useState, type Ref } from 'react'
import { CopyTextButton } from '@/components/copy-text-button'
import { PDF_EXTRACTION_MESSAGES, PDF_PROCESSING_STATUS } from '@/constants/pdf'
import { downloadTextFile } from '@/helpers/download-text-file'
import { getPdfTextFileName, serializePdfText } from '@/helpers/pdf-text-export'
import type { PdfExtractionResult } from '@/types/pdf'
import { PdfExtractionSummary } from './pdf-extraction-summary'
import { PdfPageResult } from './pdf-page-result'

export function PdfExtractionResults({
  fileName,
  result,
  headingRef,
}: {
  fileName: string
  result: PdfExtractionResult
  headingRef: Ref<HTMLHeadingElement>
}) {
  const headingId = useId()
  const { pages } = result
  const completed = result.status === PDF_PROCESSING_STATUS.COMPLETED
  const text = useMemo(() => serializePdfText(pages), [pages])
  const [downloadStatus, setDownloadStatus] = useState<
    'idle' | 'requested' | 'failed'
  >('idle')

  function handleDownload() {
    try {
      downloadTextFile(text, getPdfTextFileName(fileName))
      setDownloadStatus('requested')
    } catch {
      setDownloadStatus('failed')
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-neutral-200 bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="w-full rounded-sm text-lg leading-snug font-semibold text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:mr-auto sm:w-auto"
        >
          Extraction results
        </h2>
        {(completed || Boolean(text)) && (
          <>
            <CopyTextButton label="Copy all" text={text} />
            <button
              type="button"
              onClick={handleDownload}
              disabled={!text}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-semibold text-neutral-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none enabled:hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />
              Download TXT
            </button>
          </>
        )}
      </div>
      <p role="status" className="text-sm not-empty:mt-2">
        {downloadStatus === 'requested' && (
          <span className="text-neutral-700">
            If the TXT file doesn&apos;t appear, use Copy all to copy the
            extracted text.
          </span>
        )}
        {downloadStatus === 'failed' && (
          <span className="text-red-700">
            {PDF_EXTRACTION_MESSAGES.DOWNLOAD_FAILED}
          </span>
        )}
      </p>

      <PdfExtractionSummary pages={pages} />

      {pages.length > 0 && (
        <ol role="list" className="mt-3 space-y-3 sm:mt-4">
          {pages.map((page) => (
            <li key={page.pageNumber}>
              <PdfPageResult page={page} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
