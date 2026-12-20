'use client'

import { ChevronDown, FileText, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  PDF_ACCEPT,
  PDF_PROCESSING_STATUS,
  PDF_VALIDATION_RULES,
} from '@/constants/pdf'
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
      className={`min-h-0 overflow-y-auto px-4 sm:px-6 ${
        file
          ? 'py-4 sm:py-6'
          : 'pt-[min(3rem,8dvh)] pb-8 sm:pt-[min(6rem,11dvh)]'
      }`}
    >
      <div
        className={`relative mx-auto w-full min-w-0 ${
          result ? 'workspace:max-w-6xl reader:h-full max-w-2xl' : 'max-w-xl'
        }`}
      >
        {file ? <h1 className="sr-only">PDF workspace</h1> : children}
        <input
          ref={inputRef}
          type="file"
          accept={PDF_ACCEPT}
          tabIndex={-1}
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
                className={`shrink-0 rounded-md ${
                  file
                    ? 'border-divider border-b pb-2'
                    : 'cursor-pointer border border-dashed px-4 py-8 text-center sm:py-10'
                } ${
                  dragActive
                    ? 'border-accent bg-accent-soft'
                    : file
                      ? ''
                      : 'border-control bg-surface hover:border-accent'
                }`}
              >
                {file ? (
                  <div className="flex flex-wrap items-center gap-x-2">
                    <div className="flex min-w-0 flex-1 basis-40 items-start gap-2">
                      <FileText
                        className="text-muted mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <details key={file.name} className="group">
                          <summary className="flex cursor-pointer items-start gap-1 rounded-sm text-sm font-semibold">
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
                        <p className="text-muted mt-0.5 text-xs">
                          {formatFileSize(file.size)}
                          {pageCount !== null &&
                            ` · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`}
                        </p>
                      </div>
                    </div>
                    <div className="ml-auto flex shrink-0">
                      <button
                        type="button"
                        onClick={openPicker}
                        className="button button-ghost text-accent"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={handleRemove}
                        aria-label="Remove selected file"
                        className="button button-ghost text-muted"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload
                      className={`mx-auto size-5 ${dragActive ? 'text-accent' : 'text-muted'}`}
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm font-medium">
                      {dragActive
                        ? 'Drop your PDF here'
                        : 'Drag and drop your PDF here'}
                    </p>
                    <button
                      type="button"
                      onClick={openPicker}
                      className="button button-primary mt-4 px-4"
                    >
                      Browse files
                    </button>
                    <p className="text-muted mt-3 text-xs">
                      PDF · up to {PDF_VALIDATION_RULES.maxFileSize / 1024 ** 2}{' '}
                      MB and {PDF_VALIDATION_RULES.maxPageCount} pages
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
