'use client'

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { PDF_ACCEPT, PDF_VALIDATION_MESSAGES } from '@/constants/pdf'
import { extractPdfText } from '@/helpers/extract-pdf-text'
import { validatePdf } from '@/helpers/validate-pdf'
import type { PdfExtractionResult } from '@/types/pdf'

export function usePdfUpload() {
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadAreaRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const activeRequest = useRef<AbortController | null>(null)
  const [selectedPdf, setSelectedPdf] = useState<{
    file: File
    pageCount: number
  } | null>(null)
  const [extraction, setExtraction] = useState<PdfExtractionResult | null>(null)
  const [validating, setValidating] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => activeRequest.current?.abort(), [])

  function restoreUploadFocus() {
    const uploadArea = uploadAreaRef.current
    const focusedElement = document.activeElement
    if (
      focusedElement === document.body ||
      focusedElement === inputRef.current ||
      uploadArea?.contains(focusedElement)
    ) {
      uploadArea?.focus()
    }
  }

  async function chooseFile(nextFile?: File) {
    if (!nextFile) return
    restoreUploadFocus()
    activeRequest.current?.abort()
    const request = new AbortController()
    activeRequest.current = request
    setError('')
    setSelectedPdf(null)
    setExtraction(null)
    setValidating(true)

    const validation = await validatePdf(nextFile, request.signal).catch(
      () =>
        ({
          valid: false,
          error: 'UNKNOWN_ERROR',
        }) as const,
    )
    if (request.signal.aborted) return
    setValidating(false)
    if (!validation.valid) {
      setError(PDF_VALIDATION_MESSAGES[validation.error])
      return
    }

    setSelectedPdf({ file: nextFile, pageCount: validation.pageCount })
    const result = await extractPdfText(nextFile, request.signal)
    if (!request.signal.aborted) setExtraction(result)
  }

  function openPicker() {
    inputRef.current?.click()
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.currentTarget.files?.[0])
    event.currentTarget.value = ''
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current += 1
    setDragActive(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragActive(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    chooseFile(event.dataTransfer.files[0])
  }

  function handleRemove() {
    restoreUploadFocus()
    activeRequest.current?.abort()
    activeRequest.current = null
    setSelectedPdf(null)
    setExtraction(null)
    setValidating(false)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return {
    accept: PDF_ACCEPT,
    error,
    extraction,
    file: selectedPdf?.file ?? null,
    pageCount: selectedPdf?.pageCount ?? null,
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
  }
}
