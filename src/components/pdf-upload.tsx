'use client'

import { FileText, ShieldCheck, Upload } from 'lucide-react'
import { PDF_EXTRACTION_MESSAGES } from '@/constants/pdf'
import { formatFileSize } from '@/helpers/format-file-size'
import { getPdfExtractionSummary } from '@/helpers/get-pdf-extraction-summary'
import type { PdfExtractionResult } from '@/types/pdf'
import { PdfExtractionResults } from './pdf-extraction-results'
import { usePdfUpload } from './use-pdf-upload'

function extractionMessage(result: PdfExtractionResult | null) {
  if (!result) return PDF_EXTRACTION_MESSAGES.READING
  return (
    getPdfExtractionSummary(result).message || PDF_EXTRACTION_MESSAGES.COMPLETED
  )
}

export function PdfUpload() {
  const {
    accept,
    error,
    extraction,
    file,
    pageCount,
    validating,
    dragActive,
    inputRef,
    uploadAreaRef,
    openPicker,
    handleInputChange,
    handleKeyDown,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemove,
  } = usePdfUpload()

  return (
    <div className="w-full text-left">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label="Choose a PDF file"
        onChange={handleInputChange}
      />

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
          if (!(event.target as HTMLElement).closest('button')) openPicker()
        }}
        onKeyDown={handleKeyDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group rounded-2xl border-2 border-dashed p-6 text-center transition-colors focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:outline-none sm:p-9 ${
          dragActive
            ? 'border-blue-500 bg-blue-50'
            : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        {file ? (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:text-left">
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"
              aria-hidden="true"
            >
              <FileText className="size-6" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-all text-slate-900">
                {file.name}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {formatFileSize(file.size)}
                {pageCount !== null ? ` · ${pageCount} page(s)` : ''}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={openPicker}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={handleRemove}
                aria-label="Remove selected file"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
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
              {validating
                ? 'Checking your PDF in this browser…'
                : 'Supported format: PDF'}
            </p>
          </>
        )}
      </div>

      <p
        className={
          extraction
            ? 'sr-only'
            : `mt-3 min-h-5 text-sm ${error ? 'text-red-600' : 'text-slate-600'}`
        }
        role="status"
      >
        {error || (file && extractionMessage(extraction))}
      </p>
      <p className="mt-1 flex items-center justify-center gap-2 text-xs leading-5 text-slate-500 sm:justify-start">
        <ShieldCheck
          className="size-4 shrink-0 text-emerald-600"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        File selection stays in this browser. This interface does not send it to
        a server.
      </p>

      {file && pageCount !== null && extraction && (
        <div className="mt-6 border-t border-slate-200 pt-6 sm:mt-8 sm:pt-8">
          <PdfExtractionResults
            fileName={file.name}
            pageCount={pageCount}
            result={extraction}
          />
        </div>
      )}
    </div>
  )
}
