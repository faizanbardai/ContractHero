'use client'

import { ChevronDown, FileText, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { PDF_ACCEPT, PDF_PROCESSING_STATUS } from '@/constants/pdf'
import { PdfExtractionResults } from '@/features/pdf/components/pdf-extraction-results'
import { PdfExtractionSummary } from '@/features/pdf/components/pdf-extraction-summary'
import { PdfPageList } from '@/features/pdf/components/pdf-page-list'
import { PdfWorkspace } from '@/features/pdf/components/pdf-workspace'
import { formatFileSize } from '@/helpers/format-file-size'
import { PdfProcessingStatus } from './pdf-processing-status'
import { usePdfUpload } from './use-pdf-upload'

export function PdfUpload({ children }: { children: ReactNode }) {
  const {
    state,
    dragActive,
    pageIndex,
    selectPage,
    inputRef,
    uploadAreaRef,
    actionButtonRef,
    resultsHeadingRef,
    progressRef,
    focusUploadArea,
    openPicker,
    handleInputChange,
    handleKeyDown,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemove,
    handleCancel,
    handleRetry,
  } = usePdfUpload()
  const file = state.status === PDF_PROCESSING_STATUS.IDLE ? null : state.file
  const pageCount = 'pageCount' in state ? state.pageCount : null
  const result = 'pages' in state ? state : null

  return (
    <main
      className={`flex flex-1 justify-center bg-slate-50 px-3 sm:px-6 ${
        file ? 'items-start py-3 sm:py-4' : 'items-center py-6 sm:py-12'
      }`}
    >
      <div
        className={`w-full min-w-0 ${file ? 'workspace:max-w-7xl max-w-3xl' : 'max-w-2xl'}`}
      >
        {file ? <h1 className="sr-only">PDF workspace</h1> : children}
        <input
          ref={inputRef}
          type="file"
          accept={PDF_ACCEPT}
          className="sr-only"
          aria-label="Choose a PDF file"
          onChange={handleInputChange}
        />

        <PdfWorkspace
          controls={
            <>
              <div
                ref={uploadAreaRef}
                role="group"
                tabIndex={0}
                aria-label={
                  file
                    ? `Selected file: ${file.name}. Choose another PDF`
                    : 'Choose a PDF file or drop it here'
                }
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest('button, details'))
                    openPicker()
                }}
                onKeyDown={handleKeyDown}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`transition-colors focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:outline-none ${
                  file
                    ? 'rounded-xl border px-3 py-1.5 sm:px-4'
                    : 'rounded-2xl border-2 border-dashed p-6 text-center shadow-sm sm:p-9'
                } ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-300 bg-white hover:border-blue-400'
                }`}
              >
                {file ? (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="flex min-w-0 flex-1 basis-36 items-center gap-2 sm:gap-3">
                      <div
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600"
                        aria-hidden="true"
                      >
                        <FileText className="size-5" strokeWidth={1.7} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <details key={file.name} className="group">
                          <summary className="flex cursor-pointer items-start gap-1 rounded-sm text-sm font-semibold text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none">
                            <span
                              dir="auto"
                              className="min-w-0 truncate group-open:overflow-visible group-open:wrap-anywhere group-open:whitespace-normal"
                            >
                              {file.name}
                            </span>
                            <ChevronDown
                              className="mt-0.5 size-4 shrink-0 group-open:rotate-180"
                              aria-hidden="true"
                            />
                          </summary>
                        </details>
                        <p className="text-xs text-slate-600">
                          {formatFileSize(file.size)}
                          {pageCount !== null &&
                            ` · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`}
                        </p>
                      </div>
                    </div>
                    <div className="ml-auto flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={openPicker}
                        className="min-h-11 rounded-lg px-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none sm:px-3"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={handleRemove}
                        aria-label="Remove selected file"
                        className="min-h-11 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none sm:px-3"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className={`mx-auto flex size-14 items-center justify-center rounded-2xl ${
                        dragActive
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                      aria-hidden="true"
                    >
                      <Upload className="size-7" strokeWidth={1.7} />
                    </div>
                    <p className="mt-4 font-semibold text-slate-900">
                      {dragActive
                        ? 'Drop your PDF here'
                        : 'Drag and drop your PDF here'}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      or browse files from your device
                    </p>
                    <button
                      type="button"
                      onClick={openPicker}
                      className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:outline-none"
                    >
                      Browse files
                    </button>
                    <p className="mt-4 text-xs text-slate-500">
                      Supported format: PDF
                    </p>
                  </>
                )}
              </div>

              <PdfProcessingStatus
                state={state}
                actionButtonRef={actionButtonRef}
                progressRef={progressRef}
                onCancel={handleCancel}
                onRetry={handleRetry}
                restoreFocus={focusUploadArea}
              />
              {result && (
                <>
                  <PdfExtractionSummary pages={result.pages} />
                  {result.pages.length > 1 && (
                    <PdfPageList
                      pages={result.pages}
                      pageIndex={pageIndex}
                      onPageChange={selectPage}
                    />
                  )}
                </>
              )}
            </>
          }
        >
          {result && (
            <PdfExtractionResults
              fileName={result.file.name}
              result={result}
              headingRef={resultsHeadingRef}
              pageIndex={pageIndex}
              onPageChange={selectPage}
            />
          )}
        </PdfWorkspace>
      </div>
    </main>
  )
}
