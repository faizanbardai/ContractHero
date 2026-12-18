import { CircleCheck, Download, FileText } from 'lucide-react'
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
      className="rounded-2xl border border-neutral-200 bg-white p-3 sm:p-5"
    >
      <div className="flex items-center gap-2.5 sm:gap-3">
        <FileText
          className="size-6 shrink-0 text-neutral-900"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2
            ref={headingRef}
            id={headingId}
            dir="auto"
            tabIndex={-1}
            className="rounded-sm text-start text-lg leading-snug font-semibold wrap-anywhere text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          >
            {fileName}
          </h2>
        </div>
        {completed && (
          <CircleCheck
            className="size-6 shrink-0 fill-green-800 text-white"
            aria-hidden="true"
          />
        )}
      </div>

      <PdfExtractionSummary pages={pages} />

      {(completed || Boolean(text)) && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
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
        </>
      )}

      {pages.length > 0 && (
        <ol role="list" className="mt-4 space-y-3">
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
